package de.gmhealthcare.hrm.contract;

import com.fasterxml.jackson.annotation.JsonInclude;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.ObjectMapper;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** Test-only HTTP adapter for ADR-0004 decision 8; it is not a production endpoint. */
final class ContractAdapterSpikeTest {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final UUID SHIFT_ID = UUID.fromString("5e000000-0000-4000-8000-000000000001");
    private static final UUID ASSIGNMENT_ID = UUID.fromString("7b0e8f2c-3a51-4d0e-9c1a-2f6b8e4d5a10");

    @Test
    void capturesSpringResponsesForBundledContractValidation() throws Exception {
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new Adapter()).build();
        List<Map<String, Object>> captures = new ArrayList<>();
        capture(captures, "listDepartments", mvc.perform(get("/api/v1/departments")).andReturn());
        capture(captures, "confirmAssignment", mvc.perform(post("/api/v1/shifts/{shiftId}/assignments", SHIFT_ID)
                .param("scenario", "created")).andReturn());
        capture(captures, "confirmAssignment", mvc.perform(post("/api/v1/shifts/{shiftId}/assignments", SHIFT_ID)
                .param("scenario", "replay")).andReturn());
        capture(captures, "confirmAssignment", mvc.perform(post("/api/v1/shifts/{shiftId}/assignments", SHIFT_ID)
                .param("scenario", "conflict")).andReturn());

        String problem = captures.get(3).get("body").toString();
        assertFalse(problem.contains("reasonCodes"), "optional member must be absent, never null");
        assertTrue(captures.get(1).get("location").toString().startsWith("/api/v1/"));
        Path output = Path.of("target/contract-spike-responses.json");
        Files.createDirectories(output.getParent());
        Files.writeString(output, JSON.writeValueAsString(captures));
    }

    private static void capture(List<Map<String, Object>> out, String operationId, MvcResult result) throws Exception {
        var response = result.getResponse();
        String body = response.getContentAsString();
        out.add(Map.of(
                "operationId", operationId,
                "status", response.getStatus(),
                "contentType", response.getContentType() == null ? "" : response.getContentType(),
                "cacheControl", response.getHeader("Cache-Control") == null ? "" : response.getHeader("Cache-Control"),
                "dataSource", response.getHeader("X-HRM-Data-Source") == null ? "" : response.getHeader("X-HRM-Data-Source"),
                "location", response.getHeader("Location") == null ? "" : response.getHeader("Location"),
                "body", body
        ));
    }

    @RestController
    @RequestMapping("/api/v1")
    static final class Adapter {
        private static final String LOCATION = "/api/v1/shifts/" + SHIFT_ID + "/assignments/" + ASSIGNMENT_ID;

        @GetMapping("/departments")
        ResponseEntity<?> departments() {
            return ResponseEntity.ok().cacheControl(org.springframework.http.CacheControl.noStore())
                    .body(List.of(
                            new Department(UUID.fromString("1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e"), "Cardiology"),
                            new Department(UUID.fromString("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d"), "Intensive Care Unit")
                    ));
        }

        @PostMapping("/shifts/{shiftId}/assignments")
        ResponseEntity<?> confirm(@RequestParam String scenario) {
            if (scenario.equals("conflict")) {
                return ResponseEntity.status(409).contentType(MediaType.valueOf("application/problem+json"))
                        .header("Cache-Control", "no-store")
                        .body(new Problem("about:blank", "Conflict", 409,
                                "The shift has changed since it was reviewed. Refresh and confirm again.",
                                "SHIFT_VERSION_CONFLICT", "4bf92f3577b34da6a3ce929d0e0e4736", null));
            }
            int status = scenario.equals("replay") ? 200 : 201;
            return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON)
                    .header("Cache-Control", "no-store").header("Location", LOCATION)
                    .body(new Receipt(ASSIGNMENT_ID, SHIFT_ID,
                            UUID.fromString("a1000000-0000-4000-8000-000000000001"),
                            Instant.parse("2026-11-29T09:15:27.481Z")));
        }
    }

    record Department(UUID id, String name) { }
    record Receipt(UUID assignmentId, UUID shiftId, UUID employeeId, Instant confirmedAt) { }
    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Problem(String type, String title, int status, String detail, String code, String traceId,
                   List<String> reasonCodes) { }
}
