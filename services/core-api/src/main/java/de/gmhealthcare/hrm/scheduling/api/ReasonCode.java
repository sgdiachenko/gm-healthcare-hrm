package de.gmhealthcare.hrm.scheduling.api;

/** Why an employee is not eligible for a shift; the names and their order are the contract's. */
public enum ReasonCode {
    INACTIVE,
    ROLE_MISMATCH,
    QUALIFICATION_MISSING,
    QUALIFICATION_EXPIRED,
    AVAILABILITY_MISSING_OR_PARTIAL,
    ABSENCE,
    OVERLAP,
    REST_VIOLATION,
    WORKLOAD_LIMIT
}
