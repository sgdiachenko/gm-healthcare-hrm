package de.gmhealthcare.hrm.workforce.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

/** Minimal mapped anchor for Hibernate's schema validation; writes stay behind the SQL boundary. */
@Entity
@Table(name = "department")
public class DepartmentEntity {
  @Id
  private UUID id;

  @Column(nullable = false, unique = true, columnDefinition = "text")
  private String code;

  @Column(nullable = false, columnDefinition = "text")
  private String name;

  protected DepartmentEntity() {
  }
}
