import { NotFoundException } from '@nestjs/common';
import { NotificationsService } from './notifications.service.js';

const token = { sub: 'u1', role: 'EMPLOYEE' as const, employeeId: 'e1' };

const storedRow = {
  ID: 'n1',
  USERID: 'u1',
  TYPE: 'CHECK_IN_CONFIRMED',
  TITLE: 'Absen masuk tercatat',
  BODY: 'Kamu tercatat masuk pukul 08:01 WIB.',
  PAYLOAD: '{"attendanceId":"a1"}',
  DEDUPEKEY: 'checkin:a1',
  READAT: null,
  CREATEDAT: new Date('2026-12-12T01:01:37Z'),
};

function build(query: ReturnType<typeof vi.fn>, hub = { publish: vi.fn(), publishUnread: vi.fn() }) {
  return { service: new NotificationsService({ query } as never, hub as never), hub };
}

describe('NotificationsService', () => {
  it('writes the row, then publishes it with the new unread count', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([]) // INSERT
      .mockResolvedValueOnce([storedRow]) // SELECT the new row
      .mockResolvedValueOnce([{ UNREAD: 1 }]); // COUNT
    const { service, hub } = build(query);

    const created = await service.create({
      userId: 'u1',
      type: 'CHECK_IN_CONFIRMED',
      title: 'Absen masuk tercatat',
      body: 'Kamu tercatat masuk pukul 08:01 WIB.',
      payload: { attendanceId: 'a1' },
      dedupeKey: 'checkin:a1',
    });

    expect(created).toMatchObject({ id: 'n1', type: 'CHECK_IN_CONFIRMED', payload: { attendanceId: 'a1' } });
    expect(query.mock.calls[0][1]).toContain('checkin:a1');
    expect(hub.publish).toHaveBeenCalledWith('u1', expect.objectContaining({ id: 'n1' }), 1);
  });

  it('treats a duplicate key as a no-op, not an error', async () => {
    const query = vi.fn().mockRejectedValueOnce(new Error('ORA-00001: unique constraint violated'));
    const { service, hub } = build(query);

    const created = await service.create({
      userId: 'u1',
      type: 'CHECK_IN_REMINDER',
      title: 'Jangan lupa check-in',
      body: 'Check-in dibuka 08:00-09:00 WIB.',
      dedupeKey: '2026-12-12',
    });

    expect(created).toBeNull();
    expect(hub.publish).not.toHaveBeenCalled();
  });

  it('lists only the caller rows, newest first, with the payload parsed', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([storedRow])
      .mockResolvedValueOnce([{ TOTAL: 1 }]);
    const { service } = build(query);

    const page = await service.list(token, { page: 1, limit: 20 });

    expect(page.data[0].payload).toEqual({ attendanceId: 'a1' });
    expect(page.data[0].readAt).toBeNull();
    expect(page.meta).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });
    expect(query.mock.calls[0][1]).toEqual(['u1']);
    expect(String(query.mock.calls[0][0])).toContain('ORDER BY CREATEDAT DESC');
  });

  it('filters on the unread state, not on a second flag', async () => {
    const query = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{ TOTAL: 0 }]);
    const { service } = build(query);

    await service.list(token, { unreadOnly: 'true', page: 1, limit: 20 });

    expect(String(query.mock.calls[0][0])).toContain('READAT IS NULL');
  });

  it('marks one as read and keeps the first timestamp', async () => {
    const readRow = { ...storedRow, READAT: new Date('2026-12-12T01:02:19Z') };
    const query = vi
      .fn()
      .mockResolvedValueOnce(1) // UPDATE
      .mockResolvedValueOnce([readRow]) // SELECT
      .mockResolvedValueOnce([{ UNREAD: 0 }]); // COUNT
    const { service, hub } = build(query);

    const first = await service.markRead(token, 'n1');
    expect(first.readAt).toBe('2026-12-12T01:02:19.000Z');
    expect(String(query.mock.calls[0][0])).toContain('READAT IS NULL');
    expect(hub.publishUnread).toHaveBeenCalledWith('u1', 0);
  });

  it("answers not-found for another user's notification", async () => {
    const query = vi.fn().mockResolvedValueOnce(0).mockResolvedValueOnce([]);
    const { service } = build(query);

    await expect(service.markRead(token, 'n1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('marks all as read and reports how many changed', async () => {
    const query = vi.fn().mockResolvedValueOnce(7);
    const { service, hub } = build(query);

    await expect(service.markAllRead(token)).resolves.toEqual({ updated: 7 });
    expect(hub.publishUnread).toHaveBeenCalledWith('u1', 0);
  });

  it('counts unread rows for the token subject', async () => {
    const query = vi.fn().mockResolvedValueOnce([{ UNREAD: 3 }]);
    const { service } = build(query);

    await expect(service.count(token)).resolves.toEqual({ unread: 3 });
    expect(query.mock.calls[0][1]).toEqual(['u1']);
  });
});
