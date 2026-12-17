-- Local-only synthetic demonstration: ICU and Cardiology weeks 2026-12-14 and 2026-12-21, so that a demo database
-- started in mid-December has shifts to confirm and to remove. All four are new department-weeks; no existing shift,
-- assignment or availability row changes (the earlier weeks keep their rows, SPEC-01 AC-498).
-- Berlin is on CET all four weeks, so a shift moved by whole days keeps its local time.

-- Availability continues for everybody who was available up to the end of the previous demo week.
-- ICU: week 2026-12-07 ends at 2026-12-14T05:00Z (V006). Cardiology: week 2026-11-30 ends at 2026-12-07T05:00Z (V006),
-- so it is extended three times.
INSERT INTO employee_availability (id, employee_id, starts_at, ends_at)
SELECT overlay(e.id::text placing 'c4300000' from 1 for 8)::uuid, e.id,
       '2026-12-14T05:00:00Z'::timestamptz, '2026-12-21T05:00:00Z'::timestamptz
FROM employee e
WHERE e.department_id = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
  AND EXISTS (SELECT 1 FROM employee_availability v
              WHERE v.employee_id = e.id AND v.ends_at = '2026-12-14T05:00:00Z');

INSERT INTO employee_availability (id, employee_id, starts_at, ends_at)
SELECT overlay(e.id::text placing 'c4400000' from 1 for 8)::uuid, e.id,
       '2026-12-21T05:00:00Z'::timestamptz, '2026-12-28T05:00:00Z'::timestamptz
FROM employee e
WHERE e.department_id = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
  AND EXISTS (SELECT 1 FROM employee_availability v
              WHERE v.employee_id = e.id AND v.ends_at = '2026-12-21T05:00:00Z');

INSERT INTO employee_availability (id, employee_id, starts_at, ends_at)
SELECT overlay(e.id::text placing 'c4500000' from 1 for 8)::uuid, e.id,
       '2026-12-07T05:00:00Z'::timestamptz, '2026-12-14T05:00:00Z'::timestamptz
FROM employee e
WHERE e.department_id = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e'
  AND EXISTS (SELECT 1 FROM employee_availability v
              WHERE v.employee_id = e.id AND v.ends_at = '2026-12-07T05:00:00Z');

INSERT INTO employee_availability (id, employee_id, starts_at, ends_at)
SELECT overlay(e.id::text placing 'c4600000' from 1 for 8)::uuid, e.id,
       '2026-12-14T05:00:00Z'::timestamptz, '2026-12-21T05:00:00Z'::timestamptz
FROM employee e
WHERE e.department_id = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e'
  AND EXISTS (SELECT 1 FROM employee_availability v
              WHERE v.employee_id = e.id AND v.ends_at = '2026-12-14T05:00:00Z');

INSERT INTO employee_availability (id, employee_id, starts_at, ends_at)
SELECT overlay(e.id::text placing 'c4700000' from 1 for 8)::uuid, e.id,
       '2026-12-21T05:00:00Z'::timestamptz, '2026-12-28T05:00:00Z'::timestamptz
FROM employee e
WHERE e.department_id = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e'
  AND EXISTS (SELECT 1 FROM employee_availability v
              WHERE v.employee_id = e.id AND v.ends_at = '2026-12-21T05:00:00Z');

-- ICU weeks repeat week 2026-12-07 (which has no Monday early shift, V006), one and two weeks later.
INSERT INTO shift (id, department_id, starts_at, ends_at, shift_type, required_role_code, required_qualification_code, required_headcount, version)
SELECT overlay(id::text placing '5e300000' from 1 for 8)::uuid, department_id,
       starts_at + interval '168 hours', ends_at + interval '168 hours',
       shift_type, required_role_code, required_qualification_code, required_headcount, 1
FROM shift
WHERE department_id = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d' AND id::text LIKE '5e100000-%';

INSERT INTO shift (id, department_id, starts_at, ends_at, shift_type, required_role_code, required_qualification_code, required_headcount, version)
SELECT overlay(id::text placing '5e400000' from 1 for 8)::uuid, department_id,
       starts_at + interval '168 hours', ends_at + interval '168 hours',
       shift_type, required_role_code, required_qualification_code, required_headcount, 1
FROM shift
WHERE department_id = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d' AND id::text LIKE '5e300000-%';

-- Cardiology weeks repeat week 2026-11-30, two and three weeks later.
INSERT INTO shift (id, department_id, starts_at, ends_at, shift_type, required_role_code, required_qualification_code, required_headcount, version)
SELECT overlay(id::text placing '5e500000' from 1 for 8)::uuid, department_id,
       starts_at + interval '336 hours', ends_at + interval '336 hours',
       shift_type, required_role_code, required_qualification_code, required_headcount, 1
