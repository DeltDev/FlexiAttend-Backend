-- Migration 004: reference data for the employee form (FR-E7)
-- Idempotent: running it twice keeps one row per code.
-- Run: pnpm migration:run

INSERT INTO positions (id, code, name)
SELECT 'b1a7f0c2-0000-4000-8000-000000000001', 'HRD-MGR', 'HRD Manager' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM positions WHERE code = 'HRD-MGR');

INSERT INTO positions (id, code, name)
SELECT 'b1a7f0c2-0000-4000-8000-000000000002', 'HRD-STF', 'HRD Staff' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM positions WHERE code = 'HRD-STF');

INSERT INTO positions (id, code, name)
SELECT 'b1a7f0c2-0000-4000-8000-000000000003', 'IT-DEV', 'Software Developer' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM positions WHERE code = 'IT-DEV');

INSERT INTO positions (id, code, name)
SELECT 'b1a7f0c2-0000-4000-8000-000000000004', 'IT-QA', 'Quality Assurance' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM positions WHERE code = 'IT-QA');

INSERT INTO positions (id, code, name)
SELECT 'b1a7f0c2-0000-4000-8000-000000000005', 'FIN-ACC', 'Finance Accountant' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM positions WHERE code = 'FIN-ACC');

COMMIT;
