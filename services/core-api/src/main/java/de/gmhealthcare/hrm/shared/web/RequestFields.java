package de.gmhealthcare.hrm.shared.web;

import de.gmhealthcare.hrm.shared.time.BerlinWeek;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.Iterator;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import tools.jackson.databind.JsonNode;

/** Strict parsing of request fields; a rejection names the field and never repeats the submitted value. */
public final class RequestFields {
    private static final Pattern UUID_TEXT =
            Pattern.compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");
    private static final Pattern DATE_TEXT = Pattern.compile("[0-9]{4}-[0-9]{2}-[0-9]{2}");

    private static final Pattern VERSION_TEXT = Pattern.compile("[1-9][0-9]{0,18}");

    private RequestFields() {}

    /** A JSON object whose members are all among {@code allowed}; a stray member is named, never its value. */
    public static JsonNode object(JsonNode body, Set<String> allowed) {
        if (body == null || !body.isObject()) throw InvalidFieldException.bodyShape();
        for (Iterator<String> names = body.propertyNames().iterator(); names.hasNext();) {
            String name = names.next();
            if (!allowed.contains(name)) throw InvalidFieldException.unknownMember(name);
        }
        return body;
    }

    public static UUID bodyId(JsonNode body, String name) {
        JsonNode value = body.get(name);
        if (value == null || !value.isString() || !UUID_TEXT.matcher(value.asString()).matches()) {
            throw InvalidFieldException.body(name);
        }
        return UUID.fromString(value.asString());
    }

    /** A canonical decimal string of the contract's {@code ShiftVersion}. */
    public static String bodyVersion(JsonNode body, String name) {
        JsonNode value = body.get(name);
        if (value == null || !value.isString() || !VERSION_TEXT.matcher(value.asString()).matches()) {
            throw InvalidFieldException.body(name);
        }
        return value.asString();
    }

    /**
     * A member that is one of {@code allowed}. Absent gives null when {@code required} is false and a rejection naming
     * the field when it is true; a JSON {@code null}, an empty string and free text are always rejected.
     */
    public static String bodyChoice(JsonNode body, String name, java.util.List<String> allowed, boolean required) {
        if (!body.has(name)) {
            if (required) throw InvalidFieldException.body(name);
            return null;
        }
        JsonNode value = body.get(name);
        if (value == null || !value.isString() || !allowed.contains(value.asString())) throw InvalidFieldException.body(name);
        return value.asString();
    }

    public static UUID pathId(String name, String value) {
        if (value == null || !UUID_TEXT.matcher(value).matches()) throw InvalidFieldException.path(name);
        return UUID.fromString(value);
    }

    public static BerlinWeek weekStart(String value) {
        if (value == null || !DATE_TEXT.matcher(value).matches()) throw InvalidFieldException.query("weekStart");
        try {
            return new BerlinWeek(LocalDate.parse(value));
        } catch (DateTimeException | IllegalArgumentException rejected) {
            throw InvalidFieldException.query("weekStart");
        }
    }
}
