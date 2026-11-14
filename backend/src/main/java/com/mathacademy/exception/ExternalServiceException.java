package com.mathacademy.exception;

/** Failure while calling Keycloak or another external system. Mapped to 502. */
public class ExternalServiceException extends RuntimeException {

    public ExternalServiceException(String message, Throwable cause) {
        super(message, cause);
    }
}
