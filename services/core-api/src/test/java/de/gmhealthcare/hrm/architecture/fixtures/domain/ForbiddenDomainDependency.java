package de.gmhealthcare.hrm.architecture.fixtures.domain;

import org.springframework.context.ApplicationContext;

/** Deliberate violation used only by ArchitectureTest's negative control. */
public class ForbiddenDomainDependency {
  ApplicationContext springContext;
}
