CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE department (
  id uuid PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL
);

CREATE TABLE job_role (
  code text PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE qualification (
  code text PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE employee (
  id uuid PRIMARY KEY,
  department_id uuid NOT NULL REFERENCES department(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  display_name text NOT NULL,
  job_role_code text NOT NULL REFERENCES job_role(code) ON DELETE RESTRICT ON UPDATE RESTRICT,
  active boolean NOT NULL,
  lock_anchor smallint NOT NULL DEFAULT 0 CHECK (lock_anchor = 0),
  UNIQUE (id, department_id)
);
CREATE INDEX employee_department_idx ON employee(department_id);
CREATE INDEX employee_role_idx ON employee(job_role_code);

CREATE TABLE employee_qualification (
  id uuid PRIMARY KEY,
  employee_id uuid NOT NULL REFERENCES employee(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  qualification_code text NOT NULL REFERENCES qualification(code) ON DELETE RESTRICT ON UPDATE RESTRICT,
  valid_from timestamptz NOT NULL,
  valid_until timestamptz,
  UNIQUE (employee_id, qualification_code, valid_from),
  CHECK (valid_until IS NULL OR valid_until > valid_from),
  CHECK (date_trunc('minute', valid_from AT TIME ZONE 'UTC') = valid_from AT TIME ZONE 'UTC'),
  CHECK (valid_until IS NULL OR date_trunc('minute', valid_until AT TIME ZONE 'UTC') = valid_until AT TIME ZONE 'UTC')
);
CREATE INDEX employee_qualification_code_idx ON employee_qualification(qualification_code);

CREATE TABLE employee_availability (
  id uuid PRIMARY KEY,
  employee_id uuid NOT NULL REFERENCES employee(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  CHECK (ends_at > starts_at),
  CHECK (date_trunc('minute', starts_at AT TIME ZONE 'UTC') = starts_at AT TIME ZONE 'UTC'),
  CHECK (date_trunc('minute', ends_at AT TIME ZONE 'UTC') = ends_at AT TIME ZONE 'UTC')
);
CREATE INDEX employee_availability_interval_idx ON employee_availability(employee_id, starts_at);

CREATE TABLE employee_absence (
  id uuid PRIMARY KEY,
  employee_id uuid NOT NULL REFERENCES employee(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  CHECK (ends_at > starts_at),
  CHECK (date_trunc('minute', starts_at AT TIME ZONE 'UTC') = starts_at AT TIME ZONE 'UTC'),
  CHECK (date_trunc('minute', ends_at AT TIME ZONE 'UTC') = ends_at AT TIME ZONE 'UTC')
);
CREATE INDEX employee_absence_interval_idx ON employee_absence(employee_id, starts_at);

CREATE TABLE app_user (
  id uuid PRIMARY KEY,
  username text NOT NULL UNIQUE,
  display_name text NOT NULL,
  password_hash text NOT NULL CHECK (password_hash LIKE '{bcrypt}%'),
  role text NOT NULL CHECK (role IN ('STAFFING_MANAGER', 'DEPARTMENT_MANAGER')),
  enabled boolean NOT NULL
);

CREATE TABLE user_department_scope (
  user_id uuid NOT NULL REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  department_id uuid NOT NULL REFERENCES department(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  PRIMARY KEY (user_id, department_id)
);
CREATE INDEX user_department_scope_department_idx ON user_department_scope(department_id);

CREATE TABLE shift (
  id uuid PRIMARY KEY,
  department_id uuid NOT NULL REFERENCES department(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  shift_type text NOT NULL CHECK (shift_type IN ('EARLY', 'LATE', 'NIGHT')),
  required_role_code text NOT NULL REFERENCES job_role(code) ON DELETE RESTRICT ON UPDATE RESTRICT,
  required_qualification_code text NOT NULL REFERENCES qualification(code) ON DELETE RESTRICT ON UPDATE RESTRICT,
  required_headcount integer NOT NULL CHECK (required_headcount > 0),
  version bigint NOT NULL DEFAULT 1 CHECK (version >= 1),
  UNIQUE (id, department_id),
  UNIQUE (id, starts_at, ends_at),
  CHECK (ends_at > starts_at),
  CHECK (date_trunc('minute', starts_at AT TIME ZONE 'UTC') = starts_at AT TIME ZONE 'UTC'),
  CHECK (date_trunc('minute', ends_at AT TIME ZONE 'UTC') = ends_at AT TIME ZONE 'UTC')
);
CREATE INDEX shift_department_week_idx ON shift(department_id, starts_at);
CREATE INDEX shift_required_role_idx ON shift(required_role_code);
CREATE INDEX shift_required_qualification_idx ON shift(required_qualification_code);

CREATE TABLE assignment (
  id uuid PRIMARY KEY,
  shift_id uuid NOT NULL,
  department_id uuid NOT NULL,
  shift_starts_at timestamptz NOT NULL,
  shift_ends_at timestamptz NOT NULL,
  employee_id uuid NOT NULL,
  source text NOT NULL CHECK (source IN ('MANUAL', 'OPTIMIZATION', 'SEED')),
  confirmed_at timestamptz NOT NULL,
  confirmed_by_user_id uuid REFERENCES app_user(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  expected_shift_version bigint,
  UNIQUE (shift_id, employee_id),
  FOREIGN KEY (shift_id, department_id) REFERENCES shift(id, department_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (shift_id, shift_starts_at, shift_ends_at) REFERENCES shift(id, starts_at, ends_at) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (employee_id, department_id) REFERENCES employee(id, department_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CHECK (shift_ends_at > shift_starts_at),
  CHECK (
    (source = 'MANUAL' AND confirmed_by_user_id IS NOT NULL AND expected_shift_version IS NOT NULL AND expected_shift_version >= 1)
    OR (source = 'OPTIMIZATION' AND confirmed_by_user_id IS NOT NULL AND expected_shift_version IS NULL)
    OR (source = 'SEED' AND confirmed_by_user_id IS NULL AND expected_shift_version IS NULL)
  ),
  EXCLUDE USING gist (employee_id WITH =, tstzrange(shift_starts_at, shift_ends_at, '[)') WITH &&)
);
CREATE INDEX assignment_employee_interval_idx ON assignment(employee_id, shift_starts_at);
CREATE INDEX assignment_actor_idx ON assignment(confirmed_by_user_id);
