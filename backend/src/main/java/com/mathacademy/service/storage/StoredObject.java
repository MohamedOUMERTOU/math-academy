package com.mathacademy.service.storage;

public record StoredObject(String key, String originalFilename, String contentType, long sizeBytes) {
}
