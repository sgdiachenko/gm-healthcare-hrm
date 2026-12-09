import type { Candidate, CandidateResponse, ReasonCode, ShiftSummary } from '../../../shared/api/coverage-api';
import { berlinDate, berlinTime, berlinWeekStart, elapsedMinutes, formatDuration } from '../../../shared/time/berlin';
import { codeLabel, dayMonth, isoWeek, offsetName, typeLabel, weekdayShort } from '../format';
import { coveringQualifications } from '../shift-view';
import { coverageOf } from '../week-view';
import { COPY } from './confirm-copy';

/*
 * What the user reviews, taken from data of one shown frame and kept unchanged until the answer (SPEC-05-AC-36, AC-37).
 * The "after" values are a projection from the server's own figures; no eligibility or workload rule is computed here.
 */
export interface Intent {
  readonly departmentId: string;
  readonly departmentName: string;
  /** The Berlin week that is shown. */
  readonly weekStart: string;
  readonly shift: ShiftSummary;
  readonly candidate: Candidate;
  /** The version of the candidate response the user saw; the write expects it. */
  readonly shiftVersion: string;
  readonly department: DepartmentFigures;
}

export interface DepartmentFigures {
  readonly assigned: number;
  readonly required: number;
  readonly openSlots: number;
  readonly shiftsWithGaps: number;
  readonly shifts: number;
}

export interface Frame {
  readonly departmentId: string;
  readonly departmentName: string;
  readonly weekStart: string;
  readonly shifts: readonly ShiftSummary[];
  readonly candidates: CandidateResponse;
}

/** The intent for one employee, or `undefined` when the frame offers no confirmation for them (AC-33, AC-34). */
export function intentFrom(frame: Frame, shiftId: string, employeeId: string): Intent | undefined {
  const shift = frame.shifts.find((entry) => entry.id === shiftId);
  const candidate = frame.candidates.candidates.find((entry) => entry.employee.id === employeeId);
  if (!shift || !candidate?.eligible || shift.staffingGap <= 0 || frame.candidates.shiftId !== shiftId || frame.candidates.shiftVersion !== shift.version) return undefined;
  const totals = coverageOf(frame.shifts);
  return {
    departmentId: frame.departmentId, departmentName: frame.departmentName, weekStart: frame.weekStart,
    shift, candidate, shiftVersion: frame.candidates.shiftVersion,
    department: { assigned: totals.assigned, required: totals.required, openSlots: totals.openPlaces, shiftsWithGaps: totals.shiftsWithGap, shifts: totals.shifts },
  };
}

const nameOf = (intent: Intent) => intent.candidate.employee.displayName;
const hoursOfIntent = (intent: Intent) => intent.candidate.workloadByWeek[0]!;
/** The ISO number of the Berlin week in which the shift starts (CR-003). */
const weekNumber = (intent: Intent) => isoWeek(berlinWeekStart(intent.shift.startsAt));
const personWeek = (intent: Intent) => `${nameOf(intent)}, week ${weekNumber(intent)}`;
/** "16 h left", "0 h left", "−2 h over limit". */
const balance = (minutes: number) => `${formatDuration(minutes)} ${minutes < 0 ? 'over limit' : 'left'}`;
const day = (date: string) => `${weekdayShort(date)} ${dayMonth(date)}`;

export interface Fact { readonly label: string; readonly value: string }

/** "Shift", "When" and "Employee", in every window state (SPEC-05-AC-99). */
export function factsOf(intent: Intent): readonly Fact[] {
  const { shift, candidate } = intent;
  const start = berlinDate(shift.startsAt), end = berlinDate(shift.endsAt);
  const startZone = offsetName(shift.startsAt), endZone = offsetName(shift.endsAt);
  const when = `${day(start)} ${start.slice(0, 4)}, ${berlinTime(shift.startsAt)}${startZone === endZone ? '' : ` ${startZone}`} – ${day(end)}, ${berlinTime(shift.endsAt)} ${endZone} · ${formatDuration(elapsedMinutes(shift.startsAt, shift.endsAt))}`;
  const meta = [candidate.employee.role, ...coveringQualifications(candidate.employee, shift)].map(codeLabel).join(' · ');
  return [
    { label: COPY.facts.shift, value: `${typeLabel(shift.shiftType)} shift · ${codeLabel(shift.requiredRole)}, ${codeLabel(shift.requiredQualification)}` },
    { label: COPY.facts.when, value: when },
    { label: COPY.facts.employee, value: `${nameOf(intent)} · ${meta}` },
  ];
}

export interface TableRow { readonly label: string; readonly before: string; readonly after: string; readonly updated: boolean }
export interface TableGroup { readonly heading: string; readonly rows: readonly TableRow[] }

/**
 * The before-and-after table (SPEC-05-AC-101, AC-102). With `previous`, the intent of the review just left, a row whose
 * value differs is marked "Updated" (AC-103).
 */
export function tableOf(intent: Intent, previous?: Intent): readonly TableGroup[] {
  const groups = rawTable(intent);
  const old = previous && rawTable(previous);
  return groups.map((group, g) => ({
    heading: group.heading,
    rows: group.rows.map(([label, before, after], r) => {
      const was = old?.[g]?.rows[r];
      return { label, before, after, updated: !!was && (was[1] !== before || was[2] !== after) };
    }),
  }));
}

