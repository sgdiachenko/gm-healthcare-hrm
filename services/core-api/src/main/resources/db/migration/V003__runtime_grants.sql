REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;

GRANT USAGE ON SCHEMA public TO hrm_runtime;

GRANT SELECT ON department, job_role, qualification, employee_qualification,
  employee_availability, employee_absence, app_user, user_department_scope
  TO hrm_runtime;

GRANT SELECT ON employee TO hrm_runtime;
GRANT UPDATE (lock_anchor) ON employee TO hrm_runtime;

GRANT SELECT ON shift TO hrm_runtime;
GRANT UPDATE (version) ON shift TO hrm_runtime;

GRANT SELECT, INSERT ON assignment, optimization_apply_receipt,
  apply_receipt_assignment TO hrm_runtime;

GRANT SELECT (id), INSERT ON audit_record TO hrm_runtime;

GRANT SELECT, INSERT ON optimization_job TO hrm_runtime;
GRANT UPDATE (status, started_at, finished_at, failure_code)
  ON optimization_job TO hrm_runtime;

GRANT SELECT, INSERT ON optimization_proposal TO hrm_runtime;
GRANT UPDATE (body_purged_at) ON optimization_proposal TO hrm_runtime;

GRANT SELECT, INSERT, DELETE ON proposal_target_shift, proposal_employee_context,
  proposal_change, proposal_remaining_gap, proposal_workload_change
  TO hrm_runtime;
