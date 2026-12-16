package de.gmhealthcare.hrm.support;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** A signed-in (or anonymous) HTTP client of a running test server. */
public final class Api {
    public static final ObjectMapper JSON = new ObjectMapper();
    private final HttpClient http;
    private final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
    private final int port;

    private Api(int port) {
        this.port = port;
        this.http = HttpClient.newBuilder().cookieHandler(cookies).build();
    }

    public static Api anonymous(int port) {
        return new Api(port);
    }

    /** Signs a user in with the published synthetic demo password. */
    public static Api signedIn(int port, String username) throws Exception {
        Api api = new Api(port);
        assertThat(api.login(username).statusCode()).isEqualTo(204);
        return api;
    }

    /** The answer of a sign-in with the demo password, whatever it is. */
    public static HttpResponse<String> attemptSignIn(int port, String username) throws Exception {
        return new Api(port).login(username);
    }

    private HttpResponse<String> login(String username) throws Exception {
        return http.send(request("auth/login")
                .header("Content-Type", "application/x-www-form-urlencoded").header("X-XSRF-TOKEN", csrfToken())
                .POST(HttpRequest.BodyPublishers.ofString("username=" + username + "&password=demo-pass-2026"))
                .build(), HttpResponse.BodyHandlers.ofString());
    }

    public HttpResponse<String> get(String path) throws Exception {
        return http.send(request(path).GET().build(), HttpResponse.BodyHandlers.ofString());
    }

    /** A POST that carries a valid CSRF token and an empty JSON body. */
    public HttpResponse<String> post(String path) throws Exception {
        get("auth/csrf");
        String token = cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals("XSRF-TOKEN")).map(HttpCookie::getValue)
                .findFirst().orElseThrow();
        return http.send(request(path).header("Content-Type", "application/json").header("X-XSRF-TOKEN", token)
                .POST(HttpRequest.BodyPublishers.ofString("{}")).build(), HttpResponse.BodyHandlers.ofString());
    }

    /** A POST with a valid CSRF token and the given JSON body, to a path below {@code /api/v1/}. */
    public HttpResponse<String> post(String path, String json) throws Exception {
        return http.send(jsonPost(request(path), json, csrfToken()), HttpResponse.BodyHandlers.ofString());
    }

    /** A POST whose CSRF token is fetched now and whose request is sent when the returned task is called. */
    public java.util.concurrent.Callable<HttpResponse<String>> prepared(String path, String json) throws Exception {
        HttpRequest request = jsonPost(request(path), json, csrfToken());
        return () -> http.send(request, HttpResponse.BodyHandlers.ofString());
    }

    /** A POST to an absolute server path, as written (for encoded and dot-segment variants). */
    public HttpResponse<String> postRaw(String serverPath, String json) throws Exception {
        return http.send(jsonPost(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + serverPath)), json,
                csrfToken()), HttpResponse.BodyHandlers.ofString());
    }

    /** A valid POST with one more header. */
    public HttpResponse<String> postWithHeader(String path, String json, String name, String value) throws Exception {
        HttpRequest.Builder builder = request(path).header(name, value);
        return http.send(jsonPost(builder, json, csrfToken()), HttpResponse.BodyHandlers.ofString());
    }

    /** A POST that sends no CSRF header at all. */
    public HttpResponse<String> postWithoutCsrf(String path, String json) throws Exception {
        return http.send(jsonPost(request(path), json, null), HttpResponse.BodyHandlers.ofString());
    }

    /** A POST whose CSRF header is present but wrong. */
    public HttpResponse<String> postWithWrongCsrf(String path, String json) throws Exception {
        return http.send(jsonPost(request(path), json, "not-the-token"), HttpResponse.BodyHandlers.ofString());
    }

    private String csrfToken() throws Exception {
        get("auth/csrf");
        return cookies.getCookieStore().getCookies().stream()
                .filter(cookie -> cookie.getName().equals("XSRF-TOKEN")).map(HttpCookie::getValue)
                .findFirst().orElseThrow();
    }

    private static HttpRequest jsonPost(HttpRequest.Builder builder, String json, String token) {
        builder.header("Content-Type", "application/json");
        if (token != null) builder.header("X-XSRF-TOKEN", token);
        return builder.POST(HttpRequest.BodyPublishers.ofString(json)).build();
    }

    /** The parsed body of a 200. */
    public JsonNode read(String path) throws Exception {
        HttpResponse<String> response = get(path);
        assertThat(response.statusCode()).as(path + " " + response.body()).isEqualTo(200);
        return JSON.readTree(response.body());
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/" + path));
    }

    /** Responses kept for validation against the bundled contract. */
    public static final class Captures {
        private final List<Map<String, Object>> captures = new ArrayList<>();

        public synchronized HttpResponse<String> add(String operationId, HttpResponse<String> response) {
            captures.add(Map.of("operationId", operationId, "status", response.statusCode(),
                    "contentType", response.headers().firstValue("Content-Type").orElse(""),
                    "cacheControl", response.headers().firstValue("Cache-Control").orElse(""),
                    "dataSource", response.headers().firstValue("X-HRM-Data-Source").orElse(""),
                    "location", response.headers().firstValue("Location").orElse(""),
                    "body", response.body()));
            return response;
        }

        public synchronized void write(String file) throws Exception {
            Files.createDirectories(Path.of("target"));
            Files.writeString(Path.of("target", file), JSON.writeValueAsString(captures));
        }
    }
}
