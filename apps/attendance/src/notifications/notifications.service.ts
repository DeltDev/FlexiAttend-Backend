import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import type { JwtPayload } from '@app/common';
import { NotificationHub } from './notification-hub.service.js';
import { NotificationQueryDto } from './dto/notification-query.dto.js';
import {
  NotificationListDto,
  NotificationType,
  NotificationViewDto,
  ReadAllDto,
  UnreadCountDto,
} from './dto/notification-view.dto.js';

export const NOTIFICATION_MESSAGES = {
  notFound: 'Notifikasi tidak ditemukan',
} as const;

const ROW_COLUMNS = `ID, USERID, TYPE, TITLE, BODY, PAYLOAD, DEDUPEKEY, READAT, CREATEDAT`;

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  payload?: Record<string, unknown>;
  /** The same user, type and key can only exist once. */
  dedupeKey: string;
}

/**
 * Notifications belong to the account in the token. There is no route that
 * takes someone else's id, and the only read state is the timestamp stored in
 * READAT: null means unread.
 */
@Injectable()
export class NotificationsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly hub: NotificationHub,
  ) {}

  /**
   * Persist first, deliver second. A duplicate key is a no-op, not an error:
   * a retry or a double schedule must not throw at the caller.
   */
  async create(input: CreateNotificationInput): Promise<NotificationViewDto | null> {
    const id = randomUUID();
    try {
      await this.dataSource.query(
        `INSERT INTO NOTIFICATIONS (ID, USERID, TYPE, TITLE, BODY, PAYLOAD, DEDUPEKEY)
         VALUES (:1, :2, :3, :4, :5, :6, :7)`,
        [
          id,
          input.userId,
          input.type,
          input.title,
          input.body,
          JSON.stringify(input.payload ?? {}),
          input.dedupeKey,
        ],
      );
    } catch (error) {
      const text = String(error);
      if (text.includes('ORA-00001') || text.includes('unique constraint')) {
        return null; // the same notification already exists
      }
      throw error;
    }

    const row = await this.one(id);
    if (!row) return null;
    this.hub.publish(input.userId, row, await this.unreadCount(input.userId));
    return row;
  }

  async list(user: JwtPayload, query: NotificationQueryDto): Promise<NotificationListDto> {
    const { page, limit } = query;
    const onlyUnread = query.unreadOnly === 'true';
    const where = onlyUnread ? 'USERID = :1 AND READAT IS NULL' : 'USERID = :1';
    const offset = (page - 1) * limit;

    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT ${ROW_COLUMNS}
         FROM NOTIFICATIONS
        WHERE ${where}
        ORDER BY CREATEDAT DESC
       OFFSET ${offset} ROWS FETCH NEXT ${limit} ROWS ONLY`,
      [user.sub],
    );
    const counted: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT COUNT(*) AS TOTAL FROM NOTIFICATIONS WHERE ${where}`,
      [user.sub],
    );
    const total = Number(counted[0]?.TOTAL ?? 0);

    return {
      data: rows.map((row) => rowFromRaw(row)),
      meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async unreadCount(userId: string): Promise<number> {
    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT COUNT(*) AS UNREAD FROM NOTIFICATIONS WHERE USERID = :1 AND READAT IS NULL`,
      [userId],
    );
    return Number(rows[0]?.UNREAD ?? 0);
  }

  async count(user: JwtPayload): Promise<UnreadCountDto> {
    return { unread: await this.unreadCount(user.sub) };
  }

  /**
   * Idempotent: the first call stamps READAT, a second one keeps it. Another
   * user's id answers not-found, so an id cannot be probed.
   */
  async markRead(user: JwtPayload, id: string): Promise<NotificationViewDto> {
    await this.dataSource.query(
      `UPDATE NOTIFICATIONS
          SET READAT = SYS_EXTRACT_UTC(SYSTIMESTAMP)
        WHERE ID = :1 AND USERID = :2 AND READAT IS NULL`,
      [id, user.sub],
    );
    const row = await this.one(id, user.sub);
    if (!row) throw new NotFoundException([NOTIFICATION_MESSAGES.notFound]);
    this.hub.publishUnread(user.sub, await this.unreadCount(user.sub));
    return row;
  }

  async markAllRead(user: JwtPayload): Promise<ReadAllDto> {
    const result: unknown = await this.dataSource.query(
      `UPDATE NOTIFICATIONS
          SET READAT = SYS_EXTRACT_UTC(SYSTIMESTAMP)
        WHERE USERID = :1 AND READAT IS NULL`,
      [user.sub],
    );
    const updated = Number(result);
    this.hub.publishUnread(user.sub, 0);
    return { updated };
  }

  /** One row, scoped to the owner when a user id is given. */
  async one(id: string, userId?: string): Promise<NotificationViewDto | null> {
    const rows: Array<Record<string, unknown>> = await this.dataSource.query(
      `SELECT ${ROW_COLUMNS} FROM NOTIFICATIONS WHERE ID = :1${userId ? ' AND USERID = :2' : ''}`,
      userId ? [id, userId] : [id],
    );
    return rows[0] ? rowFromRaw(rows[0]) : null;
  }
}

function rowFromRaw(raw: Record<string, unknown>): NotificationViewDto {
  let payload: Record<string, unknown> = {};
  try {
    payload = raw.PAYLOAD ? JSON.parse(String(raw.PAYLOAD)) : {};
  } catch {
    // The column carries a JSON check; a bad value falls back to {}.
    payload = {};
  }
  return {
    id: String(raw.ID),
    type: String(raw.TYPE) as NotificationType,
    title: String(raw.TITLE),
    body: String(raw.BODY),
    payload,
    readAt: raw.READAT ? new Date(raw.READAT as string | Date).toISOString() : null,
    createdAt: new Date(raw.CREATEDAT as string | Date).toISOString(),
  };
}
