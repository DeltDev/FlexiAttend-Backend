import { NestFactory } from '@nestjs/core';
import { configureApp } from '@app/common';
import { AttendanceModule } from './attendance.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AttendanceModule);
  configureApp(app, {
    title: 'FlexiAttend - attendance service',
    description: 'WFH check-in and check-out, own history, HRD monitoring.',
  });
  // PORT_ATTENDANCE first, then the local default. A host PORT (set by the
  // shell or IDE, e.g. 50595) must not win. Compose sets PORT_ATTENDANCE
  // explicitly, so Docker keeps working without the generic PORT.
  const port = Number(process.env.PORT_ATTENDANCE) || 3002;
  await app.listen(port);
  console.log(`attendance listens on port ${port}`);
}
await bootstrap();
