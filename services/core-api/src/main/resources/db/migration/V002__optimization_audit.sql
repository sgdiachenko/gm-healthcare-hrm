CREATE TABLE optimization_job (
  id uuid PRIMARY KEY,
  owner_user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  department_id uuid NOT NULL REFERENCES department(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  week_start date NOT NULL CHECK (extract(isodow FROM week_start) = 1),
  status text NOT NULL CHECK (status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED')),
  failure_code text CHECK (failure_code IN ('SERVICE_RESTARTED', 'QUEUE_TIMEOUT', 'EXECUTION_TIMEOUT', 'SOLVER_ERROR')),
  created_at timestamptz NOT NULL,
  started_at timestamptz,
  finished_at timestamptz,
  CHECK (
    (status = 'QUEUED' AND started_at IS NULL AND finished_at IS NULL AND failure_code IS NULL)
    OR (status = 'RUNNING' AND started_at IS NOT NULL AND finished_at IS NULL AND failure_code IS NULL)
    OR (status = 'COMPLETED' AND started_at IS NOT NULL AND finished_at IS NOT NULL AND failure_code IS NULL)
    OR (status = 'FAILED' AND finished_at IS NOT NULL AND failure_code IS NOT NULL)
  ),
  CHECK (started_at IS NULL OR started_at >= created_at),
  CHECK (finished_at IS NULL OR finished_at >= coalesce(started_at, created_at))
);
CREATE INDEX optimization_job_owner_idx ON optimization_job(owner_user_id);
CREATE INDEX optimization_job_department_week_idx ON optimization_job(department_id, week_start);

CREATE TABLE optimization_proposal (
  job_id uuid PRIMARY KEY REFERENCES optimization_job(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  proposal_version uuid NOT NULL,
  feasibility text NOT NULL CHECK (feasibility IN ('FEASIBLE', 'INFEASIBLE')),
  can_apply boolean NOT NULL,
  score_hard integer NOT NULL,
  score_soft integer NOT NULL,
  termination_reason text NOT NULL CHECK (termination_reason IN ('TIME_LIMIT', 'COMPLETED', 'NO_FEASIBLE_SOLUTION')),
  baseline_required_slots integer NOT NULL CHECK (baseline_required_slots >= 0),
  baseline_assigned_slots integer NOT NULL CHECK (baseline_assigned_slots >= 0),
  baseline_uncovered_slots integer NOT NULL CHECK (baseline_uncovered_slots >= 0),
  proposed_required_slots integer NOT NULL CHECK (proposed_required_slots >= 0),
  proposed_assigned_slots integer NOT NULL CHECK (proposed_assigned_slots >= 0),
  proposed_uncovered_slots integer NOT NULL CHECK (proposed_uncovered_slots >= 0),
  minimum_rest_minutes integer NOT NULL CHECK (minimum_rest_minutes > 0),
  weekly_planned_limit_minutes integer NOT NULL CHECK (weekly_planned_limit_minutes > 0),
  context_form_version smallint NOT NULL CHECK (context_form_version > 0),
  generated_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  body_purged_at timestamptz,
  UNIQUE (job_id, proposal_version),
  CHECK (baseline_assigned_slots + baseline_uncovered_slots = baseline_required_slots),
  CHECK (proposed_assigned_slots + proposed_uncovered_slots = proposed_required_slots),
  CHECK (proposed_required_slots = baseline_required_slots),
  CHECK (proposed_assigned_slots >= baseline_assigned_slots),
  CHECK (NOT can_apply OR (feasibility = 'FEASIBLE' AND score_hard = 0 AND proposed_assigned_slots > baseline_assigned_slots)),
  CHECK (expires_at > generated_at)
);

CREATE TABLE proposal_target_shift (
  job_id uuid NOT NULL REFERENCES optimization_proposal(job_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  shift_id uuid NOT NULL REFERENCES shift(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  shift_version bigint NOT NULL CHECK (shift_version >= 1),
  PRIMARY KEY (job_id, shift_id)
);
CREATE INDEX proposal_target_shift_shift_idx ON proposal_target_shift(shift_id);

CREATE TABLE proposal_employee_context (
  job_id uuid NOT NULL REFERENCES optimization_proposal(job_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  employee_id uuid NOT NULL REFERENCES employee(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  window_starts_at timestamptz NOT NULL,
  window_ends_at timestamptz NOT NULL,
  context_fingerprint bytea NOT NULL,
  PRIMARY KEY (job_id, employee_id),
  CHECK (window_ends_at > window_starts_at),
  CHECK (octet_length(context_fingerprint) = 32)
);
CREATE INDEX proposal_employee_context_employee_idx ON proposal_employee_context(employee_id);

CREATE TABLE proposal_change (
  assignment_id uuid PRIMARY KEY,
  job_id uuid NOT NULL,
  shift_id uuid NOT NULL,
  employee_id uuid NOT NULL,
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  UNIQUE (job_id, shift_id, employee_id),
  UNIQUE (job_id, ordinal),
  FOREIGN KEY (job_id, shift_id) REFERENCES proposal_target_shift(job_id, shift_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (job_id, employee_id) REFERENCES proposal_employee_context(job_id, employee_id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX proposal_change_employee_idx ON proposal_change(job_id, employee_id);

CREATE TABLE proposal_remaining_gap (
  job_id uuid NOT NULL,
  shift_id uuid NOT NULL,
  missing_headcount integer NOT NULL CHECK (missing_headcount > 0),
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  PRIMARY KEY (job_id, shift_id),
  UNIQUE (job_id, ordinal),
  FOREIGN KEY (job_id, shift_id) REFERENCES proposal_target_shift(job_id, shift_id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE proposal_workload_change (
  job_id uuid NOT NULL,
  employee_id uuid NOT NULL,
  week_start date NOT NULL CHECK (extract(isodow FROM week_start) = 1),
  before_planned_minutes integer NOT NULL CHECK (before_planned_minutes >= 0),
  after_planned_minutes integer NOT NULL CHECK (after_planned_minutes >= before_planned_minutes),
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  PRIMARY KEY (job_id, employee_id, week_start),
  UNIQUE (job_id, ordinal),
  FOREIGN KEY (job_id, employee_id) REFERENCES proposal_employee_context(job_id, employee_id) ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE optimization_apply_receipt (
  job_id uuid PRIMARY KEY,
  proposal_version uuid NOT NULL,
  applied_by_user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  applied_at timestamptz NOT NULL,
  applied_count integer NOT NULL CHECK (applied_count > 0),
  FOREIGN KEY (job_id, proposal_version) REFERENCES optimization_proposal(job_id, proposal_version) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX optimization_apply_receipt_actor_idx ON optimization_apply_receipt(applied_by_user_id);

CREATE TABLE apply_receipt_assignment (
  assignment_id uuid PRIMARY KEY REFERENCES assignment(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  job_id uuid NOT NULL REFERENCES optimization_apply_receipt(job_id) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX apply_receipt_assignment_job_idx ON apply_receipt_assignment(job_id);

CREATE TABLE audit_record (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  occurred_at timestamptz NOT NULL,
  actor_user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  action text NOT NULL CHECK (action IN ('ASSIGNMENT_CONFIRMED', 'PROPOSAL_ASSIGNMENT_APPLIED')),
  outcome text NOT NULL CHECK (outcome = 'SUCCEEDED'),
  assignment_id uuid NOT NULL UNIQUE REFERENCES assignment(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  optimization_id uuid REFERENCES optimization_job(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  trace_id text NOT NULL CHECK (trace_id ~ '^[0-9a-f]{32}$'),
  CHECK (
    (action = 'ASSIGNMENT_CONFIRMED' AND optimization_id IS NULL)
    OR (action = 'PROPOSAL_ASSIGNMENT_APPLIED' AND optimization_id IS NOT NULL)
  )
);
CREATE INDEX audit_record_actor_idx ON audit_record(actor_user_id);
CREATE INDEX audit_record_optimization_idx ON audit_record(optimization_id);
