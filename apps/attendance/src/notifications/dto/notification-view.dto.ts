import { ApiProperty } from '@nestjs/swagger';

export type NotificationType =
  | 'CHECK_IN_REMINDER'
  | 'CHECK_OUT_REMINDER'
  | 'CHECK_IN_CONFIRMED'
  | 'CHECK_OUT_CONFIRMED'
  | 'MISSING_CHECKOUT_ALERT'
  | 'DAILY_DIGEST';

/** One notification, as the bell and the list route return it. */
export class NotificationViewDto {
  @ApiProperty({ example: '8f14e45f-ceea-467a-9fda-1c0f0b6f1d21' })
  id!: string;

  @ApiProperty({
    example: 'CHECK_IN_CONFIRMED',
    enum: [
      'CHECK_IN_REMINDER',
      'CHECK_OUT_REMINDER',
      'CHECK_IN_CONFIRMED',
      'CHECK_OUT_CONFIRMED',
      'MISSING_CHECKOUT_ALERT',
      'DAILY_DIGEST',
    ],
  })
  type!: NotificationType;

  @ApiProperty({ example: 'Absen masuk tercatat' })
  title!: string;

  @ApiProperty({ example: 'Kamu tercatat masuk pukul 08:57 WIB.' })
  body!: string;

  @ApiProperty({
    example: { attendanceId: '7c9e6679-7425-40de-944b-e07fc1f90ae7' },
    description: 'Context for a deep link. Always an object.',
  })
  payload!: Record<string, unknown>;

  @ApiProperty({ example: null, nullable: true })
  readAt!: string | null;

  @ApiProperty({ example: '2026-12-08T01:57:12.000Z' })
  createdAt!: string;
}

export class NotificationListDto {
  @ApiProperty({ type: [NotificationViewDto] })
  data!: NotificationViewDto[];

  @ApiProperty({
    example: { page: 1, limit: 20, total: 2, totalPages: 1 },
  })
  meta!: { page: number; limit: number; total: number; totalPages: number };
}

export class UnreadCountDto {
  @ApiProperty({ example: 3 })
  unread!: number;
}

export class ReadAllDto {
  @ApiProperty({ example: 7, description: 'Rows that were unread before the call.' })
  updated!: number;
}

export class StreamTicketDto {
  @ApiProperty({ example: '9f2c0f1b8a7d4c6e5b3a291807f6e5d4' })
  ticket!: string;

  @ApiProperty({ example: '2026-12-08T03:13:44.000Z' })
  expiresAt!: string;
}
