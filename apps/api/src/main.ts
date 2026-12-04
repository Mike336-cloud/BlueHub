import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(cookieParser());

  const corsOrigin = configService.get<string>('CORS_ORIGIN') ?? 'http://localhost:3000';
  app.enableCors({
    origin: corsOrigin.split(',').map((o) => o.trim()),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new GlobalHttpExceptionFilter());

  const isProd = configService.get<string>('NODE_ENV') === 'production';
  const enableSwagger = configService.get<string>('ENABLE_SWAGGER') === 'true';

  if (!isProd || enableSwagger) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('BlueHub API')
      .setDescription(
        'AI-powered Blue Economy business, market, and investment intelligence platform API.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .addCookieAuth('bluehub_access')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = configService.get<number>('PORT') ?? 4000;
  await app.listen(port);
  Logger.log(`BlueHub API listening on http://localhost:${port}/api/v1`, 'Bootstrap');
}

void bootstrap();

