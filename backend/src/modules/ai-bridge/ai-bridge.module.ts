import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ConsultationMode, LocaleCode, Prisma, ServicePlanTier } from '@prisma/client';
import {
  aiChatSchema,
  diseaseTriageSchema,
  type AiChatInput,
  type DiseaseTriageInput,
} from '@rythumithra/validators';
import { randomInt } from 'node:crypto';
import { getEnv } from '../../common/config/env.config';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  RequirePermissions,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';
import { AuditService } from '../audit/audit.module';
import { NotificationsModule, NotificationsService } from '../notifications/notifications.module';

@Injectable()
export class AiBridgeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async chat(userId: string, input: AiChatInput) {
    const terms = input.question
      .toLowerCase()
      .split(/\s+/)
      .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
      .filter((w) => w.length >= 3)
      .slice(0, 5);

    const chunks = await this.prisma.aiKnowledgeChunk.findMany({
      where: {
        OR: [
          ...(input.crop ? [{ crop: { equals: input.crop, mode: 'insensitive' as const } }] : []),
          ...terms.map((t) => ({ content: { contains: t, mode: 'insensitive' as const } })),
          ...terms.map((t) => ({ title: { contains: t, mode: 'insensitive' as const } })),
        ],
      },
      take: 4,
    });

    // Prefer chunks matching requested locale
    const sortedChunks = [...chunks].sort((a, b) =>
      a.locale === input.locale && b.locale !== input.locale ? -1 : 0,
    );

