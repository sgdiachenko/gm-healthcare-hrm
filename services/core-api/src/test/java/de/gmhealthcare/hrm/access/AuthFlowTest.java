package de.gmhealthcare.hrm.access;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.reset;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import de.gmhealthcare.hrm.access.api.CallerSnapshot;
import de.gmhealthcare.hrm.access.api.AccessService;
import de.gmhealthcare.hrm.access.api.ScopeGuard;
import de.gmhealthcare.hrm.access.web.AccessFilter;
import jakarta.servlet.http.Cookie;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.junit.jupiter.api.extension.ExtendWith;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureMockMvc
@Testcontainers
@ExtendWith(OutputCaptureExtension.class)
@Import(AuthFlowTest.ProbeController.class)
class AuthFlowTest {
    @Container
    static final PostgreSQLContainer<?> database = new PostgreSQLContainer<>("postgres:19.0-alpine3.23")
            .withDatabaseName("hrm")
            .withUsername("hrm_runtime")
            .withPassword("synthetic-test-only");

    @DynamicPropertySource
    static void databaseProperties(DynamicPropertyRegistry properties) {
        properties.add("spring.datasource.url", database::getJdbcUrl);
        properties.add("spring.datasource.username", database::getUsername);
        properties.add("spring.datasource.password", database::getPassword);
        properties.add("spring.flyway.url", database::getJdbcUrl);
        properties.add("spring.flyway.user", database::getUsername);
        properties.add("spring.flyway.password", database::getPassword);
        properties.add("spring.flyway.locations", () -> "classpath:db/migration,classpath:db/seed");
    }

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @MockitoSpyBean AccessService access;
    @Value("${local.server.port}") int port;

    private URI api(String path) { return URI.create("http://127.0.0.1:" + port + "/api/v1/" + path); }

    private URI raw(String path) { return URI.create("http://127.0.0.1:" + port + path); }

    private record LiveClient(HttpClient http, CookieManager cookies) {
        String csrf() {
            return cookies.getCookieStore().getCookies().stream()
                    .filter(cookie -> cookie.getName().equals("XSRF-TOKEN"))
                    .map(HttpCookie::getValue).findFirst().orElseThrow();
        }
    }

