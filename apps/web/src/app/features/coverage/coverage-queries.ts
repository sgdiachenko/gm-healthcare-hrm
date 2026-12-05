import { queryOptions } from '@tanstack/angular-query';
import type { CoverageApi } from '../../shared/api/coverage-api';

/** Every key starts with the user, so no previous principal's data can be read back (SPEC-04-AC-112). */
export const coverageKeys = {
  departments: (userId: string) => ['coverage', userId, 'listDepartments'] as const,
  shifts: (userId: string, departmentId: string, weekStart: string) => ['coverage', userId, 'listDepartmentShifts', departmentId, weekStart] as const,
  workload: (userId: string, departmentId: string, weekStart: string) => ['coverage', userId, 'getDepartmentWorkload', departmentId, weekStart] as const,
  candidates: (userId: string, departmentId: string, shiftId: string, weekStart: string) => ['coverage', userId, 'getShiftCandidates', departmentId, shiftId, weekStart] as const,
  employees: (userId: string, departmentId: string) => ['coverage', userId, 'listDepartmentEmployees', departmentId] as const,
};

/** Retrying is the user's action (NFR-8): no automatic retry, also not by focus, reconnect or a second view of a failed read. */
const NO_AUTOMATIC_RETRY = {
  retry: false,
  retryOnMount: false,
  refetchOnWindowFocus: (query: { state: { status: string } }) => query.state.status !== 'error',
  refetchOnReconnect: (query: { state: { status: string } }) => query.state.status !== 'error',
} as const;

export const coverageQueries = {
  departments: (api: CoverageApi, userId: string) =>
    queryOptions({ ...NO_AUTOMATIC_RETRY, queryKey: coverageKeys.departments(userId), queryFn: () => api.departments() }),
  shifts: (api: CoverageApi, userId: string, departmentId: string, weekStart: string) =>
    queryOptions({ ...NO_AUTOMATIC_RETRY, queryKey: coverageKeys.shifts(userId, departmentId, weekStart), queryFn: () => api.shifts(departmentId, weekStart) }),
  workload: (api: CoverageApi, userId: string, departmentId: string, weekStart: string) =>
    queryOptions({ ...NO_AUTOMATIC_RETRY, queryKey: coverageKeys.workload(userId, departmentId, weekStart), queryFn: () => api.workload(departmentId, weekStart) }),
  candidates: (api: CoverageApi, userId: string, departmentId: string, shiftId: string, weekStart: string) =>
    queryOptions({ ...NO_AUTOMATIC_RETRY, queryKey: coverageKeys.candidates(userId, departmentId, shiftId, weekStart), queryFn: () => api.candidates(departmentId, shiftId, weekStart) }),
  employees: (api: CoverageApi, userId: string, departmentId: string) =>
    queryOptions({ ...NO_AUTOMATIC_RETRY, queryKey: coverageKeys.employees(userId, departmentId), queryFn: () => api.employees(departmentId) }),
};
