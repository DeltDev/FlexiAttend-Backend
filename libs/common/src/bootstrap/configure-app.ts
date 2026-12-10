import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AllExceptionsFilter } from '../filters/all-exceptions.filter.js';

export interface ConfigureAppOptions {
  /** Shown as the Swagger title, so each service is recognisable. */
  title: string;
  description: string;
}

/**
 * Everything both services must do the same way, in one place: the `api`
 * prefix, the DTO whitelist, the error envelope and the OpenAPI document.
 * `health` stays outside the prefix so the compose probes keep their paths.
 */
export function configureApp(app: INestApplication, options: ConfigureAppOptions): void {
  app.setGlobalPrefix('api', { exclude: ['health'] });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  const config = new DocumentBuilder()
    .setTitle(options.title)
    .setDescription(options.description)
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', in: 'header' },
      'bearer',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);
  // /api/docs for the UI, /api/docs-json for the Postman generator.
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });
}
