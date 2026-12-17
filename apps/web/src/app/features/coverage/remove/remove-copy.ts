import type { ReasonCategory } from './remove-model';

/*
 * Every text of the removal: card, window, notifications (SPEC-06-AC-156, "Copy of the frames"). No code, status, ID or
 * medical term, and no claim about who learns of it or where it is kept (SPEC-06-AC-62, -103).
 */
export const COPY = {
  list: { group: 'Assigned people', empty: 'Nobody is assigned yet' },
  card: { line: 'If removed, this shift', clear: 'Clear choice', review: 'Review removal' },
  title: { review: 'Review removal', notCompleted: 'Removal not completed' },
  facts: { shift: 'Shift', when: 'When', employee: 'Employee' },
  table: {
    before: 'Before',
    after: 'After',
    thisShift: 'This shift',
    assigned: 'Assigned / required',
    gap: 'Staffing gap',
    planned: 'Planned hours',
    balance: 'Balance',
    coverage: 'Coverage',
    openSlots: 'Open slots',
    shiftsWithGaps: 'Shifts with gaps',
    updated: 'Updated',
  },
  reason: { label: 'Reason', accessibleName: 'Reason, required', placeholder: 'Choose a reason', hint: 'Choose a reason to continue.' },
  action: { cancel: 'Cancel', confirm: 'Confirm removal', back: 'Back', close: 'Close', tryAgain: 'Try again', dismiss: 'Dismiss' },
  busy: { removing: 'Removing the assignment…', slow: 'This is taking longer than usual.' },
  changed: { title: 'The shift changed. Nothing was removed.', text: 'Figures marked Updated are new. If the removal is still right, confirm again.' },
  notFound: {
    title: 'The removal was not found yet',
    text: (name: string) => `The answer did not arrive in time, and the removal has not been found. ${name} is still shown as assigned. Try again sends the same removal once more.`,
  },
  unverified: {
    title: 'The result could not be checked',
    text: (name: string) => `The answer did not arrive in time, and the check did not finish. ${name} is still shown as assigned. Try again sends the same removal once more.`,
  },
  alreadyRemoved: { title: (name: string) => `${name} is no longer assigned to this shift`, text: 'Nothing was removed by this window. The roster on screen has been updated.' },
  started: { title: 'The shift has started. Nothing was removed.', text: 'An assignment cannot be removed once its shift has started.' },
  staleFigures: { title: 'Nothing was removed. The figures could not be updated.', text: 'The shift changed and the new figures did not load. Check the connection and try again.' },
  failure: {
    title: (name: string) => `${name} was not removed`,
    withReference: 'Something went wrong. Close the window and try again. If it happens again, contact support and give this reference.',
    withoutReference: 'Something went wrong. Close the window and try again. If it happens again, contact support.',
  },
  noAccess: { title: (name: string) => `${name} was not removed`, text: 'Your access to this action was restricted while this window was open. Nothing was removed.' },
  notification: { title: (name: string) => `${name} is removed` },
  notAvailable: { title: 'Shift not available', line: 'The shift or the assignment is not available.' },
  cleared: 'The selected person was cleared.',
} as const;

/** The reason options, rendered from this list (SPEC-06-AC-119); the labels are working labels (R13). */
export const REASON_OPTIONS: readonly { readonly value: ReasonCategory; readonly label: string }[] = [
  { value: 'UNAVAILABLE', label: 'Unavailable' },
  { value: 'MISTAKEN_ASSIGNMENT', label: 'Mistaken assignment' },
  { value: 'OTHER', label: 'Other' },
];
