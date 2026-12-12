import { Injectable, MessageEvent, OnModuleDestroy } from '@nestjs/common';
import { Observable, Subject, finalize, interval, map, merge, of } from 'rxjs';
import { NotificationViewDto } from './dto/notification-view.dto.js';

/**
 * The set of open streams, one subject per connection, keyed by the user id
 * from the token. A notification is only written here after its row is
 * committed, so a rolled-back write can never produce an event.
 *
 * In memory on purpose: one attendance container is the documented limit.
 * A second replica needs Redis or a sticky session (docs/bonus-features.md).
 */
@Injectable()
export class NotificationHub implements OnModuleDestroy {
  private readonly streams = new Map<string, Set<Subject<MessageEvent>>>();
  private readonly heartbeatMs = Number(process.env.SSE_HEARTBEAT_MS ?? 25_000);

  subscribe(userId: string, unread: number): Observable<MessageEvent> {
    const subject = new Subject<MessageEvent>();
    const set = this.streams.get(userId) ?? new Set<Subject<MessageEvent>>();
    set.add(subject);
    this.streams.set(userId, set);

    // The first event is the current count, so the badge is right on connect.
    const initial: MessageEvent = { type: 'unread-count', data: { unread } };
    const beat: Observable<MessageEvent> = interval(this.heartbeatMs).pipe(
      map(() => ({
        type: 'heartbeat',
        data: { at: new Date().toISOString() },
      })),
    );

    return merge(of(initial), subject.asObservable(), beat).pipe(
      finalize(() => {
        set.delete(subject);
        if (set.size === 0) this.streams.delete(userId);
      }),
    );
  }

  /** Called after the row is committed. Dead subjects are dropped on failure. */
  publish(userId: string, notification: NotificationViewDto, unread: number): void {
    const set = this.streams.get(userId);
    if (!set) return;
    for (const subject of set) {
      try {
        subject.next({ type: 'notification', id: notification.id, data: notification });
        subject.next({ type: 'unread-count', data: { unread } });
      } catch {
        set.delete(subject);
      }
    }
    if (set.size === 0) this.streams.delete(userId);
  }

  /** A read change moves the badge and nothing else. */
  publishUnread(userId: string, unread: number): void {
    const set = this.streams.get(userId);
    if (!set) return;
    for (const subject of set) {
      try {
        subject.next({ type: 'unread-count', data: { unread } });
      } catch {
        set.delete(subject);
      }
    }
    if (set.size === 0) this.streams.delete(userId);
  }

  /** Number of open streams for one user; used by tests and health checks. */
  openStreams(userId: string): number {
    return this.streams.get(userId)?.size ?? 0;
  }

  onModuleDestroy(): void {
    for (const set of this.streams.values()) {
      for (const subject of set) subject.complete();
    }
    this.streams.clear();
  }
}
