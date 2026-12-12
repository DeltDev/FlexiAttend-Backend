import { Module } from '@nestjs/common';
import { TrackerController } from './tracker.controller.js';
import { TrackerService } from './tracker.service.js';

/** Personal attendance projection. No table, no write path. */
@Module({
  controllers: [TrackerController],
  providers: [TrackerService],
})
export class TrackerModule {}
