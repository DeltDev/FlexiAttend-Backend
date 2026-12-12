-- Migration 005: notifications
-- Source: docs/bonus-features.md section 2.6.
-- Rows are written first and delivered second: the stream is a channel, the
-- table is the truth. dedupeKey + the unique key turn "never remind twice"
-- into a database fact.

CREATE TABLE notifications (
    id          VARCHAR2(36)   NOT NULL,
    userId      VARCHAR2(36)   NOT NULL,
    type        VARCHAR2(32)   NOT NULL,
    title       VARCHAR2(120)  NOT NULL,
    body        VARCHAR2(400)  NOT NULL,
    payload     VARCHAR2(1000) NOT NULL,
    dedupeKey   VARCHAR2(64)   NOT NULL,
    readAt      TIMESTAMP(6),
    createdAt   TIMESTAMP(6)   DEFAULT SYS_EXTRACT_UTC(SYSTIMESTAMP) NOT NULL,
    CONSTRAINT PK_notifications PRIMARY KEY (id),
    CONSTRAINT CK_notifications_type CHECK (type IN (
        'CHECK_IN_REMINDER', 'CHECK_OUT_REMINDER', 'CHECK_IN_CONFIRMED',
        'CHECK_OUT_CONFIRMED', 'MISSING_CHECKOUT_ALERT', 'DAILY_DIGEST'
    )),
    CONSTRAINT CK_notifications_payload_json CHECK (payload IS JSON),
    CONSTRAINT FK_notifications_user FOREIGN KEY (userId) REFERENCES users (id),
    CONSTRAINT UQ_notifications_dedupe UNIQUE (userId, type, dedupeKey)
);

-- "This user's unread first" is the only list query the bell makes.
CREATE INDEX IX_notifications_user_unread ON notifications (userId, readAt, createdAt DESC);
