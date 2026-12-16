import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { berlinWeekStart } from '../time/berlin';
import { GMHealthcareHRMAPIService } from './generated/client/hrm-api';
import type { AssignmentCommand, AssignmentReceipt, AssignmentRemovalCommand, AssignmentRemovalReceipt, CandidateResponse, DepartmentSummary, EmployeeSummary, ReasonCode, ShiftSummary, WorkloadResponse } from './generated/client/model';
import {
  ConfirmAssignment201Response, ConfirmAssignment409Response, RemoveAssignment200Response, RemoveAssignment201Response, GetAssignment200Response, GetDepartmentWorkload200Response, GetShiftCandidates200Response, ListDepartmentEmployees200Response,
  ListDepartmentShifts200Response, ListDepartments200Response,
} from './generated/zod/hrm-api.zod';
import { ReadFailure, toReadFailure, traceIdOf } from './read-failure';

export type {
  AssignedEmployee, AssignmentCommand, AssignmentReceipt, AssignmentRemovalCommand, AssignmentRemovalReceipt, Candidate, CandidateResponse, DepartmentSummary, EmployeeSummary, EmployeeWorkload, ReasonCode, ShiftSummary, WeeklyWorkload, WorkloadResponse,
} from './generated/client/model';

/** The write is given up after this long; its outcome is then unknown (SPEC-05-NFR-2). */
export const CONFIRM_TIMEOUT_MS = 15_000;
/** The reconciliation read and each update of the figures after a conflict (SPEC-05-NFR-2). */
export const READ_TIMEOUT_MS = 10_000;

/**
 * What came back for a confirmation or its reconciliation read. `status` 0 means no response (network failure or time
 * out). A receipt is present only for a 2xx body that passes its schema. No problem detail is kept.
 */
export interface AssignmentAnswer {
  readonly status: number;
  readonly receipt?: AssignmentReceipt;
  readonly code?: string;
  readonly reasonCodes?: readonly ReasonCode[];
  readonly traceId?: string;
}

/** What came back for a removal (SPEC-06-AC-83): as `AssignmentAnswer`, with the removal receipt. */
export interface RemovalAnswer extends Omit<AssignmentAnswer, 'receipt'> {
  readonly receipt?: AssignmentRemovalReceipt;
  /** A 400 whose detail names the field `reasonCategory` (SPEC-06-AC-124); the detail itself is not kept. */
  readonly namesReasonCategory?: boolean;
}

interface Schema { safeParse(value: unknown): { success: boolean; data?: unknown } }
/** The schema of a success body, chosen by its status: a replay (200) and a first write (201) have their own entries in the contract. */
type SchemaFor = Schema | ((status: number) => Schema);

/** What `answer` returns for a write or its reconciliation read, whatever its receipt. */
interface Answer<R> extends Omit<AssignmentAnswer, 'receipt'> {
  readonly receipt?: R;
  readonly namesReasonCategory?: boolean;
}

/** The coverage reads. Every body is validated and checked against what was asked for (SPEC-04-AC-107). */
@Injectable({ providedIn: 'root' })
export class CoverageApi {
  private readonly client = inject(GMHealthcareHRMAPIService);

  departments(): Promise<DepartmentSummary[]> {
    return this.read<DepartmentSummary[]>(this.client.listDepartments(), ListDepartments200Response);
  }

  /** The shifts that start in the week; a shift of another department rejects the whole response (AC-50, AC-107). */
  async shifts(departmentId: string, weekStart: string, signal?: AbortSignal): Promise<ShiftSummary[]> {
    const shifts = await this.read<ShiftSummary[]>(this.client.listDepartmentShifts(departmentId, { weekStart }), ListDepartmentShifts200Response, signal);
    require(shifts.every((shift) => shift.departmentId === departmentId));
    return shifts.filter((shift) => berlinWeekStart(shift.startsAt) === weekStart);
  }

  async workload(departmentId: string, weekStart: string, signal?: AbortSignal): Promise<WorkloadResponse> {
    const workload = await this.read<WorkloadResponse>(this.client.getDepartmentWorkload(departmentId, { weekStart }), GetDepartmentWorkload200Response, signal);
    require(workload.weekStart === weekStart);
    return workload;
  }

  async candidates(departmentId: string, shiftId: string, weekStart: string, signal?: AbortSignal): Promise<CandidateResponse> {
    const response = await this.read<CandidateResponse>(this.client.getShiftCandidates(shiftId), GetShiftCandidates200Response, signal);
    require(response.shiftId === shiftId && response.candidates.every((candidate) =>
      candidate.employee.departmentId === departmentId && candidate.workloadByWeek.every((week) => week.weekStart === weekStart)));
    return response;
  }

