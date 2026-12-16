/* The declared synthetic ICU demo state (SPEC-04-AC-311, -312; SPEC-01 "Live demo seed and contract examples").
 * One source for the contract examples and, later, seed migration V005. Edit here, then run `npm run fixtures`. */
import type { Assignment, Employee, Interval, Policy, Shift } from './rules.ts';

export const ICU = '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d';
export const WEEK = '2026-11-30';
export const NEXT_WEEK = '2026-12-07';
export const DST_WEEK = '2026-10-19';
export const POLICY: Policy = { weeklyPlannedLimitMinutes: 2400, minimumRestMinutes: 660 };
/** CC-6: a separate state with a lowered limit and the same assignments. Never a seed state (SPEC-01-AC-92). */
export const OVER_LIMIT_POLICY: Policy = { weeklyPlannedLimitMinutes: 2100, minimumRestMinutes: 660 };

const NIGHT_SHIFT = '5e000000-0000-4000-8000-000000000001';
export const FIXTURE_NIGHT = NIGHT_SHIFT;

/* Availability reaches the end of the Sunday night shift (V004's rows stop at 2026-12-07T00:00Z). */
const ALL_WEEK: Interval = { startsAt: '2026-11-30T00:00:00Z', endsAt: '2026-12-07T05:00:00Z' };
const MONDAY_TO_WEDNESDAY: Interval = { startsAt: '2026-11-30T00:00:00Z', endsAt: '2026-12-02T23:00:00Z' };
const WHOLE_WEEK_ABSENCE: Interval = { startsAt: '2026-11-29T23:00:00Z', endsAt: '2026-12-07T05:00:00Z' };
/** Clara's absence covers part of the fixture night only. */
const CLARA_ABSENCE: Interval = { startsAt: '2026-11-30T23:00:00Z', endsAt: '2026-12-01T03:00:00Z' };

const ICU_QUALIFIED = [{ code: 'ICU', validFrom: '2024-01-01T00:00:00Z' }];
const ICU_EXPIRED = [{ code: 'ICU', validFrom: '2024-01-01T00:00:00Z', validUntil: '2026-11-01T00:00:00Z' }];

type Profile = Partial<Omit<Employee, 'id' | 'displayName'>>;
const person = (id: string, displayName: string, profile: Profile = {}): Employee => ({
  id, displayName, role: 'NURSE', active: true, qualifications: ICU_QUALIFIED, availability: [ALL_WEEK], absences: [], ...profile,
});

/* The eight V004 employees keep their IDs and names. */
const ORIGINAL: Employee[] = [
  person('a1000000-0000-4000-8000-000000000001', 'Anna Becker'),
  person('a1000000-0000-4000-8000-000000000002', 'Ben Hoffmann', { qualifications: [] }),
  person('a1000000-0000-4000-8000-000000000003', 'Clara Schulz', { absences: [CLARA_ABSENCE] }),
  person('a1000000-0000-4000-8000-000000000004', 'David Wagner'),
  person('a1000000-0000-4000-8000-000000000005', 'Eva Fischer'),
  person('a1000000-0000-4000-8000-000000000006', 'Felix Weber'),
  person('a1000000-0000-4000-8000-000000000007', 'Greta Neumann'),
  person('a1000000-0000-4000-8000-000000000000', 'Özlem Kaya', { role: 'CARE_ASSISTANT', qualifications: [] }),
];

