import { NestFactory } from '@nestjs/core';
import { configureApp } from '@app/common';
import { AuthEmployeeModule } from './auth-employee.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AuthEmployeeModule);

  configureApp(app, {
    title: 'FlexiAttend - auth service',
    description: 'Login, employee master data and reference data.',
  });
  // PORT_AUTH first, then the container PORT, then the local default. A host
  // PORT of "0" must not win, or the app binds a random port.
  const port = Number(process.env.PORT_AUTH ?? process.env.PORT) || 3001;
  await app.listen(port);
  console.log(`auth-employee listens on port ${port}`);
}
await bootstrap();
