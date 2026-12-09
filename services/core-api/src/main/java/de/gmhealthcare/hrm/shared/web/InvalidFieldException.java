package de.gmhealthcare.hrm.shared.web;

/** A request field the API rejects with 400; the message is static text that names only the field. */
public final class InvalidFieldException extends RuntimeException {
    private InvalidFieldException(String detail) {
        super(detail);
    }

    static InvalidFieldException path(String name) {
        return new InvalidFieldException("The path parameter '" + name + "' is invalid.");
    }

    static InvalidFieldException body(String name) {
        return new InvalidFieldException("The body field '" + name + "' is invalid.");
    }

    static InvalidFieldException unknownMember(String name) {
        return new InvalidFieldException("The body field '" + name + "' is not allowed.");
    }

    static InvalidFieldException bodyShape() {
        return new InvalidFieldException("The request body is invalid.");
    }

    static InvalidFieldException query(String name) {
        return new InvalidFieldException("The query parameter '" + name + "' is invalid.");
    }
}
