DO $$
DECLARE
  column_ref record;
  invalid_count bigint;
BEGIN
  FOR column_ref IN
    SELECT table_schema, table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = 'public' AND data_type = 'uuid'
    ORDER BY table_name, ordinal_position
  LOOP
    EXECUTE format(
      'SELECT count(*) FROM %I.%I WHERE %I IS NOT NULL AND %I::text !~ %L',
      column_ref.table_schema, column_ref.table_name,
      column_ref.column_name, column_ref.column_name,
      '^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
    ) INTO invalid_count;
    IF invalid_count > 0 THEN
      RAISE EXCEPTION 'Invalid UUID values in %.%: %', column_ref.table_name, column_ref.column_name, invalid_count;
    END IF;
  END LOOP;
END $$;