function rawTable(intent: Intent): { heading: string; rows: [string, string, string][] }[] {
  const { shift, department } = intent;
  const hours = hoursOfIntent(intent);
  const limit = hours.weeklyPlannedLimitMinutes;
  const gapAfter = Math.max(0, shift.staffingGap - 1);
  return [
    { heading: COPY.table.thisShift, rows: [
      [COPY.table.assigned, `${shift.assignedHeadcount} / ${shift.requiredHeadcount}`, `${shift.assignedHeadcount + 1} / ${shift.requiredHeadcount}`],
      [COPY.table.gap, `${shift.staffingGap}`, `${gapAfter}`],
    ] },
    { heading: personWeek(intent), rows: [
      [COPY.table.planned, formatDuration(hours.currentPlannedMinutes), `${formatDuration(hours.projectedPlannedMinutes)} of ${formatDuration(limit)}`],
      [COPY.table.balance, balance(limit - hours.currentPlannedMinutes), balance(limit - hours.projectedPlannedMinutes)],
    ] },
    { heading: `${intent.departmentName}, week ${weekNumber(intent)}`, rows: [
      [COPY.table.coverage, `${department.assigned} / ${department.required}`, `${department.assigned + 1} / ${department.required}`],
      [COPY.table.openSlots, `${department.openSlots}`, `${Math.max(0, department.openSlots - 1)}`],
      [COPY.table.shiftsWithGaps, `${department.shiftsWithGaps} of ${department.shifts}`, `${department.shiftsWithGaps - (shift.staffingGap === 1 ? 1 : 0)} of ${department.shifts}`],
    ] },
  ];
}

export interface PreviewFigure { readonly label: string; readonly before?: string; readonly after: string; readonly over: boolean }

/** The four figures of the panel's "If confirmed" block; no department figure (SPEC-05-AC-36). */
export function previewOf(intent: Intent): readonly PreviewFigure[] {
  const { shift } = intent;
  const hours = hoursOfIntent(intent);
  const left = hours.weeklyPlannedLimitMinutes - hours.projectedPlannedMinutes;
  return [
    { label: COPY.panel.thisShift, before: `${shift.assignedHeadcount} / ${shift.requiredHeadcount}`, after: `${shift.assignedHeadcount + 1} / ${shift.requiredHeadcount}`, over: false },
    { label: COPY.panel.gap, before: `${shift.staffingGap}`, after: `${Math.max(0, shift.staffingGap - 1)}`, over: false },
    { label: personWeek(intent), before: formatDuration(hours.currentPlannedMinutes), after: formatDuration(hours.projectedPlannedMinutes), over: false },
    { label: COPY.panel.balance, after: balance(left), over: left < 0 },
  ];
}

/** "Night shift, Mon 30 Nov, 22:00–06:00 CET"; each time with its own zone across a clock change (SPEC-05-AC-131). */
export function notificationLine(shift: ShiftSummary): string {
  const startZone = offsetName(shift.startsAt), endZone = offsetName(shift.endsAt);
  const from = `${berlinTime(shift.startsAt)}${startZone === endZone ? '' : ` ${startZone}`}`;
  return `${typeLabel(shift.shiftType)} shift, ${day(berlinDate(shift.startsAt))}, ${from}–${berlinTime(shift.endsAt)} ${endZone}`;
}

/** The three reads after a conflict, each as it ended. */
export interface Refreshed {
  readonly shifts: readonly ShiftSummary[] | undefined;
  readonly candidates: CandidateResponse | undefined;
  readonly workloadRead: boolean;
  /** The trace ID of the last failed read, only when it was a 500 or 503 (SPEC-05-AC-66). */
  readonly traceId: string | undefined;
}

export type AfterConflict =
  | { readonly kind: 'changed'; readonly intent: Intent; readonly previous: Intent }
  | { readonly kind: 'full'; readonly intent: Intent; readonly assigned: number; readonly required: number }
  | { readonly kind: 'ineligible'; readonly intent: Intent; readonly reasons: readonly ReasonCode[]; readonly minimumRestMinutes: number }
  | { readonly kind: 'gone'; readonly intent: Intent }
  | { readonly kind: 'stale-figures'; readonly intent: Intent; readonly reasons: readonly ReasonCode[]; readonly traceId: string | undefined };

/**
 * What the window shows after a 409, from the refetched data: gone, figures not updated, shift full (before
 * ineligible, AC-145), ineligible, or changed with a new frozen intent (SPEC-05-AC-51, AC-53, AC-54).
 */
export function afterConflict(intent: Intent, reasons: readonly ReasonCode[], read: Refreshed): AfterConflict {
  const shift = read.shifts?.find((entry) => entry.id === intent.shift.id);
  if (read.shifts && !shift) return { kind: 'gone', intent };
  const candidates = read.candidates;
  if (!read.shifts || !shift || !candidates || !read.workloadRead || candidates.shiftVersion !== shift.version) {
    return { kind: 'stale-figures', intent, reasons, traceId: read.traceId };
  }
  if (shift.staffingGap <= 0) return { kind: 'full', intent, assigned: shift.assignedHeadcount, required: shift.requiredHeadcount };
  const next = intentFrom({ ...intent, shifts: read.shifts, candidates }, shift.id, intent.candidate.employee.id);
  if (next) return { kind: 'changed', intent: next, previous: intent };
  const candidate = candidates.candidates.find((entry) => entry.employee.id === intent.candidate.employee.id);
  return { kind: 'ineligible', intent, reasons: reasons.length ? reasons : candidate?.reasonCodes ?? [], minimumRestMinutes: candidates.minimumRestMinutes };
}
