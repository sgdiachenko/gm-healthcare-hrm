import { Injectable, Signal, inject, signal } from '@angular/core';
import { QueryClient, hashKey, injectMutation } from '@tanstack/angular-query';
import { CoverageApi, ShiftSummary, WorkloadResponse } from '../../../shared/api/coverage-api';
import { ConfirmQueries } from '../confirm/confirm-queries';
import { coverageKeys } from '../coverage-queries';
import { shiftsAfterRemoval, workloadAfterRemoval } from './committed-removal';
import { RemovalCommand, RemoveIntent, bodyOf } from './remove-model';

/*
 * Server traffic of a removal: the write, its reconciliation read, and what happens to the cached reads (SPEC-06-AC-66,
 * -69, -70, -84). The three reads after a commit or a conflict are those of the confirmation, so they are shared.
 */
@Injectable()
export class RemoveQueries {
  private readonly api = inject(CoverageApi);
  private readonly client = inject(QueryClient);
  private readonly shared = inject(ConfirmQueries);

  /** Never retried or paused by the library: whether to send again is the user's decision, with the same identity. */
  private readonly write = injectMutation(() => ({
    mutationFn: (command: RemovalCommand) => this.api.removeAssignment(command.shiftId, command.assignmentId, bodyOf(command)),
    retry: false,
    networkMode: 'always' as const,
  }));

  remove(command: RemovalCommand) {
    return this.write.mutateAsync(command);
  }

  /** The reconciliation read: `removedAt` proves the removal (SPEC-06-AC-84, -85). */
  assignment(command: RemovalCommand) {
    return this.api.assignment(command.shiftId, command.assignmentId);
  }

  /** Refetches week shifts, candidates and workload in the background; a failure shows in the regions themselves. */
  refetch(userId: string, intent: RemoveIntent): void { this.shared.refetch(userId, intent); }

  /** The three reads after a conflict, each once and within the read timeout (SPEC-06-AC-74, -79). */
  refresh(userId: string, intent: RemoveIntent) { return this.shared.refresh(userId, intent); }

  /** Reads under way are cancelled, so that none of them overwrites the committed values with older ones. */
  cancel(userId: string, intent: RemoveIntent): Promise<void> { return this.shared.cancel(userId, intent); }

  /** The permitted departments are read again (SPEC-06-AC-123, -124). */
  refetchDepartments(userId: string): void {
    void this.client.invalidateQueries({ queryKey: coverageKeys.departments(userId), exact: true });
  }

  /** Writes the committed removal into the cache; answers whether the shift on screen could take it (AC-69). */
  writeCommitted(userId: string, intent: RemoveIntent): boolean {
    const shiftsKey = coverageKeys.shifts(userId, intent.departmentId, intent.weekStart);
    const shifts = this.client.getQueryData<ShiftSummary[]>(shiftsKey);
    const written = shifts && shiftsAfterRemoval(shifts, intent);
    if (!written) return false;
    this.client.setQueryData(shiftsKey, written);
    const workloadKey = coverageKeys.workload(userId, intent.departmentId, intent.weekStart);
    const workload = this.client.getQueryData<WorkloadResponse>(workloadKey);
    const hours = workload && workloadAfterRemoval(workload, intent);
    if (hours) this.client.setQueryData(workloadKey, hours);
    return true;
  }

  /** Turns true once a week shifts response shows the person gone from the shift. */
  watchRemoved(userId: string, intent: RemoveIntent): { readonly visible: Signal<boolean>; dispose(): void } {
    const key = coverageKeys.shifts(userId, intent.departmentId, intent.weekStart);
    const hash = hashKey(key);
    const visible = signal(false);
    let stop: (() => void) | undefined = this.client.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.query.queryHash !== hash || event.action.type !== 'success') return;
      const assigned = this.client.getQueryData<ShiftSummary[]>(key)?.find((shift) => shift.id === intent.shift.id)?.assignedEmployees;
      if (!assigned || assigned.some((employee) => employee.id === intent.entry.id)) return;
      visible.set(true);
      dispose();
    });
    const dispose = () => { stop?.(); stop = undefined; };
    return { visible, dispose };
  }
}
