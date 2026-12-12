import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { NotificationHub } from './notification-hub.service.js';
import { StreamTicketsService } from './stream-tickets.service.js';

/**
 * Rows first, delivery second. Other features (check-in confirmation) inject
 * NotificationsService to write a row after their own commit.
 */
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationHub, StreamTicketsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
