import { describe, expect, it } from 'vitest';
import {
  CONFIRMATION, EMPLOYEES, FIXTURE_NIGHT, NEXT_WEEK, OVER_LIMIT_POLICY, POLICY, WEEK, WEEK_SHIFTS,
} from '../fixtures/icu-demo/dataset.ts';
import { buildExamples, confirmedShifts } from '../fixtures/icu-demo/examples.ts';
import { drift, readCommitted, readCommittedSeed, renderFiles, renderSeed } from '../fixtures/icu-demo/generate.ts';
import {
  assignmentsOf, berlinWeekStart, evaluate, plannedMinutes, validateRoster, type Shift,
} from '../fixtures/icu-demo/rules.ts';
import { FIXTURE } from './support/checks.ts';

/* Feasibility of the declared demo state (plan S1). The rules here are the generator's own; the Java domain rules
 * and the live seed equivalence (S4, S6) are the independent proof. */

const shift = (suffix: string, shifts: readonly Shift[] = WEEK_SHIFTS) => shifts.find((s) => s.id.endsWith(`00${suffix}`))!;
const employee = (name: string) => EMPLOYEES.find((e) => e.displayName === name)!;
const evaluateIn = (shifts: readonly Shift[], target: Shift, name: string, policy = POLICY) =>
  evaluate(target, employee(name), assignmentsOf(shifts, name), policy);
const eligibleFor = (shifts: readonly Shift[], target: Shift) => EMPLOYEES.filter((e) => evaluateIn(shifts, target, e.displayName).eligible);
const withAssigned = (suffix: string, name: string) => WEEK_SHIFTS.map((s) => (s.id.endsWith(`00${suffix}`) ? { ...s, assigned: [...s.assigned, name] } : s));

