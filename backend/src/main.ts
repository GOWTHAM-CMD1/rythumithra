import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { getEnv } from './common/config/env.config';

async function bootstrap() {
  const env = getEnv();
  const app = await NestFactory.create(AppModule);
  const logger = new Logger('Bootstrap');

  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: env.CORS_ORIGINS.split(',').map((o) => o.trim()),
    credentials: true,
  });

  app.setGlobalPrefix('api/v1');

  if (env.NODE_ENV !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('RythuMithra Agricultural Ecosystem API')
      .setDescription('Role-based API for Farmers, Service Providers, and Operations Administration')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(env.PORT);
  logger.log(`RythuMithra API listening on ${env.APP_URL}/api/v1`);
  if (env.NODE_ENV !== 'production') {
    logger.log(`Swagger docs available at ${env.APP_URL}/api/docs`);
  }
}

void bootstrap();