  async employees(departmentId: string, signal?: AbortSignal): Promise<EmployeeSummary[]> {
    const employees = await this.read<EmployeeSummary[]>(this.client.listDepartmentEmployees(departmentId), ListDepartmentEmployees200Response, signal);
    require(employees.every((employee) => employee.departmentId === departmentId));
    return employees;
  }

  confirmAssignment(shiftId: string, command: AssignmentCommand): Promise<AssignmentAnswer> {
    return this.answer<AssignmentReceipt>(this.client.confirmAssignment(shiftId, command, { observe: 'response' }), ConfirmAssignment201Response, CONFIRM_TIMEOUT_MS);
  }

  removeAssignment(shiftId: string, assignmentId: string, body: AssignmentRemovalCommand): Promise<RemovalAnswer> {
    return this.answer<AssignmentRemovalReceipt>(
      this.client.removeAssignment(shiftId, assignmentId, body, { observe: 'response' }),
      (status) => (status === 200 ? RemoveAssignment200Response : RemoveAssignment201Response), CONFIRM_TIMEOUT_MS);
  }

  assignment(shiftId: string, assignmentId: string): Promise<AssignmentAnswer> {
    return this.answer<AssignmentReceipt>(this.client.getAssignment(shiftId, assignmentId, { observe: 'response' }), GetAssignment200Response, READ_TIMEOUT_MS);
  }

  private async answer<R>(request: Observable<HttpResponse<unknown>>, schema: SchemaFor, timeoutMs: number): Promise<Answer<R>> {
    try {
      const response = await withTimeout(timeoutMs, undefined, (signal) => firstValueFrom(abortable(request, signal)));
      const parsed = (typeof schema === 'function' ? schema(response.status) : schema).safeParse(response.body);
      return { status: response.status, ...(parsed.success ? { receipt: parsed.data as R } : {}) };
    } catch (error) {
      if (!(error instanceof HttpErrorResponse)) return { status: 0 };
      // Angular reports a 2xx body that is not JSON as an error with that status.
      const problem = ConfirmAssignment409Response.safeParse(error.error);
      const body = (error.error ?? {}) as { code?: unknown };
      const traceId = traceIdOf(error.error);
      const detail = (error.error as { detail?: unknown } | null)?.detail;
      return {
        status: error.status,
        ...(typeof body.code === 'string' ? { code: body.code } : {}),
        ...(problem.success && problem.data.reasonCodes ? { reasonCodes: problem.data.reasonCodes as ReasonCode[] } : {}),
        ...(traceId ? { traceId } : {}),
        ...(error.status === 400 && typeof detail === 'string' && detail.includes('reasonCategory') ? { namesReasonCategory: true } : {}),
      };
    }
  }

  private async read<T>(request: Observable<unknown>, schema: Schema, signal?: AbortSignal): Promise<T> {
    let body: unknown;
    try {
      body = await firstValueFrom(abortable(request, signal));
    } catch (error) {
      throw toReadFailure(error);
    }
    const parsed = schema.safeParse(body);
    require(parsed.success);
    return parsed.data as T;
  }
}

/**
 * The request, cancelled at the network when the signal aborts: a read of a selection the user has already left is not
 * finished and not kept (SPEC-04-AC-379).
 */
function abortable<T>(request: Observable<T>, signal: AbortSignal | undefined): Observable<T> {
  if (!signal) return request;
  return new Observable<T>((subscriber) => {
    const abort = () => subscriber.error(new DOMException('The read was cancelled.', 'AbortError'));
    if (signal.aborted) { abort(); return undefined; }
    const subscription = request.subscribe(subscriber);
    signal.addEventListener('abort', abort, { once: true });
    return () => { signal.removeEventListener('abort', abort); subscription.unsubscribe(); };
  });
}

/** Runs a request with a signal that aborts after `timeoutMs`, or earlier with `outer`. */
export async function withTimeout<T>(timeoutMs: number, outer: AbortSignal | undefined, run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, timeoutMs);
  if (outer?.aborted) abort();
  else outer?.addEventListener('abort', abort, { once: true });
  try {
    return await run(controller.signal);
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', abort);
  }
}

function require(condition: boolean): asserts condition {
  if (!condition) throw new ReadFailure('invalid');
}