describe('ICU demo dataset', () => {
  it('has 96 employees with unique IDs and names, the eight V004 employees unchanged', () => {
    expect(EMPLOYEES).toHaveLength(96);
    expect(new Set(EMPLOYEES.map((e) => e.id)).size).toBe(96);
    expect(new Set(EMPLOYEES.map((e) => e.displayName)).size).toBe(96);
    expect(EMPLOYEES.slice(0, 8).map((e) => [e.id.slice(-3), e.displayName])).toEqual([
      ['001', 'Anna Becker'], ['002', 'Ben Hoffmann'], ['003', 'Clara Schulz'], ['004', 'David Wagner'],
      ['005', 'Eva Fischer'], ['006', 'Felix Weber'], ['007', 'Greta Neumann'], ['000', 'Özlem Kaya'],
    ]);
  });

  it('has 10 shifts covering all 7 days of the week, 24–36 places on every shift but the fixture night, none in the next week', () => {
    expect(WEEK_SHIFTS).toHaveLength(10);
    const days = new Set(WEEK_SHIFTS.map((s) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date(s.startsAt))));
    expect([...days].sort()).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    for (const s of WEEK_SHIFTS) {
      expect(berlinWeekStart(s.startsAt)).toBe(WEEK);
      if (s.id === FIXTURE_NIGHT) expect([s.requiredHeadcount, s.version, s.assigned]).toEqual([3, '3', ['David Wagner', 'Greta Neumann']]);
      else expect(s.requiredHeadcount >= 24 && s.requiredHeadcount <= 36, s.id).toBe(true);
    }
    expect(WEEK_SHIFTS.some((s) => berlinWeekStart(s.startsAt) === NEXT_WEEK)).toBe(false);
  });

  it('satisfies every hard rule (SPEC-01-AC-92)', () => expect(validateRoster(WEEK_SHIFTS, EMPLOYEES, POLICY)).toEqual([]));

  it('the validator reports an injected rest violation, limit violation and overfill (negative controls)', () => {
    // Clara works Thursday 06:00–14:00; Wednesday 14:00–22:00 leaves 8 h of rest.
    expect(validateRoster(withAssigned('3', 'Clara Schulz'), EMPLOYEES, POLICY).join('\n')).toContain('Clara Schulz: REST_VIOLATION');
    // Felix at 36 h plus the Sunday night exceeds 40 h.
    expect(validateRoster(withAssigned('7', 'Felix Weber'), EMPLOYEES, POLICY).join('\n')).toContain('Felix Weber: WORKLOAD_LIMIT');
    expect(validateRoster(withAssigned('8', 'Anna Becker'), EMPLOYEES, POLICY).join('\n')).toMatch(/29 assigned, 28 required/);
  });

  it('rest equal to the minimum and a projection equal to the limit pass; touching intervals do not overlap', () => {
    const target = shift('2');
    const before = (endsAt: string) => [{ shiftId: 'x', startsAt: '2026-11-30T12:00:00Z', endsAt }];
    expect(evaluate(target, employee('Anna Becker'), before('2026-11-30T20:00:00Z'), POLICY).reasonCodes).toEqual([]);
    expect(evaluate(target, employee('Anna Becker'), before('2026-11-30T20:01:00Z'), POLICY).reasonCodes).toEqual(['REST_VIOLATION']);
    expect(evaluate(target, employee('Anna Becker'), before(target.startsAt), POLICY).reasonCodes).toEqual(['REST_VIOLATION']);
    expect(evaluate(target, employee('Anna Becker'), before('2026-11-30T20:00:00Z'), { ...POLICY, weeklyPlannedLimitMinutes: 960 }).reasonCodes).toEqual([]);
  });

  it.each(Object.entries(FIXTURE))('reproduces the approved fixture outcome of %s', (name, want) => {
    const result = evaluateIn(WEEK_SHIFTS, shift('1'), name);
    expect(result).toMatchObject({ eligible: want.eligible, reasonCodes: want.reasonCodes, currentPlannedMinutes: want.current, projectedPlannedMinutes: want.projected });
  });

  it('holds the stated facts: availability to the end of the Sunday night, Clara absent, Eva ending 16:00 Berlin on Monday', () => {
    const sundayNight = shift('7');
    for (const e of EMPLOYEES.slice(0, 8)) expect(e.availability.some((a) => a.endsAt >= sundayNight.endsAt)).toBe(true);
    expect(employee('Clara Schulz').absences).toHaveLength(1);
    expect(assignmentsOf(WEEK_SHIFTS, 'Eva Fischer')[0]?.endsAt).toBe('2026-11-30T15:00:00Z');
  });

  it('leaves optimization work: a filled shift, and gap shifts with eligible candidates (AC-493, AC-494)', () => {
    const others = WEEK_SHIFTS.filter((s) => s.id !== FIXTURE_NIGHT);
    expect(others.some((s) => s.assigned.length === s.requiredHeadcount)).toBe(true);
    const gaps = others.filter((s) => s.assigned.length < s.requiredHeadcount);
    expect(gaps.map((s) => [s.id.slice(-1), s.requiredHeadcount - s.assigned.length])).toEqual([['5', 1], ['7', 1]]);
    for (const s of gaps) expect(eligibleFor(WEEK_SHIFTS, s).length).toBeGreaterThan(0);
  });

  it('after Anna is confirmed only …005 and …007 have a gap, and the optimization example additions stay valid', () => {
    const after = confirmedShifts(WEEK_SHIFTS);
    expect(after.filter((s) => s.assigned.length < s.requiredHeadcount).map((s) => s.id.slice(-1))).toEqual(['5', '7']);
    expect(validateRoster(after, EMPLOYEES, POLICY)).toEqual([]);
    expect(CONFIRMATION.version).toBe('4');
    const applied = after.map((s) => (s.id.endsWith('005') ? { ...s, assigned: [...s.assigned, 'Clara Schulz'] }
      : s.id.endsWith('007') ? { ...s, assigned: [...s.assigned, 'David Wagner'] } : s));
    expect(validateRoster(applied, EMPLOYEES, POLICY)).toEqual([]);
    expect(['Clara Schulz', 'David Wagner'].map((n) => plannedMinutes(assignmentsOf(after, n), WEEK))).toEqual([480, 960]);
    expect(['Clara Schulz', 'David Wagner'].map((n) => plannedMinutes(assignmentsOf(applied, n), WEEK))).toEqual([960, 1440]);
  });

  it('the over-limit state has a shift with one over-limit employee and one with more than 3 (CC-6)', () => {
    const over = WEEK_SHIFTS.map((s) => s.assigned.filter((n) => plannedMinutes(assignmentsOf(WEEK_SHIFTS, n), WEEK) > OVER_LIMIT_POLICY.weeklyPlannedLimitMinutes).length);
    const count = (suffix: string) => over[WEEK_SHIFTS.indexOf(shift(suffix))]!;
    expect(count('3')).toBe(1);
    expect(count('5')).toBeGreaterThan(3);
  });

  it('every candidate example lists all 96 employees; the week-boundary one has a single workload entry', () => {
    const examples = buildExamples();
    const names = Object.keys(examples).filter((n) => n.startsWith('Candidates'));
    expect(names).toHaveLength(11);
    for (const n of names) expect((examples[n]!.value as { candidates: unknown[] }).candidates).toHaveLength(96);
    for (const c of (examples['CandidatesWeekBoundary']!.value as { candidates: Array<{ workloadByWeek: unknown[] }> }).candidates) expect(c.workloadByWeek).toHaveLength(1);
  });
});

describe('generated examples (drift check)', () => {
  it('the committed files equal the generator output', () => expect(drift(renderFiles(), readCommitted())).toEqual([]));
  it('the committed seed migration equals the generator output', () => expect(drift(renderSeed(), readCommittedSeed())).toEqual([]));

  it('reports a changed, a missing and an unexpected file (negative control)', () => {
    const committed = readCommitted();
    committed.set('EmployeesIcu.json', '{}\n');
    committed.delete('ShiftsIcuWeek.json');
    committed.set('Stale.json', '{}\n');
    expect(drift(renderFiles(), committed).sort()).toEqual(['EmployeesIcu.json: differs', 'ShiftsIcuWeek.json: missing', 'Stale.json: not generated']);
  });
});
