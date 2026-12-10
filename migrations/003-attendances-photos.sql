-- Migration 003: attendances and attendance_photos
-- Schema source: docs/system-design.md (ERD) -> diagrams/04-erd.mmd
-- Run: pnpm migration:run

-- One row per employee per work date. workDate is the Asia/Jakarta calendar
-- day; checkInAt / checkOutAt are UTC instants (NFR-C2).
CREATE TABLE attendances (
    id               VARCHAR2(36)  NOT NULL,
    employeeId       VARCHAR2(36)  NOT NULL,
    workDate         DATE          NOT NULL,
    checkInAt        TIMESTAMP(6)  NOT NULL,
    checkOutAt       TIMESTAMP(6),
    durationMinutes  NUMBER(5),
    status           VARCHAR2(10)  NOT NULL,
    note             VARCHAR2(255),
    createdAt        TIMESTAMP(6)  DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt        TIMESTAMP(6)  DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT PK_attendances PRIMARY KEY (id),
    CONSTRAINT UQ_attendances_employee_date UNIQUE (employeeId, workDate),
    CONSTRAINT CK_attendances_status CHECK (status IN ('PRESENT', 'LATE')),
    CONSTRAINT FK_attendances_employee FOREIGN KEY (employeeId) REFERENCES employees (id) ON DELETE CASCADE
);

CREATE INDEX IX_attendances_workDate ON attendances (workDate, status);

-- Bytes never live in Oracle: storageKey points at disk or a bucket (NFR-S3).
CREATE TABLE attendance_photos (
    id            VARCHAR2(36)  NOT NULL,
    attendanceId  VARCHAR2(36)  NOT NULL,
    kind          VARCHAR2(10)  NOT NULL,
    storageKey    VARCHAR2(255) NOT NULL,
    mimeType      VARCHAR2(60)  NOT NULL,
    sizeBytes     NUMBER(10)    NOT NULL,
    uploadedAt    TIMESTAMP(6)  DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT PK_attendance_photos PRIMARY KEY (id),
    CONSTRAINT CK_attendance_photos_kind CHECK (kind IN ('CHECK_IN', 'CHECK_OUT')),
    CONSTRAINT FK_attendance_photos_attendance FOREIGN KEY (attendanceId) REFERENCES attendances (id) ON DELETE CASCADE
);

CREATE INDEX IX_attendance_photos_attendanceId ON attendance_photos (attendanceId);
