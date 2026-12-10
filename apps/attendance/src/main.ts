import { NestFactory } from '@nestjs/core';
import { configureApp } from '@app/common';
import { AttendanceModule } from './attendance.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AttendanceModule);
  configureApp(app, {
    title: 'FlexiAttend - attendance service',
    description: 'WFH check-in and check-out, own history, HRD monitoring.',
  });
  // PORT_ATTENDANCE first, then the container PORT, then the local default. A
  // host PORT of "0" must not win, or the app binds a random port.
  const port = Number(process.env.PORT_ATTENDANCE ?? process.env.PORT) || 3002;
  await app.listen(port);
  console.log(`attendance listens on port ${port}`);
}
await bootstrap();
