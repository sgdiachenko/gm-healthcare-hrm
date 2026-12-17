import { Injectable, Signal, inject, signal } from '@angular/core';
import { QueryClient, hashKey, injectMutation } from '@tanstack/angular-query';
import { AssignmentCommand, CoverageApi, READ_TIMEOUT_MS, ShiftSummary, WorkloadResponse, withTimeout } from '../../../shared/api/coverage-api';
import { ReadFailure } from '../../../shared/api/read-failure';
import { coverageKeys, coverageQueries } from '../coverage-queries';
import type { Intent, Refreshed } from './confirm-model';
import { shiftsAfterAssignment, workloadAfterAssignment } from './committed-write';

/* Server traffic of a confirmation: the write, its reconciliation read, and what happens to the cached reads (ADR-0011). */
@Injectable()
export class ConfirmQueries {
  private readonly api = inject(CoverageApi);
  private readonly client = inject(QueryClient);

  /** Never retried or paused by the library: whether to send again is the user's decision, with the same identity. */
  private readonly write = injectMutation(() => ({
    mutationFn: ({ shiftId, command }: { shiftId: string; command: AssignmentCommand }) => this.api.confirmAssignment(shiftId, command),
    retry: false,
    networkMode: 'always' as const,
  }));

  confirm(shiftId: string, command: AssignmentCommand) {
    return this.write.mutateAsync({ shiftId, command });
  }

  assignment(shiftId: string, assignmentId: string) {
    return this.api.assignment(shiftId, assignmentId);
  }

  /** The week shifts, the candidates of the shift and the week workload of the confirmed selection (SPEC-05-AC-45). */
  private keys(userId: string, { departmentId, weekStart, shift }: Intent) {
    return {
      shifts: coverageKeys.shifts(userId, departmentId, weekStart),
      candidates: coverageKeys.candidates(userId, departmentId, shift.id, weekStart),
      workload: coverageKeys.workload(userId, departmentId, weekStart),
    };
  }

  /** Refetches the three in the background; a failure shows in the regions themselves. */
  refetch(userId: string, intent: Intent): void {
    for (const queryKey of Object.values(this.keys(userId, intent))) void this.client.invalidateQueries({ queryKey, exact: true });
  }

  /** The three reads after a conflict, each once and within the read timeout (SPEC-05-AC-50, AC-54). */
  async refresh(userId: string, intent: Intent): Promise<Refreshed> {
    const { departmentId, weekStart, shift } = intent;
    const keys = this.keys(userId, intent);
    let traceId: string | undefined;
    const fresh = async <T>(queryKey: readonly unknown[], options: object, read: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> => {
      // A read already under way may predate the conflict.
      await this.client.cancelQueries({ queryKey, exact: true });
      try {
        return await this.client.fetchQuery<T>({
          ...options, queryKey, staleTime: 0, retry: false, networkMode: 'always',
          queryFn: ({ signal }) => withTimeout(READ_TIMEOUT_MS, signal, read),
        });
      } catch (error) {
        traceId = error instanceof ReadFailure && (error.status === 500 || error.status === 503) ? error.supportReference : undefined;
        return undefined;
      }
    };
    const [shifts, candidates, workload] = await Promise.all([
      fresh(keys.shifts, coverageQueries.shifts(this.api, userId, departmentId, weekStart), (signal) => this.api.shifts(departmentId, weekStart, signal)),
      fresh(keys.candidates, coverageQueries.candidates(this.api, userId, departmentId, shift.id, weekStart), (signal) => this.api.candidates(departmentId, shift.id, weekStart, signal)),
      fresh(keys.workload, coverageQueries.workload(this.api, userId, departmentId, weekStart), (signal) => this.api.workload(departmentId, weekStart, signal)),
    ]);
    return { shifts, candidates, workloadRead: workload !== undefined, traceId };
  }

  /** Reads under way are cancelled, so that none of them overwrites the committed values with older ones. */
  async cancel(userId: string, intent: Intent): Promise<void> {
    await Promise.all(Object.values(this.keys(userId, intent)).map((queryKey) => this.client.cancelQueries({ queryKey, exact: true })));
  }

  /** Writes the committed assignment into the cache; answers whether the shift on screen could take it (AC-152). */
  writeCommitted(userId: string, intent: Intent, assignmentId: string): boolean {
    const keys = this.keys(userId, intent);
    const shifts = this.client.getQueryData<ShiftSummary[]>(keys.shifts);
    const written = shifts && shiftsAfterAssignment(shifts, intent, assignmentId);
    if (!written) return false;
    this.client.setQueryData(keys.shifts, written);
    const workload = this.client.getQueryData<WorkloadResponse>(keys.workload);
    const hours = workload && workloadAfterAssignment(workload, intent);
    if (hours) this.client.setQueryData(keys.workload, hours);
    return true;
  }

  /** Turns true once a week shifts response shows the employee assigned to the shift (SPEC-05-AC-134). */
  watchAssigned(userId: string, intent: Intent): { readonly visible: Signal<boolean>; dispose(): void } {
    const key = this.keys(userId, intent).shifts;
    const hash = hashKey(key);
    const visible = signal(false);
    let stop: (() => void) | undefined = this.client.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.query.queryHash !== hash || event.action.type !== 'success') return;
      const assigned = this.client.getQueryData<ShiftSummary[]>(key)?.find((shift) => shift.id === intent.shift.id)?.assignedEmployees;
      if (!assigned?.some((employee) => employee.id === intent.candidate.employee.id)) return;
      visible.set(true);
      dispose();
    });
    const dispose = () => { stop?.(); stop = undefined; };
    return { visible, dispose };
  }
}
