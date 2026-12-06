-- Local-only synthetic demonstration (SPEC-01 revision 3.10): a small Cardiology team for week 2026-11-30
-- and ICU week 2026-12-07. Both are new department-weeks; no existing shift or assignment changes (AC-498).

UPDATE employee e SET display_name = n.name
FROM (VALUES
  ('b2000000-0000-4000-8000-000000000001'::uuid, 'Katharina Vogt'),
  ('b2000000-0000-4000-8000-000000000002'::uuid, 'Maximiliane Schulte-Bergmannshoff'),
  ('b2000000-0000-4000-8000-000000000003'::uuid, 'Yusuf Demir'),
  ('b2000000-0000-4000-8000-000000000004'::uuid, 'Johanna Brandl'),
  ('b2000000-0000-4000-8000-000000000005'::uuid, 'Piotr Wiśniewski'),
  ('b2000000-0000-4000-8000-000000000006'::uuid, 'Aylin Çelik')
) AS n(id, name)
WHERE e.id = n.id;

-- Aylin Çelik holds no Cardiology qualification, so candidates show a reason.
INSERT INTO employee_qualification (id, employee_id, qualification_code, valid_from)
SELECT ('c3200000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       ('b2000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       'CARD', '2024-01-01T00:00:00Z'::timestamptz
FROM generate_series(1, 5) AS n;

INSERT INTO employee_availability (id, employee_id, starts_at, ends_at)
SELECT ('c4200000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       ('b2000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
       '2026-11-30T00:00:00Z'::timestamptz, '2026-12-07T05:00:00Z'::timestamptz
FROM generate_series(1, 6) AS n;

INSERT INTO employee_absence (id, employee_id, starts_at, ends_at) VALUES
  ('c5200000-0000-4000-8000-000000000005', 'b2000000-0000-4000-8000-000000000005', '2026-12-04T23:00:00Z', '2026-12-05T23:00:00Z');

INSERT INTO shift (id, department_id, starts_at, ends_at, shift_type, required_role_code, required_qualification_code, required_headcount, version) VALUES
  ('5e200000-0000-4000-8000-000000000001', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', '2026-11-30T05:00:00Z', '2026-11-30T13:00:00Z', 'EARLY', 'NURSE', 'CARD', 2, 1),
  ('5e200000-0000-4000-8000-000000000002', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', '2026-11-30T13:00:00Z', '2026-11-30T21:00:00Z', 'LATE', 'NURSE', 'CARD', 2, 1),
  ('5e200000-0000-4000-8000-000000000003', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', '2026-12-01T05:00:00Z', '2026-12-01T13:00:00Z', 'EARLY', 'NURSE', 'CARD', 3, 1),
  ('5e200000-0000-4000-8000-000000000004', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', '2026-12-02T05:00:00Z', '2026-12-02T13:00:00Z', 'EARLY', 'NURSE', 'CARD', 1, 1),
  ('5e200000-0000-4000-8000-000000000005', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', '2026-12-02T21:00:00Z', '2026-12-03T05:00:00Z', 'NIGHT', 'NURSE', 'CARD', 2, 1),
  ('5e200000-0000-4000-8000-000000000006', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', '2026-12-03T05:00:00Z', '2026-12-03T13:00:00Z', 'EARLY', 'NURSE', 'CARD', 4, 1),
  ('5e200000-0000-4000-8000-000000000007', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', '2026-12-04T05:00:00Z', '2026-12-04T13:00:00Z', 'EARLY', 'NURSE', 'CARD', 1, 1),
  ('5e200000-0000-4000-8000-000000000008', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', '2026-12-05T05:00:00Z', '2026-12-05T13:00:00Z', 'EARLY', 'NURSE', 'CARD', 2, 1),
  ('5e200000-0000-4000-8000-000000000009', '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e', '2026-12-06T13:00:00Z', '2026-12-06T21:00:00Z', 'LATE', 'NURSE', 'CARD', 3, 1);

-- Shift 5 has nobody assigned. Employee 1 works six early shifts, 48 h against the 40 h limit:
-- the one named exception to the seed's hard-rule validity (SPEC-01 revision 3.10).
INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, source, confirmed_at)
SELECT ('e8200000-0000-4000-8000-' || lpad((a.shift * 10 + a.employee)::text, 12, '0'))::uuid,
       s.id, s.department_id, s.starts_at, s.ends_at,
       ('b2000000-0000-4000-8000-' || lpad(a.employee::text, 12, '0'))::uuid,
       'SEED', '2026-11-29T12:00:00Z'::timestamptz
FROM (VALUES (1, 1), (1, 2), (2, 3), (3, 1), (3, 4), (3, 5), (4, 1), (6, 1), (6, 2), (7, 1),
             (8, 1), (8, 2), (9, 2), (9, 3), (9, 4)) AS a(shift, employee)
JOIN shift s ON s.id = ('5e200000-0000-4000-8000-' || lpad(a.shift::text, 12, '0'))::uuid;

-- ICU week 2026-12-07 repeats week 2026-11-30 without its Monday early shift: that one would start two hours
-- after the Sunday night shift ends. Monday keeps the night shift, 16 h after it.
INSERT INTO shift (id, department_id, starts_at, ends_at, shift_type, required_role_code, required_qualification_code, required_headcount, version)
SELECT overlay(id::text placing '5e100000' from 1 for 8)::uuid, department_id,
       starts_at + interval '168 hours', ends_at + interval '168 hours',
       shift_type, required_role_code, required_qualification_code, required_headcount, 1
FROM shift
WHERE department_id = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
  AND starts_at >= '2026-11-29T23:00:00Z' AND starts_at < '2026-12-06T23:00:00Z'
  AND id <> '5e000000-0000-4000-8000-000000000008';

-- Availability continues where week 2026-11-30 ends, for those who were available up to that instant.
INSERT INTO employee_availability (id, employee_id, starts_at, ends_at)
SELECT overlay(e.id::text placing 'c4100000' from 1 for 8)::uuid, e.id,
       '2026-12-07T05:00:00Z'::timestamptz, '2026-12-14T05:00:00Z'::timestamptz
FROM employee e
WHERE e.department_id = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
  AND EXISTS (SELECT 1 FROM employee_availability v
              WHERE v.employee_id = e.id AND v.ends_at = '2026-12-07T05:00:00Z');

-- The same people take the repeated shift where they are still available, qualified and not absent.
-- Part of the Thursday early shift stays open, so the week differs from the one before.
INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, source, confirmed_at)
SELECT overlay(a.id::text placing '100000' from 3 for 6)::uuid, s.id, s.department_id, s.starts_at, s.ends_at,
       a.employee_id, 'SEED', '2026-11-29T12:00:00Z'::timestamptz
FROM (SELECT x.*, row_number() OVER (PARTITION BY x.shift_id ORDER BY x.id) AS position FROM assignment x) a
JOIN shift s ON s.id = overlay(a.shift_id::text placing '5e100000' from 1 for 8)::uuid
WHERE s.department_id = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
  AND NOT (a.shift_id = '5e000000-0000-4000-8000-00000000000a' AND a.position <= 5)
  AND EXISTS (SELECT 1 FROM employee_availability v
              WHERE v.employee_id = a.employee_id AND v.starts_at <= s.starts_at AND v.ends_at >= s.ends_at)
  AND EXISTS (SELECT 1 FROM employee_qualification q
              WHERE q.employee_id = a.employee_id AND q.qualification_code = s.required_qualification_code
                AND q.valid_from <= s.starts_at AND (q.valid_until IS NULL OR q.valid_until >= s.ends_at))
  AND NOT EXISTS (SELECT 1 FROM employee_absence b
                  WHERE b.employee_id = a.employee_id AND b.starts_at < s.ends_at AND b.ends_at > s.starts_at);
