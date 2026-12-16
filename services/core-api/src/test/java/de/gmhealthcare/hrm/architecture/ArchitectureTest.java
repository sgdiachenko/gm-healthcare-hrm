package de.gmhealthcare.hrm.architecture;

import static com.tngtech.archunit.core.domain.JavaCall.Predicates.target;
import static com.tngtech.archunit.core.domain.properties.HasName.AndFullName.Predicates.fullNameMatching;
import static com.tngtech.archunit.core.domain.properties.HasName.Predicates.nameMatching;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noMethods;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.library.dependencies.SlicesRuleDefinition;
import de.gmhealthcare.hrm.architecture.fixtures.AssignmentConfirmationSecondRule;
import de.gmhealthcare.hrm.architecture.fixtures.ForbiddenUnscopedCaller;
import de.gmhealthcare.hrm.architecture.fixtures.domain.ForbiddenDomainDependency;
import de.gmhealthcare.hrm.access.web.ForbiddenPersistenceImport;
import de.gmhealthcare.hrm.shared.PermittedDepartments;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.annotation.Transactional;

class ArchitectureTest {
  /** The scheduling rules and their input types stay usable by confirmation and the solver (SPEC-04-AC-33). */
  private static final ArchRule DOMAIN_IS_PLAIN_JAVA = noClasses()
      .that().resideInAnyPackage("..domain..", "..scheduling.api..", "..shared.time..")
      .should().dependOnClassesThat().resideInAnyPackage(
          "org.springframework..", "jakarta..", "java.sql..", "com.fasterxml..", "tools.jackson..");

  private static final ArchRule WEB_CALLS_NO_UNSCOPED_READ = noClasses()
      .that().resideInAPackage("..web..")
      .should().callMethodWhere(target(nameMatching(".*Unscoped")));

  /**
   * The allow-list of SPEC-01-AC-257: candidate listing, and the transaction of manual confirmation for the shift and
   * employee that its scoped lookups found. A new caller is added here on purpose.
   */
  private static final ArchRule ONLY_ALLOWED_CLASSES_CALL_UNSCOPED_READS = noClasses()
      .that().doNotHaveFullyQualifiedName("de.gmhealthcare.hrm.scheduling.application.CoverageReadService")
      .and().doNotHaveFullyQualifiedName("de.gmhealthcare.hrm.scheduling.application.AssignmentConfirmationTransaction")
      .should().callMethodWhere(target(nameMatching(".*Unscoped")));

  /** SPEC-05-AC-4: the write path evaluates eligibility only through the shared evaluator (ADR-0002 section 3). */
  private static final ArchRule WRITE_PATH_HAS_NO_SECOND_ELIGIBILITY_RULE = noClasses()
      .that().haveSimpleNameStartingWith("AssignmentConfirmation")
      .should().dependOnClassesThat().haveFullyQualifiedName("de.gmhealthcare.hrm.scheduling.domain.EligibilityRules")
      .orShould().dependOnClassesThat().haveFullyQualifiedName("de.gmhealthcare.hrm.scheduling.domain.WorkloadRules")
      .orShould().dependOnClassesThat().haveFullyQualifiedName("de.gmhealthcare.hrm.scheduling.domain.CoverageRules")
      .orShould().callMethodWhere(target(fullNameMatching(
          "de\\.gmhealthcare\\.hrm\\.shared\\.time\\.TimeRange\\.(overlaps|minutes)\\(.*")));

  /** Only the audit module references its persistence type (SPEC-01-AC-188). */
  private static final ArchRule ONLY_AUDIT_TOUCHES_AUDIT_PERSISTENCE = noClasses()
      .that().resideOutsideOfPackage("..audit..")
      .should().dependOnClassesThat().resideInAPackage("..audit.persistence..");

  /** Only Scheduling and Workforce itself call the employee lock operation (SPEC-01-AC-127). */
  private static final ArchRule ONLY_SCHEDULING_LOCKS_EMPLOYEES = noClasses()
      .that().resideOutsideOfPackages("..scheduling..", "..workforce..")
      .should().callMethodWhere(target(fullNameMatching(".*WorkforceLocks\\.lockEmployees\\(.*")));

  /** The boundary opens no transaction, so a call into the transactional service crosses the proxy (AC-232). */
  private static final ArchRule BOUNDARY_IS_NOT_TRANSACTIONAL = noClasses()
      .that().haveSimpleName("AssignmentConfirmation")
      .should().beAnnotatedWith(Transactional.class);
  private static final ArchRule BOUNDARY_METHODS_ARE_NOT_TRANSACTIONAL = noMethods()
      .that().areDeclaredInClassesThat().haveSimpleName("AssignmentConfirmation")
      .should().beAnnotatedWith(Transactional.class);

  /** SPEC-06-AC-45 area: the removal boundary opens no transaction either. */
  private static final ArchRule REMOVAL_BOUNDARY_IS_NOT_TRANSACTIONAL = noClasses()
      .that().haveSimpleName("AssignmentRemoval")
      .should().beAnnotatedWith(Transactional.class);
  private static final ArchRule REMOVAL_BOUNDARY_METHODS_ARE_NOT_TRANSACTIONAL = noMethods()
      .that().areDeclaredInClassesThat().haveSimpleName("AssignmentRemoval")
      .should().beAnnotatedWith(Transactional.class);

