import {
  Controller,
  Get,
  MessageEvent,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Sse,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, Public, type JwtPayload } from '@app/common';
import { Observable } from 'rxjs';
import { NotificationsService } from './notifications.service.js';
import { StreamTicketsService } from './stream-tickets.service.js';
import { NotificationHub } from './notification-hub.service.js';
import { NotificationQueryDto } from './dto/notification-query.dto.js';
import {
  NotificationListDto,
  NotificationViewDto,
  ReadAllDto,
  StreamTicketDto,
  UnreadCountDto,
} from './dto/notification-view.dto.js';
import { ErrorResponseDto } from '../common/error-response.dto.js';

function errorExample(statusCode: number, error: string, message: string[], path: string) {
  return { statusCode, error, message, path, timestamp: '2026-12-11T02:30:00.000Z' };
}

/**
 * The bell's routes. The literal paths come first: otherwise `unread-count`
 * and `read-all` would be read as ids. The stream is the only route without a
 * bearer token: it spends a single-use ticket instead.
 */
@ApiTags('Notifications')
@ApiBearerAuth('bearer')
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly tickets: StreamTicketsService,
    private readonly hub: NotificationHub,
  ) {}

  @Get('unread-count')
  @ApiOperation({
    summary: 'Unread notifications for the caller',
    description: 'Cheap enough to call every time the bell is drawn.',
  })
  @ApiResponse({ status: 200, description: 'The count.', type: UnreadCountDto })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/notifications/unread-count'),
  })
  count(@CurrentUser() user: JwtPayload): Promise<UnreadCountDto> {
    return this.notifications.count(user);
  }

  @Put('read-all')
  @ApiOperation({
    summary: 'Mark every unread notification of the caller as read',
    description: 'One statement. Answers how many rows changed.',
  })
  @ApiResponse({ status: 200, description: 'Rows that were unread.', type: ReadAllDto })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/notifications/read-all'),
  })
  readAll(@CurrentUser() user: JwtPayload): Promise<ReadAllDto> {
    return this.notifications.markAllRead(user);
  }

  @Post('stream-ticket')
  @ApiOperation({
    summary: 'Trade the bearer token for a single-use stream ticket',
    description:
      'EventSource cannot send an Authorization header, and a token in the address would land in proxy logs. The ticket lives 60 seconds, works once and is throttled per user.',
  })
  @ApiResponse({ status: 201, description: 'The ticket and its expiry.', type: StreamTicketDto })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/notifications/stream-ticket'),
  })
  @ApiResponse({
    status: 429,
    description: 'More than ten tickets in a minute.',
    type: ErrorResponseDto,
    example: errorExample(429, 'Too Many Requests', ['Terlalu banyak permintaan, coba lagi sebentar'], '/api/notifications/stream-ticket'),
  })
  ticket(@CurrentUser() user: JwtPayload): StreamTicketDto {
    return this.tickets.issue(user.sub);
  }

  @Public()
  @Sse('stream')
  @ApiQuery({ name: 'ticket', required: true, description: 'From POST /api/notifications/stream-ticket.' })
  @ApiOperation({
    summary: 'Live notification stream (server-sent events)',
    description:
      'The ticket is validated and spent before any header is written, so a bad ticket still answers with the normal JSON error. The first event is the current unread count, then one notification per commit and a heartbeat every 25 seconds.',
  })
  stream(@Query('ticket') ticket: string): Observable<MessageEvent> {
    const userId = this.tickets.spend(ticket);
    return new Observable<MessageEvent>((subscriber) => {
      let live: { unsubscribe: () => void } | null = null;
      this.notifications
        .unreadCount(userId)
        .then((unread) => {
          if (subscriber.closed) return;
          live = this.hub.subscribe(userId, unread).subscribe(subscriber);
        })
        .catch((error: unknown) => subscriber.error(error));
      // Closing the connection removes the subscriber and stops the heartbeat.
      return () => live?.unsubscribe();
    });
  }

  @Get()
  @ApiOperation({
    summary: 'Notifications of the caller, newest first',
    description: 'Page size is capped at 100. `unreadOnly=true` filters on READAT IS NULL.',
  })
  @ApiResponse({ status: 200, description: 'One page of notifications.', type: NotificationListDto })
  @ApiResponse({
    status: 400,
    description: 'Bad page, limit or unreadOnly value.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', ['limit tidak boleh lebih dari 100'], '/api/notifications'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/notifications'),
  })
  list(
    @CurrentUser() user: JwtPayload,
    @Query() query: NotificationQueryDto,
  ): Promise<NotificationListDto> {
    return this.notifications.list(user, query);
  }

  @Put(':id/read')
  @ApiOperation({
    summary: 'Mark one notification as read',
    description:
      'Idempotent: the first call stamps READAT, a later one keeps it. Another user\'s id answers 404, never 403, so ids cannot be probed.',
  })
  @ApiParam({ name: 'id', example: '8f14e45f-ceea-467a-9fda-1c0f0b6f1d21' })
  @ApiResponse({ status: 200, description: 'The row, with READAT set.', type: NotificationViewDto })
  @ApiResponse({
    status: 400,
    description: 'The id is not a UUID.',
    type: ErrorResponseDto,
    example: errorExample(400, 'Bad Request', ['Validation failed (uuid is expected)'], '/api/notifications/8f14e45f-ceea-467a-9fda-1c0f0b6f1d21/read'),
  })
  @ApiResponse({
    status: 401,
    description: 'Missing or invalid token.',
    type: ErrorResponseDto,
    example: errorExample(401, 'Unauthorized', ['Token tidak ditemukan'], '/api/notifications/8f14e45f-ceea-467a-9fda-1c0f0b6f1d21/read'),
  })
  @ApiResponse({
    status: 404,
    description: 'No notification with that id for this user.',
    type: ErrorResponseDto,
    example: errorExample(404, 'Not Found', ['Notifikasi tidak ditemukan'], '/api/notifications/8f14e45f-ceea-467a-9fda-1c0f0b6f1d21/read'),
  })
  markRead(
    @CurrentUser() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<NotificationViewDto> {
    return this.notifications.markRead(user, id);
  }
}
