-- Test only (SPEC-01-AC-284): a seed migration that writes into a populated department-week.
INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, source, confirmed_at)
VALUES ('e7000000-0000-4000-8000-000000000001', '5e000000-0000-4000-8000-000000000002',
        '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-12-01T07:00:00Z', '2026-12-01T15:00:00Z',
        'a1000000-0000-4000-8000-000000000001', 'SEED', '2026-11-29T12:00:00Z');
