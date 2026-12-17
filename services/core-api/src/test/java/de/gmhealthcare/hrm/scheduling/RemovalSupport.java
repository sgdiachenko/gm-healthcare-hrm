package de.gmhealthcare.hrm.scheduling;

import static de.gmhealthcare.hrm.support.Fixtures.ICU;
import static org.assertj.core.api.Assertions.assertThat;

import de.gmhealthcare.hrm.support.Api;
import java.net.http.HttpResponse;
import java.time.Instant;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** Request builders and answer readers shared by the removal tests (SPEC-06, CR-006). */
final class RemovalSupport {
    static final String RANDOM_ID = "88888888-8888-4888-8888-888888888888";
    static final String WEEK = "?weekStart=2026-12-07";
    /** Every removal answer of the removal tests, for the contract conformance script (written once, `removal-responses.json`). */
    static final Api.Captures CAPTURES = new Api.Captures();

    private RemovalSupport() {}

    static String removalPath(String shift, String assignmentId) {
        return "shifts/" + shift + "/assignments/" + assignmentId + "/removal";
    }

    static String body(String version, String category) {
        String reason = category == null ? "" : ",\"reasonCategory\":\"" + category + "\"";
        return "{\"expectedShiftVersion\":\"" + version + "\"" + reason + "}";
    }

    static HttpResponse<String> remove(Api api, String shift, String assignmentId, String version, String category)
            throws Exception {
        return CAPTURES.add("removeAssignment", api.post(removalPath(shift, assignmentId), body(version, category)));
    }

    static String confirmBody(String assignmentId, String employeeId, String version) {
        return "{\"assignmentId\":\"" + assignmentId + "\",\"employeeId\":\"" + employeeId
                + "\",\"expectedShiftVersion\":\"" + version + "\"}";
    }

    static HttpResponse<String> confirm(Api api, String shift, String assignmentId, String employee, String version)
            throws Exception {
        return api.post("shifts/" + shift + "/assignments", confirmBody(assignmentId, employee, version));
    }

    static JsonNode json(HttpResponse<String> response) throws Exception {
        return Api.JSON.readTree(response.body());
    }

    /** The problem body without its per-request trace ID, for comparing static bodies. */
    static JsonNode withoutTrace(HttpResponse<String> response) throws Exception {
        ObjectNode body = (ObjectNode) json(response);
        assertThat(body.path("traceId").asString()).matches("[0-9a-f]{32}");
        body.remove("traceId");
        return body;
    }

    static void problem(HttpResponse<String> response, int status, String code) throws Exception {
        assertThat(response.statusCode()).as(response.body()).isEqualTo(status);
        assertThat(response.headers().firstValue("Content-Type").orElse("")).startsWith("application/problem+json");
        assertThat(json(response).path("code").asString()).isEqualTo(code);
        assertThat(response.headers().firstValue("Location")).isEmpty();
    }

    static Instant removedAt(HttpResponse<String> response) throws Exception {
        return Instant.parse(json(response).path("removedAt").asString());
    }

    static JsonNode shiftSummary(Api api, String shift) throws Exception {
        for (JsonNode summary : api.read("departments/" + ICU + "/shifts" + WEEK)) {
            if (summary.path("id").asString().equals(shift)) return summary;
        }
        throw new AssertionError("shift not in week");
    }

    static JsonNode candidate(Api api, String shift, String employee) throws Exception {
        for (JsonNode candidate : api.read("shifts/" + shift + "/candidates").path("candidates")) {
            if (candidate.path("employee").path("id").asString().equals(employee)) return candidate;
        }
        throw new AssertionError("employee not in candidates");
    }

    static long plannedMinutes(Api api, String employee, String weekStart) throws Exception {
        for (JsonNode entry : api.read("departments/" + ICU + "/workload?weekStart=" + weekStart).path("employees")) {
            if (entry.path("employeeId").asString().equals(employee)) return entry.path("plannedMinutes").asLong();
        }
        throw new AssertionError("employee not in workload");
    }
}
