import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { berlinWeekStart } from '../time/berlin';
import { GMHealthcareHRMAPIService } from './generated/client/hrm-api';
import type { CandidateResponse, DepartmentSummary, EmployeeSummary, ShiftSummary, WorkloadResponse } from './generated/client/model';
import {
  GetDepartmentWorkload200Response, GetShiftCandidates200Response, ListDepartmentEmployees200Response,
  ListDepartmentShifts200Response, ListDepartments200Response,
} from './generated/zod/hrm-api.zod';
import { ReadFailure, toReadFailure } from './read-failure';

export type {
  AssignedEmployee, Candidate, CandidateResponse, DepartmentSummary, EmployeeSummary, EmployeeWorkload, ReasonCode, ShiftSummary, WeeklyWorkload, WorkloadResponse,
} from './generated/client/model';

interface Schema { safeParse(value: unknown): { success: boolean; data?: unknown } }

/** The coverage reads. Every body is validated and checked against what was asked for (SPEC-04-AC-107). */
@Injectable({ providedIn: 'root' })
export class CoverageApi {
  private readonly client = inject(GMHealthcareHRMAPIService);

  departments(): Promise<DepartmentSummary[]> {
    return this.read<DepartmentSummary[]>(this.client.listDepartments(), ListDepartments200Response);
  }

  /** The shifts that start in the week; a shift of another department rejects the whole response (AC-50, AC-107). */
  async shifts(departmentId: string, weekStart: string): Promise<ShiftSummary[]> {
    const shifts = await this.read<ShiftSummary[]>(this.client.listDepartmentShifts(departmentId, { weekStart }), ListDepartmentShifts200Response);
    require(shifts.every((shift) => shift.departmentId === departmentId));
    return shifts.filter((shift) => berlinWeekStart(shift.startsAt) === weekStart);
  }

  async workload(departmentId: string, weekStart: string): Promise<WorkloadResponse> {
    const workload = await this.read<WorkloadResponse>(this.client.getDepartmentWorkload(departmentId, { weekStart }), GetDepartmentWorkload200Response);
    require(workload.weekStart === weekStart);
    return workload;
  }

  async candidates(departmentId: string, shiftId: string, weekStart: string): Promise<CandidateResponse> {
    const response = await this.read<CandidateResponse>(this.client.getShiftCandidates(shiftId), GetShiftCandidates200Response);
    require(response.shiftId === shiftId && response.candidates.every((candidate) =>
      candidate.employee.departmentId === departmentId && candidate.workloadByWeek.every((week) => week.weekStart === weekStart)));
    return response;
  }

  async employees(departmentId: string): Promise<EmployeeSummary[]> {
    const employees = await this.read<EmployeeSummary[]>(this.client.listDepartmentEmployees(departmentId), ListDepartmentEmployees200Response);
    require(employees.every((employee) => employee.departmentId === departmentId));
    return employees;
  }

  private async read<T>(request: Observable<unknown>, schema: Schema): Promise<T> {
    let body: unknown;
    try {
      body = await firstValueFrom(request);
    } catch (error) {
      throw toReadFailure(error);
    }
    const parsed = schema.safeParse(body);
    require(parsed.success);
    return parsed.data as T;
  }
}

function require(condition: boolean): asserts condition {
  if (!condition) throw new ReadFailure('invalid');
}
