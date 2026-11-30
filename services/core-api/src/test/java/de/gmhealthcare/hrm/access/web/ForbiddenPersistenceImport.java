package de.gmhealthcare.hrm.access.web;

import de.gmhealthcare.hrm.access.persistence.AccessStore;

/** Negative control for the web-to-persistence architecture rule. */
public final class ForbiddenPersistenceImport {
    private AccessStore store;
}
