import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { createIrrigationLogSchema, type CreateIrrigationLogInput } from '@rythumithra/validators';
import { PrismaService } from '../../common/database/prisma.service';
import {
  AuthenticatedPrincipal,
  CurrentUser,
  RequirePermissions,
} from '../../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../../common/filters/http-exception.filter';

@Injectable()
export class WeatherIrrigationService {
  constructor(private readonly prisma: PrismaService) {}

  async getWeatherForecast(lat = 17.4562, lng = 78.1325, district = 'Rangareddy') {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,rain,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,rain_sum&timezone=Asia%2FKolkata&forecast_days=5`;
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as {
        current: {
          temperature_2m: number;
          relative_humidity_2m: number;
          rain: number;
          wind_speed_10m: number;
        };
        daily: {
          time: string[];
          temperature_2m_max: number[];
          temperature_2m_min: number[];
          rain_sum: number[];
        };
      };

      const rainToday = json.current.rain ?? 0;
      const wind = json.current.wind_speed_10m ?? 0;
      const temp = json.current.temperature_2m ?? 30;

      let advisory = 'Conditions favorable for routine field scouting and scheduled irrigation.';
      if (rainToday > 5 || (json.daily.rain_sum[0] ?? 0) > 10) {
        advisory = 'Rainfall expected — pause foliar spraying and delay unnecessary flood irrigation.';
      } else if (wind > 20) {
        advisory = 'High wind speed — avoid drone/foliar spraying until winds calm below 15 km/h.';
      } else if (temp > 38) {
        advisory = 'High daytime heat — irrigate during early morning or evening to reduce evaporation.';
      }

      return {
        district,
        source: 'OPEN_METEO_LIVE' as const,
        temperatureC: temp,
        humidityPct: json.current.relative_humidity_2m,
        rainfallMm: rainToday,
        windKmph: wind,
        advisory,
        dailyForecast: json.daily.time.map((date, idx) => ({
          date,
          tempMaxC: json.daily.temperature_2m_max[idx] ?? 0,
          tempMinC: json.daily.temperature_2m_min[idx] ?? 0,
          rainMm: json.daily.rain_sum[idx] ?? 0,
        })),
      };
    } catch {
      return {
        district,
        source: 'CACHED_ADVISORY' as const,
        temperatureC: 31,
        humidityPct: 58,
        rainfallMm: 0,
        windKmph: 11,
        advisory:
          'Live weather feed temporarily unreachable; displaying regional baseline advisory. Verify local forecast before spraying.',
        dailyForecast: [],
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async listIrrigationLogs(farmerId: string) {
    return this.prisma.irrigationRecord.findMany({
      where: { farm: { farmerId } },
      include: { farm: { select: { name: true } } },
      orderBy: { recordedAt: 'desc' },
      take: 30,
    });
  }

  async logIrrigation(farmerId: string, input: CreateIrrigationLogInput) {
    const farm = await this.prisma.farm.findUnique({ where: { id: input.farmId } });
    if (!farm || farm.farmerId !== farmerId) {
      throw new ForbiddenException('Farm not found');
    }
    return this.prisma.irrigationRecord.create({
      data: {
        farmId: farm.id,
        method: input.method,
        durationMins: input.durationMins,
        waterVolumeLiters: input.waterVolumeLiters,
        soilMoisturePct: input.soilMoisturePct ?? null,
      },
    });
  }
}

@ApiTags('Weather & Irrigation')
@ApiBearerAuth()
@Controller('weather')
export class WeatherController {
  constructor(private readonly weatherService: WeatherIrrigationService) {}

  @RequirePermissions('farms:read')
  @Get('forecast')
  forecast(
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
    @Query('district') district?: string,
  ) {
    return this.weatherService.getWeatherForecast(
      lat ? Number(lat) : 17.4562,
      lng ? Number(lng) : 78.1325,
      district || 'Rangareddy',
    );
  }

  @RequirePermissions('farms:read')
  @Get('irrigation')
  listIrrigation(@CurrentUser() user: AuthenticatedPrincipal) {
    return this.weatherService.listIrrigationLogs(user.userId);
  }

  @RequirePermissions('farms:manage')
  @Post('irrigation')
  logIrrigation(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body(new ZodValidationPipe(createIrrigationLogSchema)) body: CreateIrrigationLogInput,
  ) {
    return this.weatherService.logIrrigation(user.userId, body);
  }
}

@Module({
  controllers: [WeatherController],
  providers: [WeatherIrrigationService],
})
export class WeatherModule {}
