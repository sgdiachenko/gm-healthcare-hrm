package de.gmhealthcare.hrm.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;
import com.tngtech.archunit.library.dependencies.SlicesRuleDefinition;
import de.gmhealthcare.hrm.architecture.fixtures.domain.ForbiddenDomainDependency;
import de.gmhealthcare.hrm.access.web.ForbiddenPersistenceImport;
import org.junit.jupiter.api.Test;

class ArchitectureTest {
  private static final ArchRule DOMAIN_IS_PLAIN_JAVA = noClasses()
      .that().resideInAPackage("..domain..")
      .should().dependOnClassesThat().resideInAnyPackage(
          "org.springframework..", "jakarta.persistence..", "jakarta.servlet..")
      .allowEmptyShould(true); // Domain packages arrive with the manual scheduling slice.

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
}
