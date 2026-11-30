-- Local-only synthetic demonstration. This migration owns a new department-week.
INSERT INTO department (id, code, name) VALUES
  ('0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', 'ICU', 'Intensive Care Unit'),
  ('1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', 'CARD', 'Cardiology'),
  ('2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e', 'ED', 'Emergency Department');

INSERT INTO job_role (code, name) VALUES
  ('NURSE', 'Nurse'),
  ('CARE_ASSISTANT', 'Care assistant');

INSERT INTO qualification (code, name) VALUES
  ('ICU', 'Intensive care'),
  ('CARD', 'Cardiology'),
  ('ED', 'Emergency care');

INSERT INTO employee (id, department_id, display_name, job_role_code, active) VALUES
  ('a1000000-0000-4000-8000-000000000001', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', 'Anna Becker', 'NURSE', true),
  ('a1000000-0000-4000-8000-000000000002', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', 'Ben Hoffmann', 'NURSE', true),
  ('a1000000-0000-4000-8000-000000000003', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', 'Clara Schulz', 'NURSE', true),
  ('a1000000-0000-4000-8000-000000000004', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', 'David Wagner', 'NURSE', true),
  ('a1000000-0000-4000-8000-000000000005', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', 'Eva Fischer', 'NURSE', true),
  ('a1000000-0000-4000-8000-000000000006', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', 'Felix Weber', 'NURSE', true),
  ('a1000000-0000-4000-8000-000000000007', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', 'Greta Neumann', 'NURSE', true),
  ('a1000000-0000-4000-8000-000000000000', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', 'Özlem Kaya', 'CARE_ASSISTANT', true);

INSERT INTO employee (id, department_id, display_name, job_role_code, active)
SELECT ('b2000000-0000-4000-8000-' || lpad(to_hex(i), 12, '0'))::uuid,
       CASE WHEN i <= 6 THEN '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e'::uuid
            ELSE '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e'::uuid END,
       'Synthetic Nurse ' || i, 'NURSE', true
FROM generate_series(1, 12) AS i;

INSERT INTO employee_qualification (id, employee_id, qualification_code, valid_from)
SELECT ('c3000000-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid,
       ('a1000000-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid,
       'ICU', '2024-01-01T00:00:00Z'::timestamptz
FROM (VALUES (1), (3), (4), (5), (6), (7)) AS ids(n);

INSERT INTO employee_availability (id, employee_id, starts_at, ends_at)
SELECT ('c4000000-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid,
       ('a1000000-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid,
       '2026-11-30T00:00:00Z'::timestamptz, '2026-12-07T00:00:00Z'::timestamptz
FROM (VALUES (1), (3), (4), (5), (6), (7)) AS ids(n);

-- Published local-only demo credentials: each user has password "demo-pass-2026".
INSERT INTO app_user (id, username, display_name, password_hash, role, enabled) VALUES
  ('d5000000-0000-4000-8000-000000000001', 'mara', 'Mara Klein (demo)', '{bcrypt}$2y$10$WO3IhY.bxPV.rZnLmzQHnusIE4H2cxrqd..0.dxReop4aKXGjiLdq', 'STAFFING_MANAGER', true),
  ('d5000000-0000-4000-8000-000000000002', 'sara', 'Sara Wolf (demo)', '{bcrypt}$2y$10$WO3IhY.bxPV.rZnLmzQHnusIE4H2cxrqd..0.dxReop4aKXGjiLdq', 'STAFFING_MANAGER', true),
  ('d5000000-0000-4000-8000-000000000003', 'timo', 'Timo Jung (demo)', '{bcrypt}$2y$10$WO3IhY.bxPV.rZnLmzQHnusIE4H2cxrqd..0.dxReop4aKXGjiLdq', 'DEPARTMENT_MANAGER', true),
  ('d5000000-0000-4000-8000-000000000004', 'lena', 'Lena Berg (demo)', '{bcrypt}$2y$10$WO3IhY.bxPV.rZnLmzQHnusIE4H2cxrqd..0.dxReop4aKXGjiLdq', 'STAFFING_MANAGER', true),
  ('d5000000-0000-4000-8000-000000000005', 'noah', 'Noah Hahn (demo)', '{bcrypt}$2y$10$WO3IhY.bxPV.rZnLmzQHnusIE4H2cxrqd..0.dxReop4aKXGjiLdq', 'STAFFING_MANAGER', true),
  ('d5000000-0000-4000-8000-000000000006', 'ida', 'Ida König (demo)', '{bcrypt}$2y$10$WO3IhY.bxPV.rZnLmzQHnusIE4H2cxrqd..0.dxReop4aKXGjiLdq', 'STAFFING_MANAGER', false);

INSERT INTO user_department_scope (user_id, department_id) VALUES
  ('d5000000-0000-4000-8000-000000000001', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'),
  ('d5000000-0000-4000-8000-000000000002', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'),
  ('d5000000-0000-4000-8000-000000000003', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'),
  ('d5000000-0000-4000-8000-000000000004', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e'),
  ('d5000000-0000-4000-8000-000000000005', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'),
  ('d5000000-0000-4000-8000-000000000005', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e'),
  ('d5000000-0000-4000-8000-000000000006', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d');

-- The live seed starts before the example's Anna confirmation: two of three night slots are filled.
INSERT INTO shift (id, department_id, starts_at, ends_at, shift_type, required_role_code, required_qualification_code, required_headcount, version) VALUES
  ('5e000000-0000-4000-8000-000000000001', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-11-30T21:00:00Z', '2026-12-01T05:00:00Z', 'NIGHT', 'NURSE', 'ICU', 3, 3),
  ('5e000000-0000-4000-8000-000000000002', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-12-01T07:00:00Z', '2026-12-01T15:00:00Z', 'EARLY', 'NURSE', 'ICU', 2, 1),
  ('5e000000-0000-4000-8000-000000000003', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-12-02T07:00:00Z', '2026-12-02T15:00:00Z', 'EARLY', 'NURSE', 'ICU', 2, 1),
  ('5e000000-0000-4000-8000-000000000004', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-12-03T13:00:00Z', '2026-12-03T21:00:00Z', 'LATE', 'NURSE', 'ICU', 2, 1),
  ('5e000000-0000-4000-8000-000000000005', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-12-04T05:00:00Z', '2026-12-04T13:00:00Z', 'EARLY', 'NURSE', 'ICU', 2, 1),
  ('5e000000-0000-4000-8000-000000000006', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-12-05T17:00:00Z', '2026-12-06T05:00:00Z', 'NIGHT', 'NURSE', 'ICU', 1, 1),
  ('5e000000-0000-4000-8000-000000000007', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-12-06T21:00:00Z', '2026-12-07T05:00:00Z', 'NIGHT', 'NURSE', 'ICU', 2, 1);

INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, source, confirmed_at)
VALUES
  ('e6000000-0000-4000-8000-000000000001', '5e000000-0000-4000-8000-000000000001', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-11-30T21:00:00Z', '2026-12-01T05:00:00Z', 'a1000000-0000-4000-8000-000000000004', 'SEED', '2026-11-29T12:00:00Z'),
  ('e6000000-0000-4000-8000-000000000002', '5e000000-0000-4000-8000-000000000001', '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-11-30T21:00:00Z', '2026-12-01T05:00:00Z', 'a1000000-0000-4000-8000-000000000007', 'SEED', '2026-11-29T12:00:00Z');