FROM shift
WHERE department_id = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e' AND id::text LIKE '5e200000-%';

INSERT INTO shift (id, department_id, starts_at, ends_at, shift_type, required_role_code, required_qualification_code, required_headcount, version)
SELECT overlay(id::text placing '5e600000' from 1 for 8)::uuid, department_id,
       starts_at + interval '504 hours', ends_at + interval '504 hours',
       shift_type, required_role_code, required_qualification_code, required_headcount, 1
FROM shift
WHERE department_id = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e' AND id::text LIKE '5e200000-%';

-- The same people take the repeated shifts where they are still available, qualified and not absent.
-- ICU week 2026-12-14 leaves one slot open on every shift that needs two or more people, so there are gaps to fill;
-- ICU week 2026-12-21 repeats the staffing of week 2026-12-07 in full, so there are assignments to remove.
INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, source, confirmed_at)
SELECT overlay(a.id::text placing '300000' from 3 for 6)::uuid, s.id, s.department_id, s.starts_at, s.ends_at,
       a.employee_id, 'SEED', '2026-12-13T12:00:00Z'::timestamptz
FROM (SELECT x.*, row_number() OVER (PARTITION BY x.shift_id ORDER BY x.id DESC) AS position
      FROM assignment x WHERE x.shift_id::text LIKE '5e100000-%') a
JOIN shift s ON s.id = overlay(a.shift_id::text placing '5e300000' from 1 for 8)::uuid
WHERE NOT (a.position = 1 AND s.required_headcount >= 2)
  AND EXISTS (SELECT 1 FROM employee_availability v
              WHERE v.employee_id = a.employee_id AND v.starts_at <= s.starts_at AND v.ends_at >= s.ends_at)
  AND EXISTS (SELECT 1 FROM employee_qualification q
              WHERE q.employee_id = a.employee_id AND q.qualification_code = s.required_qualification_code
                AND q.valid_from <= s.starts_at AND (q.valid_until IS NULL OR q.valid_until >= s.ends_at))
  AND NOT EXISTS (SELECT 1 FROM employee_absence b
                  WHERE b.employee_id = a.employee_id AND b.starts_at < s.ends_at AND b.ends_at > s.starts_at);

INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, source, confirmed_at)
SELECT overlay(a.id::text placing '400000' from 3 for 6)::uuid, s.id, s.department_id, s.starts_at, s.ends_at,
       a.employee_id, 'SEED', '2026-12-13T12:00:00Z'::timestamptz
FROM assignment a
JOIN shift s ON s.id = overlay(a.shift_id::text placing '5e400000' from 1 for 8)::uuid
WHERE a.shift_id::text LIKE '5e100000-%'
  AND EXISTS (SELECT 1 FROM employee_availability v
              WHERE v.employee_id = a.employee_id AND v.starts_at <= s.starts_at AND v.ends_at >= s.ends_at)
  AND EXISTS (SELECT 1 FROM employee_qualification q
              WHERE q.employee_id = a.employee_id AND q.qualification_code = s.required_qualification_code
                AND q.valid_from <= s.starts_at AND (q.valid_until IS NULL OR q.valid_until >= s.ends_at))
  AND NOT EXISTS (SELECT 1 FROM employee_absence b
                  WHERE b.employee_id = a.employee_id AND b.starts_at < s.ends_at AND b.ends_at > s.starts_at);

-- Cardiology: the first employee works five of the six early shifts of week 2026-11-30, 40 h, so the repeated weeks
-- stay inside the weekly limit.
INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, source, confirmed_at)
SELECT overlay(a.id::text placing 'e8500000' from 1 for 8)::uuid, s.id, s.department_id, s.starts_at, s.ends_at,
       a.employee_id, 'SEED', '2026-12-13T12:00:00Z'::timestamptz
FROM assignment a
JOIN shift s ON s.id = overlay(a.shift_id::text placing '5e500000' from 1 for 8)::uuid
WHERE a.shift_id::text LIKE '5e200000-%'
  AND NOT (a.shift_id = '5e200000-0000-4000-8000-000000000008' AND a.employee_id = 'b2000000-0000-4000-8000-000000000001');

INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, source, confirmed_at)
SELECT overlay(a.id::text placing 'e8600000' from 1 for 8)::uuid, s.id, s.department_id, s.starts_at, s.ends_at,
       a.employee_id, 'SEED', '2026-12-13T12:00:00Z'::timestamptz
FROM assignment a
JOIN shift s ON s.id = overlay(a.shift_id::text placing '5e600000' from 1 for 8)::uuid
WHERE a.shift_id::text LIKE '5e200000-%'
  AND NOT (a.shift_id = '5e200000-0000-4000-8000-000000000008' AND a.employee_id = 'b2000000-0000-4000-8000-000000000001');
