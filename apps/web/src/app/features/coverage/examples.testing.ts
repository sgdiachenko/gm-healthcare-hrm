/* Contract examples as unit-test fixtures. */
import candidatesNight from '../../../../../../contracts/examples/icu/CandidatesIcuNight.json';
import employees from '../../../../../../contracts/examples/icu/EmployeesIcu.json';
import shiftsWeek from '../../../../../../contracts/examples/icu/ShiftsIcuWeekBeforeConfirmation.json';
import workloadWeek from '../../../../../../contracts/examples/icu/WorkloadIcuWeekBeforeConfirmation.json';
import type { CandidateResponse, DepartmentSummary, EmployeeSummary, ShiftSummary, WorkloadResponse } from '../../shared/api/coverage-api';

export const ICU = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
export const CARDIOLOGY = '1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e';
export const NIGHT = '5e000000-0000-4000-8000-000000000001';
export const departments: DepartmentSummary[] = [{ id: CARDIOLOGY, name: 'Cardiology' }, { id: ICU, name: 'Intensive Care Unit' }];
export const icuShifts = shiftsWeek.value as ShiftSummary[];
export const icuWorkload = workloadWeek.value as WorkloadResponse;
export const icuEmployees = employees.value as EmployeeSummary[];
export const nightCandidates = candidatesNight.value as CandidateResponse;
