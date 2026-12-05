-- Test only (SPEC-01-AC-499): the V005 exception holds for no later migration, ICU week 2026-11-30 included.
INSERT INTO assignment (id, shift_id, department_id, shift_starts_at, shift_ends_at, employee_id, source, confirmed_at)
VALUES ('e7000000-0000-4000-8000-000000000002', '5e000000-0000-4000-8000-000000000005',
        '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d', '2026-12-04T05:00:00Z', '2026-12-04T13:00:00Z',
        'a1000000-0000-4000-8000-000000000003', 'SEED', '2026-11-29T12:00:00Z');
