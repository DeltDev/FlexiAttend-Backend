-- Migration 001: positions and users
-- Schema source: docs/system-design.md (ERD) -> diagrams/04-erd.mmd
-- Run: pnpm migration:run
--
-- This file also tears down the whole schema, children first, so the three
-- migrations can be replayed on a database that already has the tables.
-- Oracle has no DROP TABLE IF EXISTS and no CASCADE for FKs, so every drop
-- is guarded and failures are ignored.

BEGIN
  FOR t IN (SELECT table_name FROM user_tables
            WHERE table_name IN ('ATTENDANCE_PHOTOS','ATTENDANCES','EMPLOYEES','USERS','POSITIONS')
            ORDER BY CASE table_name
                       WHEN 'ATTENDANCE_PHOTOS' THEN 1
                       WHEN 'ATTENDANCES' THEN 2
                       WHEN 'EMPLOYEES' THEN 3
                       WHEN 'USERS' THEN 4
                       ELSE 5
                     END) LOOP
    EXECUTE IMMEDIATE 'DROP TABLE "' || t.table_name || '" PURGE';
  END LOOP;
END;
/

-- Reference data for the employee form (FR-E7). Grows with the organisation,
-- so it is a real table and not a CHECK constraint.
CREATE TABLE positions (
    id      VARCHAR2(36)  NOT NULL,
    code    VARCHAR2(20)  NOT NULL,
    name    VARCHAR2(80)  NOT NULL,
    CONSTRAINT PK_positions PRIMARY KEY (id),
    CONSTRAINT UQ_positions_code UNIQUE (code)
);

-- One login identity per person: e-mail, plus the role the guards read.
CREATE TABLE users (
    id            VARCHAR2(36)  NOT NULL,
    email         VARCHAR2(150) NOT NULL,
    passwordHash  VARCHAR2(255) NOT NULL,
    role          VARCHAR2(20)  NOT NULL,
    isActive      NUMBER(1)     DEFAULT 1 NOT NULL,
    lastLoginAt   TIMESTAMP(6),
    createdAt     TIMESTAMP(6)  DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt     TIMESTAMP(6)  DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT PK_users PRIMARY KEY (id),
    CONSTRAINT UQ_users_email UNIQUE (email),
    CONSTRAINT CK_users_role CHECK (role IN ('EMPLOYEE', 'HRD_ADMIN')),
    CONSTRAINT CK_users_isActive CHECK (isActive IN (0, 1))
);
