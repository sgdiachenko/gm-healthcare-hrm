/* The contract as approved in plan D1 (docs/plans/2026-11-29-contract-openapi.md). A change here is a contract change:
 * classify it with the api-contract-governance skill. */

export const OPERATIONS: Record<string, [string, string]> = {
  getCsrfToken: ['GET', '/auth/csrf'],
  login: ['POST', '/auth/login'],
  getSession: ['GET', '/auth/session'],
  logout: ['POST', '/auth/logout'],
  listDepartments: ['GET', '/departments'],
  listDepartmentEmployees: ['GET', '/departments/{departmentId}/employees'],
  listDepartmentShifts: ['GET', '/departments/{departmentId}/shifts'],
  getShiftCandidates: ['GET', '/shifts/{shiftId}/candidates'],
  confirmAssignment: ['POST', '/shifts/{shiftId}/assignments'],
  getAssignment: ['GET', '/shifts/{shiftId}/assignments/{assignmentId}'],
  removeAssignment: ['POST', '/shifts/{shiftId}/assignments/{assignmentId}/removal'],
  getDepartmentWorkload: ['GET', '/departments/{departmentId}/workload'],
  startScheduleOptimization: ['POST', '/departments/{departmentId}/schedule-optimizations'],
  getScheduleOptimization: ['GET', '/schedule-optimizations/{optimizationId}'],
  getScheduleOptimizationResult: ['GET', '/schedule-optimizations/{optimizationId}/result'],
  applyScheduleOptimization: ['POST', '/schedule-optimizations/{optimizationId}/apply'],
};

const E500 = { 500: ['INTERNAL_ERROR'] };
const E503 = { 503: ['SERVICE_TEMPORARILY_UNAVAILABLE'] };
const READ = { 400: ['VALIDATION_FAILED'], 401: ['AUTHENTICATION_REQUIRED'], 404: ['RESOURCE_NOT_FOUND'], ...E500, ...E503 };
const WRITE = { 400: ['VALIDATION_FAILED'], 401: ['AUTHENTICATION_REQUIRED'], 403: ['ACCESS_DENIED', 'CSRF_INVALID'], 404: ['RESOURCE_NOT_FOUND'], ...E500 };

export const MATRIX: Record<string, Record<string, string[]>> = {
  getCsrfToken: { 204: [], ...E500, ...E503 },
  login: { 204: [], 401: ['AUTHENTICATION_FAILED'], 403: ['CSRF_INVALID'], ...E500, ...E503 },
  getSession: { 200: [], 401: ['AUTHENTICATION_REQUIRED'], ...E500, ...E503 },
  logout: { 204: [], 403: ['CSRF_INVALID'], ...E500, ...E503 },
  listDepartments: { 200: [], 401: ['AUTHENTICATION_REQUIRED'], ...E500, ...E503 },
  listDepartmentEmployees: { 200: [], ...READ },
  listDepartmentShifts: { 200: [], ...READ },
  getShiftCandidates: { 200: [], ...READ },
  confirmAssignment: { 200: [], 201: [], ...WRITE, 409: ['ASSIGNMENT_ID_REUSED', 'CANDIDATE_INELIGIBLE', 'SHIFT_FULL', 'SHIFT_VERSION_CONFLICT'], ...E503 },
  getAssignment: { 200: [], ...READ },
  removeAssignment: { 200: [], 201: [], ...WRITE, 409: ['SHIFT_STARTED', 'SHIFT_VERSION_CONFLICT'], ...E503 },
  getDepartmentWorkload: { 200: [], ...READ },
  startScheduleOptimization: { 200: [], 202: [], ...WRITE, 409: ['OPTIMIZATION_ID_REUSED'], 503: ['OPTIMIZATION_CAPACITY_EXHAUSTED', 'SERVICE_TEMPORARILY_UNAVAILABLE'] },
  getScheduleOptimization: { 200: [], ...READ },
  getScheduleOptimizationResult: { 200: [], ...READ, 409: ['OPTIMIZATION_FAILED', 'OPTIMIZATION_NOT_READY', 'PROPOSAL_NOT_APPLICABLE'] },
  applyScheduleOptimization: { 200: [], ...WRITE, 409: ['OPTIMIZATION_FAILED', 'OPTIMIZATION_NOT_READY', 'PROPOSAL_NOT_APPLICABLE', 'PROPOSAL_STALE', 'PROPOSAL_VERSION_CONFLICT'], ...E503 },
};

export const PROBLEM_CODES = [
  'VALIDATION_FAILED', 'AUTHENTICATION_REQUIRED', 'AUTHENTICATION_FAILED', 'CSRF_INVALID', 'ACCESS_DENIED', 'RESOURCE_NOT_FOUND',
  'SHIFT_VERSION_CONFLICT', 'SHIFT_FULL', 'CANDIDATE_INELIGIBLE', 'ASSIGNMENT_ID_REUSED', 'SHIFT_STARTED', 'OPTIMIZATION_ID_REUSED',
  'OPTIMIZATION_NOT_READY', 'OPTIMIZATION_FAILED', 'PROPOSAL_VERSION_CONFLICT', 'PROPOSAL_STALE', 'PROPOSAL_NOT_APPLICABLE',
  'INTERNAL_ERROR', 'SERVICE_TEMPORARILY_UNAVAILABLE', 'OPTIMIZATION_CAPACITY_EXHAUSTED',
];

export const ENUMS: Record<string, string[]> = {
  ProblemCode: PROBLEM_CODES,
  ShiftType: ['EARLY', 'LATE', 'NIGHT'],
  UserRole: ['STAFFING_MANAGER', 'DEPARTMENT_MANAGER'],
  FailureCode: ['SERVICE_RESTARTED', 'QUEUE_TIMEOUT', 'EXECUTION_TIMEOUT', 'SOLVER_ERROR'],
  OptimizationJobStatus: ['QUEUED', 'RUNNING', 'COMPLETED', 'FAILED'],
  ReasonCode: ['INACTIVE', 'ROLE_MISMATCH', 'QUALIFICATION_MISSING', 'QUALIFICATION_EXPIRED', 'AVAILABILITY_MISSING_OR_PARTIAL', 'ABSENCE', 'OVERLAP', 'REST_VIOLATION', 'WORKLOAD_LIMIT'],
  'OptimizationResult.properties.feasibility': ['FEASIBLE', 'INFEASIBLE'],
  'OptimizationResult.properties.terminationReason': ['TIME_LIMIT', 'COMPLETED', 'NO_FEASIBLE_SOLUTION'],
};