/* 88 added employees, grouped by the fact that sets them apart. IDs follow list order, so append, never reorder. */
const ADDED: ReadonlyArray<readonly [Profile, readonly string[]]> = [
  [{ role: 'CARE_ASSISTANT', qualifications: [] }, [
   'Lukas Albrecht', 'Marie Graf', 'Jonas Keller', 'Sophie Lehmann', 'Leon Pohl', 'Laura Schubert',
]],
  [{ qualifications: [] }, [
   'Paul Winkler', 'Julia Frank', 'Finn Huber', 'Nele Kuhn',
]],
  [{ qualifications: ICU_EXPIRED }, [
   'Elias Otto', 'Hannah Schreiber',
]],
  [{ active: false }, [
   'Milan Vogel', 'Emilia Dietrich',
]],
  [{ absences: [WHOLE_WEEK_ABSENCE] }, [
   'Tim Heinrich', 'Mia Krause', 'Jan Möller',
]],
  [{ availability: [MONDAY_TO_WEDNESDAY] }, [
   'Lea Schäfer', 'Moritz Stein', 'Frieda Brandt',
]],
  [{}, [
   'Niklas Groß', 'Sarah Köhler', 'Tom Lorenz', 'Nina Roth', 'Erik Seidel', 'Johanna Zimmermann', 'Max Fuchs',
   'Amelie Jäger', 'Simon Lange', 'Katharina Peters', 'Karim Schröder', 'Theresa Voigt', 'Florian Engel',
   'Isabel Horn', 'Matteo Krüger', 'Ayla Nowak', 'Henrik Schmitt', 'Paula Thomas', 'Yusuf Busch', 'Melina Haas',
   'Oskar König', 'Carlotta Maier', 'Jakob Sauer', 'Selin Sommer', 'Lukas Frank', 'Marie Krüger', 'Jonas Schäfer',
   'Sophie Albrecht', 'Leon Jäger', 'Laura Otto', 'Paul Thomas', 'Julia Groß', 'Finn Lehmann', 'Nele Schröder',
   'Elias Dietrich', 'Hannah König', 'Milan Roth', 'Emilia Winkler', 'Tim Horn', 'Mia Möller', 'Jan Sommer',
   'Lea Fuchs', 'Moritz Kuhn', 'Frieda Schmitt', 'Niklas Brandt', 'Sarah Keller', 'Tom Peters', 'Nina Vogel',
   'Erik Haas', 'Johanna Lorenz', 'Max Schubert', 'Amelie Engel', 'Simon Krause', 'Katharina Sauer',
   'Karim Zimmermann', 'Theresa Huber', 'Florian Nowak', 'Isabel Stein', 'Matteo Graf', 'Ayla Lange',
   'Henrik Schreiber', 'Paula Busch', 'Yusuf Köhler', 'Melina Pohl', 'Oskar Voigt', 'Carlotta Heinrich', 'Jakob Maier',
   'Selin Seidel',
]],
];

export const EMPLOYEES: readonly Employee[] = [
  ...ORIGINAL,
  ...ADDED.flatMap(([profile, names]) => names.map((name) => [name, profile] as const))
    .map(([name, profile], i) => person(`a1000000-0000-4000-8000-${(0x101 + i).toString(16).padStart(12, '0')}`, name, profile)),
];

