package com.mathacademy.service;

import com.mathacademy.service.storage.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Collection;
import java.util.List;
import java.util.Objects;

/** Deletes stored files only once the database transaction has committed (no orphan rows, no lost files). */
@Component
@RequiredArgsConstructor
public class StorageCleanup {

    private final StorageService storageService;

    public void deleteAfterCommit(Collection<String> keys) {
        List<String> toDelete = keys.stream().filter(Objects::nonNull).toList();
        if (toDelete.isEmpty()) {
            return;
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    toDelete.forEach(storageService::delete);
                }
            });
        } else {
            toDelete.forEach(storageService::delete);
        }
    }
}
