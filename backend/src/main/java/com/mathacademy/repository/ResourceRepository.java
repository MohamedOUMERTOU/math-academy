package com.mathacademy.repository;

import com.mathacademy.entity.Resource;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ResourceRepository extends JpaRepository<Resource, Long> {

    long countByStorageKey(String storageKey);
}