/* Assigned staff of week 2026-11-30 before Anna is confirmed on the fixture night. */
const ROSTER: Record<string, readonly string[]> = {
  '8': [
    'Amelie Engel', 'Emilia Winkler', 'Erik Haas', 'Erik Seidel', 'Eva Fischer', 'Frieda Brandt', 'Isabel Stein',
    'Jakob Maier', 'Jakob Sauer', 'Johanna Zimmermann', 'Karim Schröder', 'Katharina Sauer', 'Lea Schäfer',
    'Leon Jäger', 'Marie Krüger', 'Max Schubert', 'Melina Pohl', 'Milan Roth', 'Moritz Stein', 'Oskar König',
    'Paula Busch', 'Sarah Keller', 'Selin Sommer', 'Sophie Albrecht', 'Theresa Voigt', 'Tom Lorenz', 'Tom Peters',
    'Yusuf Köhler',
  ],
  '1': [
    'David Wagner', 'Greta Neumann',
  ],
  '2': [
    'Amelie Engel', 'Amelie Jäger', 'Carlotta Heinrich', 'Emilia Winkler', 'Erik Haas', 'Finn Lehmann', 'Isabel Horn',
    'Jakob Maier', 'Johanna Lorenz', 'Jonas Schäfer', 'Karim Zimmermann', 'Leon Jäger', 'Marie Krüger', 'Max Fuchs',
    'Mia Möller', 'Milan Roth', 'Moritz Kuhn', 'Nina Vogel', 'Oskar König', 'Paula Busch', 'Paula Thomas',
    'Sarah Köhler', 'Selin Sommer', 'Theresa Huber', 'Tim Horn', 'Yusuf Köhler',
  ],
  '3': [
    'Amelie Engel', 'Anna Becker', 'Ayla Nowak', 'Carlotta Heinrich', 'Erik Seidel', 'Felix Weber', 'Florian Engel',
    'Frieda Brandt', 'Frieda Schmitt', 'Hannah König', 'Henrik Schmitt', 'Julia Groß', 'Karim Schröder',
    'Karim Zimmermann', 'Katharina Peters', 'Laura Otto', 'Lea Schäfer', 'Lukas Frank', 'Matteo Graf', 'Matteo Krüger',
    'Max Fuchs', 'Milan Roth', 'Moritz Kuhn', 'Moritz Stein', 'Nele Schröder', 'Nina Roth', 'Nina Vogel',
    'Paula Thomas', 'Simon Krause', 'Yusuf Busch',
  ],
  'a': [
    'Amelie Jäger', 'Clara Schulz', 'Elias Dietrich', 'Emilia Winkler', 'Finn Lehmann', 'Henrik Schreiber',
    'Isabel Horn', 'Jakob Maier', 'Jan Sommer', 'Johanna Lorenz', 'Jonas Schäfer', 'Katharina Sauer', 'Lea Fuchs',
    'Leon Jäger', 'Max Schubert', 'Niklas Brandt', 'Niklas Groß', 'Oskar Voigt', 'Paula Busch', 'Sarah Köhler',
    'Selin Seidel', 'Selin Sommer', 'Simon Lange', 'Sophie Albrecht', 'Theresa Huber', 'Theresa Voigt', 'Tim Horn',
    'Tom Lorenz',
  ],
  '4': [
    'Anna Becker', 'Ayla Lange', 'Carlotta Heinrich', 'Carlotta Maier', 'Erik Haas', 'Eva Fischer', 'Felix Weber',
    'Florian Engel', 'Florian Nowak', 'Frieda Schmitt', 'Hannah König', 'Isabel Stein', 'Karim Zimmermann',
    'Laura Otto', 'Marie Krüger', 'Matteo Krüger', 'Max Fuchs', 'Melina Haas', 'Melina Pohl', 'Mia Möller',
    'Moritz Kuhn', 'Oskar König', 'Paul Thomas', 'Paula Thomas', 'Tom Peters', 'Yusuf Köhler',
  ],
  '5': [
    'Amelie Engel', 'Emilia Winkler', 'Finn Lehmann', 'Henrik Schreiber', 'Isabel Horn', 'Jakob Sauer',
    'Johanna Lorenz', 'Johanna Zimmermann', 'Julia Groß', 'Karim Schröder', 'Katharina Peters', 'Lea Fuchs',
    'Leon Jäger', 'Lukas Frank', 'Matteo Graf', 'Max Schubert', 'Nele Schröder', 'Niklas Brandt', 'Nina Roth',
    'Nina Vogel', 'Oskar Voigt', 'Paula Busch', 'Sarah Keller', 'Selin Sommer', 'Simon Krause', 'Simon Lange',
    'Sophie Albrecht', 'Theresa Voigt', 'Tim Horn', 'Tom Lorenz', 'Yusuf Busch',
  ],
  'b': [
    'Amelie Jäger', 'Anna Becker', 'Ayla Lange', 'Ayla Nowak', 'Carlotta Maier', 'David Wagner', 'Elias Dietrich',
    'Erik Seidel', 'Felix Weber', 'Florian Nowak', 'Henrik Schmitt', 'Isabel Stein', 'Jakob Maier', 'Jan Sommer',
    'Jonas Schäfer', 'Katharina Sauer', 'Melina Haas', 'Mia Möller', 'Milan Roth', 'Niklas Groß', 'Paul Thomas',
    'Sarah Köhler', 'Selin Seidel', 'Theresa Huber',
  ],
  '6': [
    'Ayla Nowak', 'Carlotta Maier', 'Elias Dietrich', 'Felix Weber', 'Florian Engel', 'Frieda Schmitt', 'Hannah König',
    'Henrik Schmitt', 'Henrik Schreiber', 'Jakob Sauer', 'Johanna Zimmermann', 'Julia Groß', 'Lea Fuchs',
    'Matteo Krüger', 'Max Schubert', 'Melina Haas', 'Niklas Brandt', 'Nina Roth', 'Paul Thomas', 'Selin Seidel',
    'Sophie Albrecht', 'Theresa Voigt', 'Tom Lorenz', 'Yusuf Busch',
  ],
  '7': [
    'Ayla Lange', 'Emilia Winkler', 'Florian Nowak', 'Greta Neumann', 'Isabel Stein', 'Jan Sommer', 'Johanna Lorenz',
    'Katharina Peters', 'Katharina Sauer', 'Laura Otto', 'Lukas Frank', 'Matteo Graf', 'Melina Pohl', 'Nele Schröder',
    'Niklas Groß', 'Oskar König', 'Oskar Voigt', 'Paula Busch', 'Sarah Keller', 'Selin Sommer', 'Simon Krause',
    'Simon Lange', 'Tom Peters',
  ],
};

