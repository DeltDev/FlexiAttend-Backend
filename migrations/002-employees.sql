-- Migration 002: employees
-- Schema source: docs/system-design.md (ERD) -> diagrams/04-erd.mmd
-- Run: pnpm migration:run

-- HR profile of a staff member. One-to-one with users: deleting the account
-- would orphan history, so the FK stays restrictive. Oracle has no
-- ON DELETE NO ACTION and no RESTRICT, so the clause is omitted: a plain FK
-- already blocks the delete.
CREATE TABLE employees (
    id                VARCHAR2(36)  NOT NULL,
    userId            VARCHAR2(36)  NOT NULL,
    fullName          VARCHAR2(120) NOT NULL,
    positionId        VARCHAR2(36)  NOT NULL,
    joinedAt          DATE          NOT NULL,
    phone             VARCHAR2(20),
    employmentStatus  VARCHAR2(20)  DEFAULT 'ACTIVE' NOT NULL,
    createdAt         TIMESTAMP(6)  DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updatedAt         TIMESTAMP(6)  DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT PK_employees PRIMARY KEY (id),
    CONSTRAINT UQ_employees_userId UNIQUE (userId),
    CONSTRAINT CK_employees_status CHECK (employmentStatus IN ('ACTIVE', 'INACTIVE')),
    CONSTRAINT FK_employees_user FOREIGN KEY (userId) REFERENCES users (id),
    CONSTRAINT FK_employees_position FOREIGN KEY (positionId) REFERENCES positions (id)
);

CREATE INDEX IX_employees_fullName ON employees (fullName);
