package de.gmhealthcare.hrm.access;

import static org.junit.jupiter.api.Assertions.*;

import de.gmhealthcare.hrm.shared.web.ProblemWriter;
import java.sql.SQLException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class ProblemWriterTest {
  @Test
  void transientSqlStateMapsToClosed503() throws Exception {
    var response = new MockHttpServletResponse();
    new ProblemWriter().failure(new MockHttpServletRequest(), response,
        new RuntimeException("secret employee data", new SQLException("db credentials", "08006")));
    assertEquals(503, response.getStatus());
    assertTrue(response.getContentAsString().contains("SERVICE_TEMPORARILY_UNAVAILABLE"));
    assertFalse(response.getContentAsString().contains("secret employee data"));
    assertFalse(response.getContentAsString().contains("db credentials"));
    assertFalse(response.getContentAsString().contains("instance"));
  }

  @Test
  void nonTransientSqlStateMapsToClosed500() throws Exception {
    var response = new MockHttpServletResponse();
    new ProblemWriter().failure(new MockHttpServletRequest(), response,
        new SQLException("do not expose", "23505"));
    assertEquals(500, response.getStatus());
    assertTrue(response.getContentAsString().contains("INTERNAL_ERROR"));
    assertFalse(response.getContentAsString().contains("do not expose"));
  }
}
