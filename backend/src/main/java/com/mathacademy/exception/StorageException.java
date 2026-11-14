package com.mathacademy.exception;

/** File storage failure (disk, S3...). Mapped to 500 without leaking details. */
public class StorageException extends RuntimeException {

    public StorageException(String message, Throwable cause) {
        super(message, cause);
    }

    public StorageException(String message) {
        super(message);
    }
}
