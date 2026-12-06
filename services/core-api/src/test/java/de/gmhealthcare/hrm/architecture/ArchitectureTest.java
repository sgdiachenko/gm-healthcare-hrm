package de.gmhealthcare.hrm.architecture;

import static com.tngtech.archunit.core.domain.JavaCall.Predicates.target;
import static com.tngtech.archunit.core.domain.properties.HasName.Predicates.nameMatching;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.library.dependencies.SlicesRuleDefinition;
import de.gmhealthcare.hrm.architecture.fixtures.ForbiddenUnscopedCaller;
import de.gmhealthcare.hrm.architecture.fixtures.domain.ForbiddenDomainDependency;
import de.gmhealthcare.hrm.access.web.ForbiddenPersistenceImport;
import de.gmhealthcare.hrm.shared.PermittedDepartments;
import java.util.Set;
import org.junit.jupiter.api.Test;

class ArchitectureTest {
  /** The scheduling rules and their input types stay usable by confirmation and the solver (SPEC-04-AC-33). */
  private static final ArchRule DOMAIN_IS_PLAIN_JAVA = noClasses()
      .that().resideInAnyPackage("..domain..", "..scheduling.api..", "..shared.time..")
      .should().dependOnClassesThat().resideInAnyPackage(
          "org.springframework..", "jakarta..", "java.sql..", "com.fasterxml..", "tools.jackson..");

  private static final ArchRule WEB_CALLS_NO_UNSCOPED_READ = noClasses()
      .that().resideInAPackage("..web..")
      .should().callMethodWhere(target(nameMatching(".*Unscoped")));

  /** Today's one caller of the allow-list is candidate listing (SPEC-01-AC-257); a new caller is added here on purpose. */
  private static final ArchRule ONLY_ALLOWED_CLASSES_CALL_UNSCOPED_READS = noClasses()
      .that().doNotHaveFullyQualifiedName("de.gmhealthcare.hrm.scheduling.application.CoverageReadService")
      .should().callMethodWhere(target(nameMatching(".*Unscoped")));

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
}