    const env = getEnv();
    let answer = '';
    let confidence = 0.45;
    let escalateToExpert = true;
    let providerUsed = 'KNOWLEDGE_BASE_RAG_GROUNDED';

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${env.AI_SERVICE_URL}/ai/assistant/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Secret': env.AI_INTERNAL_SECRET,
        },
        body: JSON.stringify({
          question: input.question,
          locale: input.locale,
          crop: input.crop ?? null,
          context_chunks: sortedChunks.map((c) => ({
            source_name: c.sourceName,
            title: c.title,
            crop: c.crop,
            content: c.content,
          })),
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const aiJson = (await res.json()) as {
          answer: string;
          confidence: number;
          escalate_to_expert: boolean;
          provider_used: string;
        };
        answer = aiJson.answer;
        confidence = aiJson.confidence;
        escalateToExpert = aiJson.escalate_to_expert;
        providerUsed = aiJson.provider_used;
      }
    } catch {
      // Fallback handled below if FastAPI service is unreachable
    }

    if (!answer) {
      if (sortedChunks.length > 0) {
        answer = `Grounded from ${sortedChunks[0].sourceName} (${sortedChunks[0].title}):\n${sortedChunks[0].content}\n\nNote: Consult a verified RythuMithra Agricultural Expert before applying chemical inputs.`;
        confidence = 0.72;
        escalateToExpert = false;
      } else {
        answer =
          'No verified knowledge base entry matched this query closely. To avoid guessing, please consult a verified RythuMithra Agricultural Expert.';
        confidence = 0.4;
        escalateToExpert = true;
      }
    }

    const conversation = input.conversationId
      ? await this.prisma.aiConversation.findFirst({
          where: { id: input.conversationId, userId },
        })
      : null;

    const conv =
      conversation ??
      (await this.prisma.aiConversation.create({
        data: {
          userId,
          locale: input.locale as LocaleCode,
          title: input.question.slice(0, 100),
        },
      }));

    const citations = sortedChunks.map((c) => ({
      sourceName: c.sourceName,
      title: c.title,
      crop: c.crop,
      snippet: c.content.slice(0, 140),
    }));

    const [, assistantMsg] = await this.prisma.$transaction([
      this.prisma.aiMessage.create({
        data: {
          conversationId: conv.id,
          role: 'USER',
          locale: input.locale as LocaleCode,
          textContent: input.question,
        },
      }),
      this.prisma.aiMessage.create({
        data: {
          conversationId: conv.id,
          role: 'ASSISTANT',
          locale: input.locale as LocaleCode,
          textContent: answer,
          citations: citations as unknown as Prisma.InputJsonValue,
          confidence,
          escalateToExpert,
          providerUsed,
        },
      }),
    ]);

    return {
      conversationId: conv.id,
      message: assistantMsg,
    };
  }

  async listConversations(userId: string) {
    return this.prisma.aiConversation.findMany({
      where: { userId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'desc' },
      take: 15,
    });
  }

  async triageDisease(userId: string, input: DiseaseTriageInput) {
    const env = getEnv();
    let predictedConditions = [
      { name: `Possible Stress / Fungal Symptom (${input.cropName})`, confidence: 0.5 },
    ];
    let topConfidence = 0.5;
    let preventiveAdvice = [
      'Inspect leaf undersides and isolate affected leaves.',
      'Avoid unverified pesticide mixes; escalate this photo to a verified RythuMithra Agronomist.',
    ];
    let safetyDisclaimer =
      'Automated photo screening is advisory only and never a guaranteed diagnosis. Consult an agronomist before chemical spraying.';
    let escalateRecommended = true;

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(`${env.AI_SERVICE_URL}/ai/disease-triage`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Secret': env.AI_INTERNAL_SECRET,
        },
        body: JSON.stringify({
          crop_name: input.cropName,
          symptoms_note: input.symptomsNote ?? null,
          image_base64: input.imageBase64,
          mime_type: input.mimeType,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const aiJson = (await res.json()) as {
          predicted_conditions: Array<{ name: string; confidence: number }>;
          top_confidence: number;
          preventive_advice: string[];
          safety_disclaimer: string;
          escalate_recommended: boolean;
        };
        predictedConditions = aiJson.predicted_conditions;
        topConfidence = aiJson.top_confidence;
        preventiveAdvice = aiJson.preventive_advice;
        safetyDisclaimer = aiJson.safety_disclaimer;
        escalateRecommended = aiJson.escalate_recommended;
      }
    } catch {
      // Safe low-confidence fallback retained
    }

    const report = await this.prisma.cropDiseaseReport.create({
      data: {
        farmerId: userId,
        cropName: input.cropName,
        imageName: input.imageName,
        predictedConditions: predictedConditions as unknown as Prisma.InputJsonValue,
        topConfidence,
        preventiveAdvice,
        safetyDisclaimer,
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'AI_DISEASE_TRIAGE_RUN',
      entityType: 'CROP_DISEASE_REPORT',
      entityId: report.id,
      afterState: { cropName: input.cropName, topConfidence, escalateRecommended },
    });

    return {
      ...report,
      escalateRecommended,
    };
  }

  async escalateReportToExpert(userId: string, reportId: string) {
    const report = await this.prisma.cropDiseaseReport.findFirst({
      where: { id: reportId, farmerId: userId },
    });
    if (!report) throw new NotFoundException('Disease report not found');

    const expert = await this.prisma.expertProfile.findFirst({
      orderBy: { ratingAvg: 'desc' },
      include: { user: { select: { fullName: true } } },
    });
    if (!expert) throw new NotFoundException('No agricultural experts currently available');

    const consultationCode = `RM-EXP-${randomInt(100000, 999999)}`;
    const consultation = await this.prisma.$transaction(async (tx) => {
      const created = await tx.consultation.create({
        data: {
          consultationCode,
          farmerId: userId,
          expertId: expert.id,
          mode: ConsultationMode.CHAT,
          planTier: ServicePlanTier.BASIC,
          scheduledAt: new Date(Date.now() + 4 * 3600000),
          feePaise: expert.basicFeePaise,
          notes: `Escalated from AI Crop Photo (${report.cropName} — ${report.imageName}, confidence ${report.topConfidence})`,
        },
      });
      await tx.cropDiseaseReport.update({
        where: { id: report.id },
        data: { escalatedConsultationId: created.id },
      });
      return created;
    });

    await this.notificationsService.sendInApp({
      userId: expert.userId,
      category: 'CONSULTATION',
      title: `AI Escalation ${consultationCode}`,
      body: `A farmer escalated a ${report.cropName} crop photo for expert review.`,
      actionUrl: '/agronomy?tab=experts',
    });

    return {
      consultationCode: consultation.consultationCode,
      expertName: expert.user.fullName,
      consultationId: consultation.id,
    };
  }

  async listDiseaseReports(userId: string) {
    return this.prisma.cropDiseaseReport.findMany({
      where: { farmerId: userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }
}

@ApiTags('AI Assistant & Disease Triage')
@ApiBearerAuth()
@Controller('ai')
export class AiBridgeController {
  constructor(private readonly aiService: AiBridgeService) {}

  @RequirePermissions('ai:use')
  @Post('chat')
  chat(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(aiChatSchema)) body: AiChatInput,
  ) {
    return this.aiService.chat(user.userId, body);
  }

  @RequirePermissions('ai:use')
  @Get('conversations')
  conversations(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.aiService.listConversations(user.userId);
  }

  @RequirePermissions('ai:use')
  @Post('disease-triage')
  triage(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(diseaseTriageSchema)) body: DiseaseTriageInput,
  ) {
    return this.aiService.triageDisease(user.userId, body);
  }

  @RequirePermissions('ai:use')
  @Post('disease-triage/:id/escalate')
  escalate(@CurrentUser() user: AuthenticatedPrincipal, @Param('id') id: string) {
    return this.aiService.escalateReportToExpert(user.userId, id);
  }

  @RequirePermissions('ai:use')
  @Get('disease-reports')
  reports(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.aiService.listDiseaseReports(user.userId);
  }
}

@Module({
  imports: [NotificationsModule],
  controllers: [AiBridgeController],
  providers: [AiBridgeService],
})
export class AiBridgeModule {}