const shift = (suffix: string, startsAt: string, endsAt: string, shiftType: Shift['shiftType'], requiredHeadcount: number, version = '2'): Shift => {
  const id = `5e000000-0000-4000-8000-${suffix.padStart(12, '0')}`;
  return { id, startsAt, endsAt, shiftType, requiredRole: 'NURSE', requiredQualification: 'ICU', requiredHeadcount, version, assigned: ROSTER[suffix] ?? [] };
};

/** Pre-confirmation state, in start order. */
export const WEEK_SHIFTS: readonly Shift[] = [
  shift('8', '2026-11-30T07:00:00Z', '2026-11-30T15:00:00Z', 'EARLY', 28),
  shift('1', '2026-11-30T21:00:00Z', '2026-12-01T05:00:00Z', 'NIGHT', 3, '3'),
  shift('2', '2026-12-01T07:00:00Z', '2026-12-01T15:00:00Z', 'EARLY', 26),
  shift('3', '2026-12-02T13:00:00Z', '2026-12-02T21:00:00Z', 'LATE', 30),
  shift('a', '2026-12-03T05:00:00Z', '2026-12-03T13:00:00Z', 'EARLY', 28),
  shift('4', '2026-12-03T13:00:00Z', '2026-12-03T21:00:00Z', 'LATE', 26),
  shift('5', '2026-12-04T05:00:00Z', '2026-12-04T13:00:00Z', 'EARLY', 32),
  shift('b', '2026-12-04T13:00:00Z', '2026-12-04T21:00:00Z', 'LATE', 24),
  shift('6', '2026-12-05T17:00:00Z', '2026-12-06T05:00:00Z', 'NIGHT', 24),
  shift('7', '2026-12-06T21:00:00Z', '2026-12-07T05:00:00Z', 'NIGHT', 24),
];

/** Business-rules fixture: the manager confirms Anna on the night shift (coverage 3/3). */
export const CONFIRMATION = { shiftId: NIGHT_SHIFT, displayName: 'Anna Becker', version: '4', assignmentId: '7b0e8f2c-3a51-4d0e-9c1a-2f6b8e4d5a10' } as const;

/* A separate state in week 2026-10-19: the 25 h Sunday of the DST change. No shifts example shows it. */
export const DST_SHIFT: Shift = {
  id: '5e000000-0000-4000-8000-00000000000d', startsAt: '2026-10-24T20:00:00Z', endsAt: '2026-10-25T05:00:00Z', shiftType: 'NIGHT',
  requiredRole: 'NURSE', requiredQualification: 'ICU', requiredHeadcount: 2, version: '1', assigned: [],
};
export const DST_EMPLOYEES: readonly Employee[] = EMPLOYEES.map((e) => ({ ...e, availability: [{ startsAt: '2026-10-18T00:00:00Z', endsAt: '2026-10-26T00:00:00Z' }], absences: [] }));
const dstDay = (day: number, hours = 8): Assignment => ({ shiftId: `dst-${day}`, startsAt: `2026-10-${day}T06:00:00Z`, endsAt: `2026-10-${day}T${String(6 + hours).padStart(2, '0')}:00:00Z` });
export const DST_ASSIGNMENTS: Record<string, readonly Assignment[]> = {
  'Anna Becker': [dstDay(19), dstDay(20), dstDay(21)],
  'Clara Schulz': [dstDay(19), dstDay(20)],
  'David Wagner': [dstDay(19), dstDay(20), dstDay(21)],
  'Eva Fischer': [dstDay(19), dstDay(20)],
  'Felix Weber': [dstDay(19), dstDay(20), dstDay(21), dstDay(22, 12)],
  'Greta Neumann': [dstDay(19), dstDay(20), dstDay(21), dstDay(22)],
};
