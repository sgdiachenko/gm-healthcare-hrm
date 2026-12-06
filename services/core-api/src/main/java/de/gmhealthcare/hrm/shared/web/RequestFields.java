package de.gmhealthcare.hrm.shared.web;

import de.gmhealthcare.hrm.shared.time.BerlinWeek;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.UUID;
import java.util.regex.Pattern;

/** Strict parsing of request fields; a rejection names the field and never repeats the submitted value. */
public final class RequestFields {
    private static final Pattern UUID_TEXT =
            Pattern.compile("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");
    private static final Pattern DATE_TEXT = Pattern.compile("[0-9]{4}-[0-9]{2}-[0-9]{2}");

    private RequestFields() {}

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
