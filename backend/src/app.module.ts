import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DatabaseModule } from './common/database/database.module';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';
import { JwtAuthGuard, PermissionsGuard } from './common/guards/auth.guards';
import { ResponseEnvelopeInterceptor } from './common/interceptors/response-envelope.interceptor';
import { AdministrationModule } from './modules/administration/administration.module';
import { AiBridgeModule } from './modules/ai-bridge/ai-bridge.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthenticationModule } from './modules/authentication/authentication.module';
import { CommunityModule } from './modules/community/community.module';
import { CultivationModule } from './modules/cultivation/cultivation.module';
import { ExpertsModule } from './modules/experts/experts.module';
import { FarmersModule } from './modules/farmers/farmers.module';
import { FutureModule } from './modules/future/future.module';
import { HealthModule } from './modules/health/health.module';
import { LabourModule } from './modules/labour/labour.module';
import { LandModule } from './modules/land/land.module';
import { MachineryModule } from './modules/machinery/machinery.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { ProductsModule } from './modules/products/products.module';
import { ProvidersModule } from './modules/providers/providers.module';
import { SmartAgriModule } from './modules/smart-agri/smart-agri.module';
import { SoilModule } from './modules/soil/soil.module';
import { StorageModule } from './modules/storage/storage.module';
import { SupplyChainModule } from './modules/supply-chain/supply-chain.module';
import { TicketsModule } from './modules/tickets/tickets.module';
import { UsersModule } from './modules/users/users.module';
import { WeatherModule } from './modules/weather/weather.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 120 }]),
    JwtModule.register({ global: true }),
    DatabaseModule,
    AuditModule,
    HealthModule,
    AuthenticationModule,
    UsersModule,
    FarmersModule,
    ProvidersModule,
    MachineryModule,
    LandModule,
    LabourModule,
    ProductsModule,
    PaymentsModule,
    CultivationModule,
    SoilModule,
    WeatherModule,
    ExpertsModule,
    AiBridgeModule,
    SmartAgriModule,
    SupplyChainModule,
    CommunityModule,
    FutureModule,
    StorageModule,
    NotificationsModule,
    TicketsModule,
    AdministrationModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_FILTER, useClass: GlobalHttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: ResponseEnvelopeInterceptor },
  ],
})
export class AppModule {}
