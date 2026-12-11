import { NestFactory } from '@nestjs/core';
import { configureApp } from '@app/common';
import { AuthEmployeeModule } from './auth-employee.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AuthEmployeeModule);

  configureApp(app, {
    title: 'FlexiAttend - auth service',
    description: 'Login, employee master data and reference data.',
  });
  // PORT_AUTH first, then the local default. A host PORT (set by the shell
  // or IDE, e.g. 50595) must not win. Compose sets PORT_AUTH explicitly, so
  // Docker keeps working without the generic PORT.
  const port = Number(process.env.PORT_AUTH) || 3001;
  await app.listen(port);
  console.log(`auth-employee listens on port ${port}`);
}
await bootstrap();