  /** A controller maps typed outcomes and uses no persistence or transaction type (SPEC-01-AC-233). */
  private static final ArchRule WEB_USES_NO_PERSISTENCE_OR_TRANSACTION = noClasses()
      .that().resideInAnyPackage("..scheduling.web..", "..workforce.web..")
      .should().dependOnClassesThat().resideInAnyPackage("..persistence..", "org.springframework.transaction..",
          "org.springframework.jdbc..", "jakarta.persistence..");

  private static final ArchRule ONLY_ACCESS_GRANTS_DEPARTMENTS = noClasses()
      .that().resideOutsideOfPackage("..access..")
      .should().callConstructor(PermittedDepartments.class, Set.class);

  private static final ArchRule ACCESS_WEB_DOES_NOT_USE_PERSISTENCE = noClasses()
      .that().resideInAPackage("..access.web..")
      .should().dependOnClassesThat().resideInAPackage("..access.persistence..");

  @Test
  void productionDomainHasNoFrameworkDependencies() {
    DOMAIN_IS_PLAIN_JAVA.check(new ClassFileImporter()
        .withImportOption(new ImportOption.DoNotIncludeTests())
        .importPackages("de.gmhealthcare.hrm"));
  }

  @Test
  void boundedContextsHaveNoCycles() {
    SlicesRuleDefinition.slices()
        .matching("de.gmhealthcare.hrm.(*)..")
        .should().beFreeOfCycles()
        .check(new ClassFileImporter()
            .withImportOption(new ImportOption.DoNotIncludeTests())
            .importPackages("de.gmhealthcare.hrm"));
  }

  @Test
  void negativeControlRejectsFrameworkInDomain() {
    assertThrows(AssertionError.class, () -> DOMAIN_IS_PLAIN_JAVA.check(
        new ClassFileImporter().importClasses(ForbiddenDomainDependency.class)));
  }

  @Test
  void accessWebUsesApplicationApiOnly() {
    ACCESS_WEB_DOES_NOT_USE_PERSISTENCE.check(new ClassFileImporter()
        .withImportOption(new ImportOption.DoNotIncludeTests())
        .importPackages("de.gmhealthcare.hrm"));
  }

  @Test
  void negativeControlRejectsWebPersistenceImport() {
    assertThrows(AssertionError.class, () -> ACCESS_WEB_DOES_NOT_USE_PERSISTENCE.check(
        new ClassFileImporter().importClasses(ForbiddenPersistenceImport.class)));
  }

  @Test
  void onlyAccessGrantsDepartmentsAndWebCallsNoUnscopedRead() {
    var production = new ClassFileImporter()
        .withImportOption(new ImportOption.DoNotIncludeTests())
        .importPackages("de.gmhealthcare.hrm");
    ONLY_ACCESS_GRANTS_DEPARTMENTS.check(production);
    WEB_CALLS_NO_UNSCOPED_READ.check(production);
    ONLY_ALLOWED_CLASSES_CALL_UNSCOPED_READS.check(production);
  }

  @Test
  void negativeControlRejectsAnUnlistedCallerOfAnUnscopedRead() {
    assertThrows(AssertionError.class, () -> ONLY_ALLOWED_CLASSES_CALL_UNSCOPED_READS.check(
        new ClassFileImporter().importClasses(ForbiddenUnscopedCaller.class)));
  }

  private static com.tngtech.archunit.core.domain.JavaClasses production() {
    return new ClassFileImporter().withImportOption(new ImportOption.DoNotIncludeTests())
        .importPackages("de.gmhealthcare.hrm");
  }

  @Test
  void theWritePathHasNoSecondEligibilityRule() {
    WRITE_PATH_HAS_NO_SECOND_ELIGIBILITY_RULE.check(production());
  }

  @Test
  void negativeControlRejectsASecondOverlapRuleInTheWritePath() {
    assertThrows(AssertionError.class, () -> WRITE_PATH_HAS_NO_SECOND_ELIGIBILITY_RULE.check(
        new ClassFileImporter().importClasses(AssignmentConfirmationSecondRule.class)));
  }

  @Test
  void moduleBoundariesOfTheWritePathHold() {
    ONLY_AUDIT_TOUCHES_AUDIT_PERSISTENCE.check(production());
    ONLY_SCHEDULING_LOCKS_EMPLOYEES.check(production());
    BOUNDARY_IS_NOT_TRANSACTIONAL.check(production());
    BOUNDARY_METHODS_ARE_NOT_TRANSACTIONAL.check(production());
    REMOVAL_BOUNDARY_IS_NOT_TRANSACTIONAL.check(production());
    REMOVAL_BOUNDARY_METHODS_ARE_NOT_TRANSACTIONAL.check(production());
    WEB_USES_NO_PERSISTENCE_OR_TRANSACTION.check(production());
  }

  @Test
  void negativeControlsRejectACallerOutsideSchedulingAndATransactionalBoundary() {
    // The fixture sits outside scheduling and workforce and calls the lock operation.
    assertThrows(AssertionError.class, () -> ONLY_SCHEDULING_LOCKS_EMPLOYEES.check(
        new ClassFileImporter().importClasses(ForbiddenUnscopedCaller.class,
            de.gmhealthcare.hrm.architecture.fixtures.ForbiddenEmployeeLockCaller.class)));
  }
}