    private LiveClient loginAs(String username) throws Exception {
        CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
        assertThat(http.send(HttpRequest.newBuilder(api("auth/csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(204);
        assertThat(http.send(HttpRequest.newBuilder(api("auth/login"))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("X-XSRF-TOKEN", new LiveClient(http, cookies).csrf())
                .POST(HttpRequest.BodyPublishers.ofString("username=" + username + "&password=demo-pass-2026"))
                .build(), HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(204);
        assertThat(http.send(HttpRequest.newBuilder(api("auth/csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(204);
        return new LiveClient(http, cookies);
    }

    private Map<String, Object> assertProblem(HttpResponse<String> response, int status, String code) {
        assertThat(response.statusCode()).isEqualTo(status);
        assertThat(response.headers().firstValue("Content-Type")).hasValueSatisfying(v ->
                assertThat(v).startsWith("application/problem+json"));
        assertThat(response.headers().firstValue("Cache-Control")).hasValueSatisfying(v ->
                assertThat(v).contains("no-store"));
        assertThat(response.headers().firstValue("WWW-Authenticate")).isEmpty();
        assertThat(response.headers().firstValue("Access-Control-Allow-Origin")).isEmpty();
        assertThat(response.headers().allValues("Set-Cookie"))
                .noneMatch(value -> value.startsWith("JSESSIONID="));
        Map<String, Object> problem = new ObjectMapper().readValue(response.body(), Map.class);
        assertThat(problem.keySet()).isEqualTo(Set.of("type", "title", "status", "detail", "code", "traceId"));
        assertThat(problem.get("type")).isEqualTo("about:blank");
        assertThat(problem.get("status")).isEqualTo(status);
        assertThat(problem.get("code")).isEqualTo(code);
        assertThat(problem.get("traceId").toString()).matches("[0-9a-f]{32}");
        assertThat(response.body()).doesNotContain("sensitive-marker", "SQLException", "division by zero", "instance");
        return problem;
    }

    /** Test-only domain edge: proves the production scope guard over real HTTP. */
    @RestController
    static class ProbeController {
        private final JdbcTemplate jdbc;

        ProbeController(JdbcTemplate jdbc) { this.jdbc = jdbc; }

        @GetMapping("/api/v1/probe/departments/{departmentId}")
        Map<String, String> read(@PathVariable UUID departmentId,
                                 @RequestAttribute(AccessFilter.CALLER) CallerSnapshot caller) {
            ScopeGuard.requireRead(caller, departmentId);
            Integer count = jdbc.queryForObject("SELECT count(*) FROM department WHERE id = ?", Integer.class, departmentId);
            if (count == null || count == 0) throw new ScopeGuard.ScopeNotFoundException();
            return Map.of("departmentId", departmentId.toString());
        }

        @PostMapping("/api/v1/probe/departments/{departmentId}")
        Map<String, String> write(@PathVariable UUID departmentId,
                                  @RequestAttribute(AccessFilter.CALLER) CallerSnapshot caller,
                                  @RequestBody(required = false) Map<String, Object> body) {
            ScopeGuard.requireWrite(caller, departmentId);
            return Map.of("departmentId", departmentId.toString());
        }

        @GetMapping("/api/v1/probe/fault/{kind}")
        void fault(@PathVariable String kind) {
            switch (kind) {
                case "runtime" -> throw new IllegalStateException("sensitive-marker");
                case "sql500" -> jdbc.queryForObject("SELECT 1 / 0", Integer.class);
                case "sql503" -> jdbc.execute("DO $$ BEGIN RAISE SQLSTATE '57P03' USING MESSAGE='sensitive-marker'; END $$");
                default -> throw new ScopeGuard.ScopeNotFoundException();
            }
        }

        @PostMapping("/api/v1/probe/body")
        void body(@RequestBody Map<String, Object> body) {}
    }

    @Test
    void liveScopeAndRoleDenialsUseDistinctClosedProblems() throws Exception {
        String icu = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
        String other = "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e";
        String absent = "88888888-8888-4888-8888-888888888888";
        LiveClient staffing = loginAs("mara");
        HttpResponse<String> allowed = staffing.http().send(HttpRequest.newBuilder(api("probe/departments/" + icu))
                .GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(allowed.statusCode()).isEqualTo(200);
        HttpResponse<String> outside = staffing.http().send(HttpRequest.newBuilder(api("probe/departments/" + other))
                .GET().build(), HttpResponse.BodyHandlers.ofString());
        HttpResponse<String> unknown = staffing.http().send(HttpRequest.newBuilder(api("probe/departments/" + absent))
                .GET().build(), HttpResponse.BodyHandlers.ofString());
        Map<String, Object> outProblem = assertProblem(outside, 404, "RESOURCE_NOT_FOUND");
        Map<String, Object> unknownProblem = assertProblem(unknown, 404, "RESOURCE_NOT_FOUND");
        outProblem.remove("traceId");
        unknownProblem.remove("traceId");
        assertThat(outProblem).isEqualTo(unknownProblem);
        assertThat(outside.headers().allValues("Set-Cookie")).isEmpty();
        HttpResponse<String> outsideWrite = staffing.http().send(HttpRequest.newBuilder(api("probe/departments/" + other))
                .header("X-XSRF-TOKEN", staffing.csrf()).POST(HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
        assertProblem(outsideWrite, 404, "RESOURCE_NOT_FOUND");

        LiveClient manager = loginAs("timo");
        assertThat(manager.http().send(HttpRequest.newBuilder(api("probe/departments/" + icu))
                .GET().build(), HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(200);
        HttpResponse<String> roleDenied = manager.http().send(HttpRequest.newBuilder(api("probe/departments/" + icu))
                .header("X-XSRF-TOKEN", manager.csrf()).POST(HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
        assertProblem(roleDenied, 403, "ACCESS_DENIED");
        assertThat(roleDenied.headers().allValues("Set-Cookie")).isEmpty();
        HttpResponse<String> malformedForWrongRole = manager.http().send(
                HttpRequest.newBuilder(api("probe/departments/not-a-uuid"))
                        .header("Content-Type", "application/json")
                        .header("X-XSRF-TOKEN", manager.csrf())
                        .POST(HttpRequest.BodyPublishers.ofString("{"))
                        .build(), HttpResponse.BodyHandlers.ofString());
        Map<String, Object> roleProblem = assertProblem(roleDenied, 403, "ACCESS_DENIED");
        Map<String, Object> malformedProblem = assertProblem(malformedForWrongRole, 403, "ACCESS_DENIED");
        roleProblem.remove("traceId");
        malformedProblem.remove("traceId");
        assertThat(malformedProblem).isEqualTo(roleProblem);
        HttpResponse<String> csrfDenied = manager.http().send(HttpRequest.newBuilder(api("probe/departments/" + icu))
                .POST(HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.ofString());
        assertProblem(csrfDenied, 403, "CSRF_INVALID");
        assertThat(csrfDenied.headers().allValues("Set-Cookie"))
                .allMatch(value -> value.startsWith("XSRF-TOKEN="));
    }

    /** Shift coverage ledger F11: the filter matches the decoded path that Spring MVC routes. */
    @Test
    void liveAccessFilterMatchesPercentEncodedPathsAfterDecoding() throws Exception {
        String icu = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
        String encodedPrefix = "/%61pi/v1/probe/departments/" + icu;
        String encodedVersion = "/api/%761/probe/departments/" + icu;
        for (String path : List.of(encodedPrefix, encodedVersion)) {
            HttpResponse<String> anonymous = HttpClient.newHttpClient().send(HttpRequest.newBuilder(raw(path))
                    .GET().build(), HttpResponse.BodyHandlers.ofString());
            assertProblem(anonymous, 401, "AUTHENTICATION_REQUIRED");
        }
        LiveClient staffing = loginAs("mara");
        HttpResponse<String> allowed = staffing.http().send(HttpRequest.newBuilder(raw(encodedPrefix))
                .GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(allowed.statusCode()).isEqualTo(200);
        LiveClient manager = loginAs("timo");
        HttpResponse<String> roleDenied = manager.http().send(HttpRequest.newBuilder(raw(encodedPrefix))
                .header("X-XSRF-TOKEN", manager.csrf()).POST(HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
        assertProblem(roleDenied, 403, "ACCESS_DENIED");
        HttpResponse<String> encodedPublic = HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(raw("/api/v1/auth/%63srf")).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(encodedPublic.statusCode()).isEqualTo(204);
        for (String path : List.of("/api/v1", "/api/v1/auth/csrf/")) {
            HttpResponse<String> edge = HttpClient.newHttpClient().send(HttpRequest.newBuilder(raw(path))
                    .GET().build(), HttpResponse.BodyHandlers.ofString());
            assertProblem(edge, 401, "AUTHENTICATION_REQUIRED");
        }
    }

    @Test
    void liveMvcAndDatabaseFaultsHaveClosedNonLeakingBodies(CapturedOutput output) throws Exception {
        LiveClient user = loginAs("mara");
        for (String kind : List.of("runtime", "sql500", "sql503")) {
            HttpResponse<String> response = user.http().send(HttpRequest.newBuilder(api("probe/fault/" + kind))
                    .header("traceparent", "00-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa-bbbbbbbbbbbbbbbb-01")
                    .GET().build(), HttpResponse.BodyHandlers.ofString());
            boolean temporary = kind.equals("sql503");
            assertProblem(response, temporary ? 503 : 500,
                    temporary ? "SERVICE_TEMPORARILY_UNAVAILABLE" : "INTERNAL_ERROR");
            assertThat(response.body()).doesNotContain("aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
            assertThat(response.headers().firstValue("Retry-After")).isEmpty();
        }
        HttpResponse<String> missing = user.http().send(HttpRequest.newBuilder(api("probe/unknown"))
                .GET().build(), HttpResponse.BodyHandlers.ofString());
        assertProblem(missing, 404, "RESOURCE_NOT_FOUND");
        assertThat(missing.headers().allValues("Set-Cookie")).isEmpty();
        HttpResponse<String> wrongMethod = user.http().send(HttpRequest.newBuilder(api("probe/body"))
                .GET().build(), HttpResponse.BodyHandlers.ofString());
        assertProblem(wrongMethod, 405, "VALIDATION_FAILED");
        HttpResponse<String> malformed = user.http().send(HttpRequest.newBuilder(api("probe/body"))
                .header("Content-Type", "application/json")
                .header("X-XSRF-TOKEN", user.csrf())
                .POST(HttpRequest.BodyPublishers.ofString("{"))
                .build(), HttpResponse.BodyHandlers.ofString());
        assertProblem(malformed, 400, "VALIDATION_FAILED");
        HttpResponse<String> preflight = HttpClient.newHttpClient().send(HttpRequest.newBuilder(api("auth/login"))
                .header("Origin", "https://foreign.example")
                .header("Access-Control-Request-Method", "POST")
                .header("Access-Control-Request-Headers", "x-xsrf-token")
                .method("OPTIONS", HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(preflight.headers().map().keySet()).noneMatch(name -> name.startsWith("access-control-allow-"));
        assertThat(output.getAll()).doesNotContain("sensitive-marker", "division by zero", "PSQLException");
        assertThat(output.getAll().split("request_failure", -1).length - 1).isEqualTo(3);
    }

    @Test
    void liveLoginAndSecuritySnapshotDatabaseFailuresUseStaticProblem(CapturedOutput output) throws Exception {
        LiveClient existing = loginAs("mara");
        CookieManager freshCookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        HttpClient fresh = HttpClient.newBuilder().cookieHandler(freshCookies).build();
        assertThat(fresh.send(HttpRequest.newBuilder(api("auth/csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(204);
        String freshToken = new LiveClient(fresh, freshCookies).csrf();
        jdbc.execute("ALTER TABLE app_user RENAME TO app_user_fault_probe");
        try {
            HttpResponse<String> queryOnly = fresh.send(HttpRequest.newBuilder(api(
                            "auth/login?username=mara&password=demo-pass-2026"))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .header("X-XSRF-TOKEN", freshToken)
                    .POST(HttpRequest.BodyPublishers.noBody()).build(), HttpResponse.BodyHandlers.ofString());
            assertProblem(queryOnly, 401, "AUTHENTICATION_FAILED");
            HttpResponse<String> wrongContentType = fresh.send(HttpRequest.newBuilder(api("auth/login"))
                    .header("Content-Type", "text/plain")
                    .header("X-XSRF-TOKEN", freshToken)
                    .POST(HttpRequest.BodyPublishers.ofString("username=mara&password=demo-pass-2026"))
                    .build(), HttpResponse.BodyHandlers.ofString());
            assertProblem(wrongContentType, 401, "AUTHENTICATION_FAILED");
            HttpResponse<String> loginFailure = fresh.send(HttpRequest.newBuilder(api("auth/login"))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .header("X-XSRF-TOKEN", freshToken)
                    .POST(HttpRequest.BodyPublishers.ofString("username=mara&password=demo-pass-2026"))
                    .build(), HttpResponse.BodyHandlers.ofString());
            Map<String, Object> loginProblem = assertProblem(loginFailure, 500, "INTERNAL_ERROR");
            assertThat(loginFailure.headers().allValues("Set-Cookie")).isEmpty();
            HttpResponse<String> snapshotFailure = existing.http().send(HttpRequest.newBuilder(api("auth/session"))
                    .GET().build(), HttpResponse.BodyHandlers.ofString());
            Map<String, Object> snapshotProblem = assertProblem(snapshotFailure, 500, "INTERNAL_ERROR");
            loginProblem.remove("traceId");
            snapshotProblem.remove("traceId");
            assertThat(loginProblem).isEqualTo(snapshotProblem);
            assertThat(snapshotFailure.body()).doesNotContain("app_user", "app_user_fault_probe");
        } finally {
            jdbc.execute("ALTER TABLE app_user_fault_probe RENAME TO app_user");
        }
        assertThat(output.getAll()).doesNotContain("app_user_fault_probe", "app_user does not exist", "PSQLException");
        assertThat(output.getAll().split("request_failure", -1).length - 1).isEqualTo(2);
    }

    @Test
    void nonDatabaseCredentialLookupFailureIsConcealedAsOrdinary401() throws Exception {
        CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        HttpClient http = HttpClient.newBuilder().cookieHandler(cookies).build();
        assertThat(http.send(HttpRequest.newBuilder(api("auth/csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(204);
        String csrf = new LiveClient(http, cookies).csrf();
        HttpResponse<String> wrongPassword = http.send(HttpRequest.newBuilder(api("auth/login"))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("X-XSRF-TOKEN", csrf)
                .POST(HttpRequest.BodyPublishers.ofString("username=mara&password=wrong"))
                .build(), HttpResponse.BodyHandlers.ofString());
        try {
            doThrow(new IllegalStateException("sensitive-marker"))
                    .when(access).lookupCredentials("mara");
            HttpResponse<String> failedMapping = http.send(HttpRequest.newBuilder(api("auth/login"))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .header("X-XSRF-TOKEN", csrf)
                    .POST(HttpRequest.BodyPublishers.ofString("username=mara&password=demo-pass-2026"))
                    .build(), HttpResponse.BodyHandlers.ofString());
            Map<String, Object> ordinary = assertProblem(wrongPassword, 401, "AUTHENTICATION_FAILED");
            Map<String, Object> exceptional = assertProblem(failedMapping, 401, "AUTHENTICATION_FAILED");
            ordinary.remove("traceId");
            exceptional.remove("traceId");
            assertThat(exceptional).isEqualTo(ordinary);
            assertThat(failedMapping.headers().map().keySet()).isEqualTo(wrongPassword.headers().map().keySet());
            assertThat(failedMapping.headers().allValues("Set-Cookie")).isEmpty();
        } finally {
            reset(access);
        }
    }

    @Test
    void liveHttpIssuesAndRevokesSessionCookie() throws Exception {
        CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        HttpClient client = HttpClient.newBuilder().cookieHandler(cookies).build();
        URI base = URI.create("http://127.0.0.1:" + port + "/api/v1/auth/");
        HttpResponse<String> bootstrap = client.send(HttpRequest.newBuilder(base.resolve("csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(bootstrap.statusCode()).isEqualTo(204);
        assertThat(bootstrap.headers().firstValue("Cache-Control")).hasValueSatisfying(v -> assertThat(v).contains("no-store"));
        assertThat(bootstrap.headers().allValues("Set-Cookie"))
                .anyMatch(value -> value.startsWith("XSRF-TOKEN=") && value.contains("SameSite=Lax")
                        && !value.contains("HttpOnly"));
        String token = cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals("XSRF-TOKEN"))
                .map(HttpCookie::getValue).findFirst().orElseThrow();
        HttpResponse<String> login = client.send(HttpRequest.newBuilder(base.resolve("login"))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("X-XSRF-TOKEN", token)
                .POST(HttpRequest.BodyPublishers.ofString("username=mara&password=demo-pass-2026")).build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(login.statusCode()).isEqualTo(204);
        String sessionId = cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals("JSESSIONID"))
                .map(HttpCookie::getValue).findFirst().orElseThrow();
        assertThat(login.headers().allValues("Set-Cookie"))
                .anyMatch(value -> value.startsWith("JSESSIONID=") && value.contains("HttpOnly")
                        && value.contains("SameSite=Lax"));
        HttpResponse<String> session = client.send(HttpRequest.newBuilder(base.resolve("session")).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(session.statusCode()).isEqualTo(200);
        assertThat(session.body()).contains("d5000000-0000-4000-8000-000000000001");
        assertThat(client.send(HttpRequest.newBuilder(base.resolve("csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(204);
        String loginAgainToken = cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals("XSRF-TOKEN"))
                .map(HttpCookie::getValue).findFirst().orElseThrow();
        HttpResponse<String> loginAgain = client.send(HttpRequest.newBuilder(base.resolve("login"))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .header("X-XSRF-TOKEN", loginAgainToken)
                .POST(HttpRequest.BodyPublishers.ofString("username=mara&password=demo-pass-2026")).build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(loginAgain.statusCode()).isEqualTo(204);
        String rotatedSessionId = cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals("JSESSIONID"))
                .map(HttpCookie::getValue).findFirst().orElseThrow();
        assertThat(rotatedSessionId).isNotEqualTo(sessionId);
        assertThat(HttpClient.newHttpClient().send(HttpRequest.newBuilder(base.resolve("session"))
                .header("Cookie", "JSESSIONID=" + sessionId).GET().build(),
                HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(401);
        assertThat(client.send(HttpRequest.newBuilder(base.resolve("csrf")).GET().build(),
                HttpResponse.BodyHandlers.ofString()).statusCode()).isEqualTo(204);
        String refreshedToken = cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals("XSRF-TOKEN"))
                .map(HttpCookie::getValue).findFirst().orElseThrow();
        HttpResponse<String> oldSessionAfterLogout = client.send(HttpRequest.newBuilder(base.resolve("logout"))
                .header("X-XSRF-TOKEN", refreshedToken).POST(HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(oldSessionAfterLogout.statusCode()).isEqualTo(204);
        HttpResponse<String> denied = HttpClient.newHttpClient().send(HttpRequest.newBuilder(base.resolve("session"))
                .header("Cookie", "JSESSIONID=" + rotatedSessionId).GET().build(), HttpResponse.BodyHandlers.ofString());
        assertThat(denied.statusCode()).isEqualTo(401);
        assertThat(denied.body()).contains("AUTHENTICATION_REQUIRED").doesNotContain("instance");
        assertThat(denied.headers().allValues("Set-Cookie")).isEmpty();
        HttpResponse<String> csrfRejected = HttpClient.newHttpClient().send(
                HttpRequest.newBuilder(base.resolve("logout"))
                        .POST(HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(csrfRejected.statusCode()).isEqualTo(403);
        List<Map<String, Object>> captures = List.of(
                capture("getCsrfToken", bootstrap), capture("login", login),
                capture("getSession", session), capture("logout", oldSessionAfterLogout),
                capture("getSession", denied), capture("logout", csrfRejected));
        Path output = Path.of("target/live-auth-responses.json");
        Files.createDirectories(output.getParent());
        Files.writeString(output, new ObjectMapper().writeValueAsString(captures));
    }

    private static Map<String, Object> capture(String operationId, HttpResponse<String> response) {
        return Map.of(
                "operationId", operationId,
                "status", response.statusCode(),
                "contentType", response.headers().firstValue("Content-Type").orElse(""),
                "cacheControl", response.headers().firstValue("Cache-Control").orElse(""),
                "dataSource", response.headers().firstValue("X-HRM-Data-Source").orElse(""),
                "location", response.headers().firstValue("Location").orElse(""),
                "body", response.body());
    }

    @Test
    void csrfLoginSessionLogoutAndSessionInvalidation() throws Exception {
        MvcResult bootstrap = mvc.perform(get("/api/v1/auth/csrf"))
                .andExpect(status().isNoContent()).andReturn();
        Cookie csrf = bootstrap.getResponse().getCookie("XSRF-TOKEN");
        assertThat(csrf).isNotNull();
        assertThat(csrf.isHttpOnly()).isFalse();
        assertThat(bootstrap.getResponse().getHeader("Cache-Control")).contains("no-store");

        MvcResult login = mvc.perform(post("/api/v1/auth/login")
                        .cookie(csrf).header("X-XSRF-TOKEN", csrf.getValue())
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .content("username=mara&password=demo-pass-2026"))
                .andExpect(status().isNoContent()).andReturn();
        MockHttpSession session = (MockHttpSession) login.getRequest().getSession(false);
        assertThat(session).isNotNull();

        mvc.perform(get("/api/v1/auth/session").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value("d5000000-0000-4000-8000-000000000001"))
                .andExpect(jsonPath("$.roles[0]").value("STAFFING_MANAGER"));

        MvcResult refreshed = mvc.perform(get("/api/v1/auth/csrf").session(session))
                .andExpect(status().isNoContent()).andReturn();
        Cookie nextCsrf = refreshed.getResponse().getCookie("XSRF-TOKEN");
        assertThat(nextCsrf).isNotNull();
        mvc.perform(post("/api/v1/auth/logout").session(session)
                        .cookie(nextCsrf).header("X-XSRF-TOKEN", nextCsrf.getValue()))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/auth/session").session(session))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("AUTHENTICATION_REQUIRED"));
    }

    @Test
    void csrfPrecedesAuthenticationAndCredentialFailuresAreClosed() throws Exception {
        mvc.perform(post("/api/v1/auth/login").param("username", "mara")
                        .param("password", "demo-pass-2026"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CSRF_INVALID"))
                .andExpect(jsonPath("$.instance").doesNotExist());

        Cookie csrf = mvc.perform(get("/api/v1/auth/csrf")).andReturn()
                .getResponse().getCookie("XSRF-TOKEN");
        MvcResult unknown = mvc.perform(post("/api/v1/auth/login").cookie(csrf)
                        .header("X-XSRF-TOKEN", csrf.getValue())
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .content("username=unknown&password=wrong"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("AUTHENTICATION_FAILED"))
                .andExpect(jsonPath("$.traceId").isString()).andReturn();
        MvcResult disabled = mvc.perform(post("/api/v1/auth/login").cookie(csrf)
                        .header("X-XSRF-TOKEN", csrf.getValue())
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .content("username=ida&password=demo-pass-2026"))
                .andExpect(status().isUnauthorized()).andReturn();
        assertThat(unknown.getResponse().getContentAsString().replaceAll("\"traceId\":\"[0-9a-f]{32}\"", "\"traceId\":\"<redacted>\""))
                .isEqualTo(disabled.getResponse().getContentAsString().replaceAll("\"traceId\":\"[0-9a-f]{32}\"", "\"traceId\":\"<redacted>\""));
        assertThat(unknown.getResponse().getHeader("Set-Cookie")).isNull();
    }

    @Test
    void disabledUserLosesAccessOnNextRequest() throws Exception {
        Cookie csrf = mvc.perform(get("/api/v1/auth/csrf")).andReturn()
                .getResponse().getCookie("XSRF-TOKEN");
        MvcResult login = mvc.perform(post("/api/v1/auth/login")
                        .cookie(csrf).header("X-XSRF-TOKEN", csrf.getValue())
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .content("username=mara&password=demo-pass-2026"))
                .andExpect(status().isNoContent()).andReturn();
        MockHttpSession session = (MockHttpSession) login.getRequest().getSession(false);
        try {
            jdbc.update("UPDATE app_user SET enabled = false WHERE username = ?", "mara");
            mvc.perform(get("/api/v1/auth/session").session(session))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("AUTHENTICATION_REQUIRED"));
        } finally {
            jdbc.update("UPDATE app_user SET enabled = true WHERE username = ?", "mara");
        }
    }
}
