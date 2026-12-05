import type { ReasonCode, ShiftSummary } from '../../shared/api/coverage-api';
import { formatDuration } from '../../shared/time/berlin';
import { codeLabel } from './format';

export interface ReasonCopy { readonly badge: string; readonly text: string }

/** Badge and sentence per reason code; limits and rest come only from the response, never from code (AC-68, AC-268, AC-270). */
export function reasonCopy(code: ReasonCode, shift: ShiftSummary, minimumRestMinutes: number): ReasonCopy {
  const qualification = codeLabel(shift.requiredQualification);
  switch (code) {
    case 'INACTIVE': return { badge: 'Inactive', text: 'Employee is inactive' };
    case 'ROLE_MISMATCH': return { badge: 'Role', text: `Role is not ${codeLabel(shift.requiredRole)}` };
    case 'QUALIFICATION_MISSING': return { badge: 'Qualification', text: `Missing qualification: ${qualification}` };
    case 'QUALIFICATION_EXPIRED': return { badge: 'Qualification', text: `${qualification} qualification does not last until the shift ends` };
    case 'AVAILABILITY_MISSING_OR_PARTIAL': return { badge: 'Availability', text: 'Not available for the whole shift' };
    case 'ABSENCE': return { badge: 'Absence', text: 'Absence during this shift' };
    case 'OVERLAP': return { badge: 'Overlap', text: 'Already on this shift or an overlapping one' };
    case 'REST_VIOLATION': return { badge: 'Rest', text: `Less than ${formatDuration(minimumRestMinutes)} rest between shifts` };
    case 'WORKLOAD_LIMIT': return { badge: 'Workload', text: 'This shift would pass the weekly limit' };
  }
}

/** One category badge from the first returned code (AC-221), one text per code in response order (AC-268). */
export function reasonsOf(codes: readonly ReasonCode[], shift: ShiftSummary, minimumRestMinutes: number) {
  const copies = codes.map((code) => reasonCopy(code, shift, minimumRestMinutes));
  return { badge: copies[0]?.badge, texts: copies.map((copy) => copy.text) };
}
