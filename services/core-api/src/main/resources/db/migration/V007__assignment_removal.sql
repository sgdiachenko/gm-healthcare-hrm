-- V007: removal of a confirmed assignment (CR-006, ADR-0012 with its addendum, SPEC-06).
-- Forward migration: V001 to V006 are applied and stay unchanged. The new guards are created before the old ones are
-- dropped, all in this one transaction, so no committed state exists without a uniqueness or overlap guard.

-- 1. Three nullable columns on assignment (ADR-0012 section 1). An active assignment is a row with removed_at IS NULL.
ALTER TABLE assignment
  ADD COLUMN removed_at timestamptz,
  ADD COLUMN removed_by_user_id uuid REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD COLUMN removal_reason text,
  ADD CONSTRAINT assignment_removal_check CHECK (
    (removed_at IS NULL AND removed_by_user_id IS NULL AND removal_reason IS NULL)
    OR (removed_at IS NOT NULL AND removed_by_user_id IS NOT NULL
        AND (removal_reason IS NULL OR removal_reason IN ('UNAVAILABLE', 'MISTAKEN_ASSIGNMENT', 'OTHER')))
  );
CREATE INDEX assignment_removed_by_idx ON assignment(removed_by_user_id);
-- V001's UNIQUE (shift_id, employee_id) was the only index that led with shift_id (the shift foreign keys). The partial
-- unique index below covers active rows only, so removed rows need this plain index (foreign-key index rule, NFR-7).
CREATE INDEX assignment_shift_idx ON assignment(shift_id);

-- 2. Partial uniqueness and overlap guard over active rows (ADR-0012 section 2): new first, old after.
CREATE UNIQUE INDEX assignment_active_shift_employee_uq ON assignment(shift_id, employee_id) WHERE removed_at IS NULL;
ALTER TABLE assignment ADD CONSTRAINT assignment_active_employee_interval_excl
  EXCLUDE USING gist (employee_id WITH =, tstzrange(shift_starts_at, shift_ends_at, '[)') WITH &&)
  WHERE (removed_at IS NULL);

DO $$
DECLARE
  old_name text;
BEGIN
  -- The names of the unnamed V001 constraints are looked up, never assumed.
  FOR old_name IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'assignment'::regclass
      AND ((contype = 'u' AND pg_get_constraintdef(oid) = 'UNIQUE (shift_id, employee_id)')
        OR (contype = 'x' AND conname <> 'assignment_active_employee_interval_excl'))
  LOOP
    EXECUTE format('ALTER TABLE assignment DROP CONSTRAINT %I', old_name);
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'assignment'::regclass AND contype = 'x') THEN
    RAISE EXCEPTION 'assignment has no overlap guard after V007';
  END IF;
END
$$;

-- 3. Runtime grant and triggers (ADR-0012 section 3).
GRANT UPDATE (removed_at, removed_by_user_id, removal_reason) ON assignment TO hrm_runtime;

CREATE FUNCTION assignment_guard_update() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.removed_at IS NOT NULL THEN
    RAISE EXCEPTION 'A removed assignment cannot change' USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  IF NEW.removed_at IS NULL OR NEW.removed_by_user_id IS NULL THEN
    RAISE EXCEPTION 'An assignment can only change by a removal that sets the removal columns together'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  IF ROW(NEW.id, NEW.shift_id, NEW.department_id, NEW.shift_starts_at, NEW.shift_ends_at, NEW.employee_id, NEW.source,
         NEW.confirmed_at, NEW.confirmed_by_user_id, NEW.expected_shift_version)
     IS DISTINCT FROM
     ROW(OLD.id, OLD.shift_id, OLD.department_id, OLD.shift_starts_at, OLD.shift_ends_at, OLD.employee_id, OLD.source,
         OLD.confirmed_at, OLD.confirmed_by_user_id, OLD.expected_shift_version) THEN
    RAISE EXCEPTION 'A removal changes only the removal columns' USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER assignment_guard_update BEFORE UPDATE ON assignment
  FOR EACH ROW EXECUTE FUNCTION assignment_guard_update();

CREATE FUNCTION assignment_refuse_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'An assignment is never deleted' USING ERRCODE = 'integrity_constraint_violation';
END
$$;
CREATE TRIGGER assignment_refuse_delete BEFORE DELETE ON assignment
  FOR EACH ROW EXECUTE FUNCTION assignment_refuse_delete();

-- 4. audit_record (ADR-0012 section 4).
ALTER TABLE audit_record ADD COLUMN reason_category text;

DO $$
DECLARE
  old_name text;
BEGIN
  FOR old_name IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'audit_record'::regclass
      AND ((contype = 'c' AND pg_get_constraintdef(oid) LIKE '%ASSIGNMENT_CONFIRMED%')
        OR (contype = 'u' AND pg_get_constraintdef(oid) = 'UNIQUE (assignment_id)'))
  LOOP
    EXECUTE format('ALTER TABLE audit_record DROP CONSTRAINT %I', old_name);
  END LOOP;
END
$$;

ALTER TABLE audit_record
  ADD CONSTRAINT audit_record_action_check
    CHECK (action IN ('ASSIGNMENT_CONFIRMED', 'PROPOSAL_ASSIGNMENT_APPLIED', 'ASSIGNMENT_REMOVED')),
  ADD CONSTRAINT audit_record_action_optimization_check CHECK (
    (action = 'ASSIGNMENT_CONFIRMED' AND optimization_id IS NULL)
    OR (action = 'PROPOSAL_ASSIGNMENT_APPLIED' AND optimization_id IS NOT NULL)
    OR (action = 'ASSIGNMENT_REMOVED' AND optimization_id IS NULL)
  ),
  ADD CONSTRAINT audit_record_reason_category_check CHECK (
    reason_category IS NULL
    OR (action = 'ASSIGNMENT_REMOVED' AND reason_category IN ('UNAVAILABLE', 'MISTAKEN_ASSIGNMENT', 'OTHER'))
  ),
  ADD CONSTRAINT audit_record_assignment_action_key UNIQUE (assignment_id, action);

-- The old UNIQUE (assignment_id) also forbade a creation row of each kind on one assignment; keep that.
CREATE UNIQUE INDEX audit_record_assignment_creation_key ON audit_record (assignment_id)
  WHERE action IN ('ASSIGNMENT_CONFIRMED', 'PROPOSAL_ASSIGNMENT_APPLIED');

-- 5. One mechanism for active-only reads (ADR-0012 section 6, addendum): every count and rule input reads this view.
CREATE VIEW active_assignment WITH (security_invoker = true) AS
  SELECT * FROM assignment WHERE removed_at IS NULL;
GRANT SELECT ON active_assignment TO hrm_runtime;
