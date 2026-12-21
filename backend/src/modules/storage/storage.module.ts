import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Module,
  NotFoundException,
  Controller,
  Post,
  Body,
  Req,
} from '@nestjs/common';
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import type { Request } from 'express';
import { presignUploadSchema } from '@rythumithra/validators';
import { getEnv } from '../../common/config/env.config';
import { AuthenticatedPrincipal, CurrentUser } from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

@Injectable()
export class StorageService {
  private s3Client: S3Client | null = null;
  private bucketEnsured = false;

  private getClient(): S3Client {
    if (this.s3Client) return this.s3Client;
    const env = getEnv();
    this.s3Client = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    });
    return this.s3Client;
  }

  private async ensureBucketExists(): Promise<void> {
    if (this.bucketEnsured) return;
    const env = getEnv();
    const client = this.getClient();
    try {
      await client.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
      this.bucketEnsured = true;
    } catch {
      try {
        await client.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
        this.bucketEnsured = true;
      } catch {
        // Ignore if bucket creation races or is externally managed in production
      }
    }
  }

  async createPresignedUpload(
    userId: string,
    purpose: 'KYC_DOC' | 'AVATAR' | 'TICKET_ATTACHMENT',
    mimeType: string,
    sizeBytes: number,
  ) {
    await this.ensureBucketExists();
    const ext = MIME_EXTENSIONS[mimeType];
    if (!ext) {
      throw new BadRequestException('Unsupported file type');
    }
    const maxBytes = mimeType === 'application/pdf' ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
    if (sizeBytes > maxBytes) {
      throw new BadRequestException(`File exceeds maximum allowed size (${maxBytes} bytes)`);
    }

    const env = getEnv();
    const objectKey = `${purpose.toLowerCase()}/${userId}/${randomUUID()}.${ext}`;
    const command = new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: objectKey,
      ContentType: mimeType,
      ContentLength: sizeBytes,
    });

    const uploadUrl = await getSignedUrl(this.getClient(), command, { expiresIn: 120 });
    return {
      objectKey,
      uploadUrl,
      expiresInSeconds: 120,
      requiredHeaders: { 'Content-Type': mimeType },
    };
  }

  async createPresignedDownload(principal: AuthenticatedPrincipal, objectKey: string) {
    if (!objectKey || objectKey.includes('..')) {
      throw new BadRequestException('Invalid object key');
    }
    const isAdminReviewer =
      principal.permissions.includes('kyc:review') ||
      principal.permissions.includes('tickets:read');
    const ownsObject = objectKey.includes(`/${principal.userId}/`);
    if (!ownsObject && !isAdminReviewer) {
      throw new ForbiddenException('You do not have permission to access this file');
    }

    const env = getEnv();
    const command = new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: objectKey,
    });
    const downloadUrl = await getSignedUrl(this.getClient(), command, { expiresIn: 60 });
    return { downloadUrl, expiresInSeconds: 60 };
  }
}

@ApiTags('Storage')
@ApiBearerAuth()
@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('presign-upload')
  async presignUpload(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(presignUploadSchema))
    body: { purpose: 'KYC_DOC' | 'AVATAR' | 'TICKET_ATTACHMENT'; mimeType: string; sizeBytes: number },
  ) {
    return this.storageService.createPresignedUpload(
      user.userId,
      body.purpose,
      body.mimeType,
      body.sizeBytes,
    );
  }

  @Post('presign-download')
  async presignDownload(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() body: { objectKey?: string },
    @Req() _req: Request,
  ) {
    if (!body?.objectKey) {
      throw new NotFoundException('objectKey is required');
    }
    return this.storageService.createPresignedDownload(user, body.objectKey);
  }
}

@Module({
  controllers: [StorageController],
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
