/*
 * Every text of the confirmation: panel, window, notification (SPEC-05-AC-142, "Copy of the frames and of the states
 * without a frame"). No code, status or ID, and no claim about who learns of it or where it is kept (AC-67).
 */
export const COPY = {
  panel: {
    heading: 'If confirmed',
    clear: 'Clear choice',
    thisShift: 'This shift',
    gap: 'Staffing gap',
    balance: 'Balance after the shift',
    review: (name: string) => `Review assignment of ${name}`,
  },
  title: {
    review: 'Review assignment',
    full: 'Shift already fully staffed',
    ineligible: 'Candidate no longer eligible',
    gone: 'Shift no longer available',
    notCompleted: 'Assignment not completed',
  },
  facts: { shift: 'Shift', when: 'When', employee: 'Employee', now: 'Now' },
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
  action: { cancel: 'Cancel', confirm: 'Confirm assignment', back: 'Back', close: 'Close', tryAgain: 'Try again' },
  notAssigned: (name: string) => `${name} was not assigned`,
  changed: { title: 'The shift changed. Nothing was saved.', text: 'Figures marked Updated are new. If the assignment is still right, confirm again.' },
  full: { text: 'While you were reviewing, the last free place on this shift was filled.', now: (assigned: number, required: number) => `${assigned} / ${required} · covered` },
  ineligible: {
    one: (name: string) => `The shift data changed, and ${name} no longer meets this rule.`,
    several: (name: string) => `The shift data changed, and ${name} no longer meets these rules.`,
  },
  notFound: {
    title: 'The assignment was not found yet',
    text: (name: string) => `The answer did not arrive in time, and the assignment has not been found. ${name} is not shown as assigned. Try again sends the same assignment once more.`,
  },
  unverified: {
    title: 'The result could not be checked',
    text: (name: string) => `The answer did not arrive in time, and the check did not finish. ${name} is not shown as assigned. Try again sends the same assignment once more.`,
  },
  staleFigures: { title: 'The shift changed. Nothing was saved.', text: 'The new figures could not be loaded. Try again, or close the window and check the shift later.' },
  unavailable: 'This shift or employee is no longer available.',
  gone: 'This shift is no longer planned for this week.',
  failure: {
    withReference: 'Something went wrong. Close the window and try again. If it happens again, contact support and give this reference.',
    withoutReference: 'Something went wrong. Close the window and try again. If it happens again, contact support.',
  },
  noAccess: 'Your role allows viewing shifts but not assigning staff.',
  busy: { saving: 'Saving the assignment…', updating: 'Updating the figures…' },
  notification: { title: (name: string) => `${name} is assigned` },
} as const;
