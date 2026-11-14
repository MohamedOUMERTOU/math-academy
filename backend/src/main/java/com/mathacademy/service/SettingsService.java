package com.mathacademy.service;

import com.mathacademy.dto.SettingDto;
import com.mathacademy.entity.PlatformSetting;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.repository.PlatformSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Platform configuration stored in {@code platform_setting}. Only the keys listed here can be changed. */
@Service
@RequiredArgsConstructor
public class SettingsService {

    public static final String APPROVAL_REQUIRED = "content.approval-required";

    private static final Map<String, List<String>> ALLOWED_VALUES = Map.of(
            APPROVAL_REQUIRED, List.of("true", "false"));

    private final PlatformSettingRepository settingRepository;
    private final AuditService auditService;

    /** True: teachers submit content and an administrator approves it. False: teachers publish directly. */
    @Transactional(readOnly = true)
    public boolean approvalRequired() {
        return settingRepository.findById(APPROVAL_REQUIRED)
                .map(s -> Boolean.parseBoolean(s.getValue()))
                .orElse(true);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<SettingDto> list() {
        return settingRepository.findAll(Sort.by("key")).stream().map(SettingsService::toDto).toList();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public SettingDto update(String key, String value) {
        PlatformSetting setting = settingRepository.findById(key).orElseThrow(() -> new NotFoundException("Setting", key));
        String normalized = value.trim().toLowerCase(Locale.ROOT);
        List<String> allowed = ALLOWED_VALUES.get(key);
        if (allowed != null && !allowed.contains(normalized)) {
            throw BusinessException.badRequest("Valeurs autorisées pour " + key + " : " + String.join(", ", allowed));
        }
        String previous = setting.getValue();
        setting.setValue(allowed != null ? normalized : value.trim());
        settingRepository.saveAndFlush(setting);
        auditService.record("SETTING_CHANGED", "PlatformSetting", null,
                Map.of("key", key, "from", previous, "to", setting.getValue()));
        return toDto(setting);
    }

    private static SettingDto toDto(PlatformSetting s) {
        return new SettingDto(s.getKey(), s.getValue(), s.getDescription(), s.getUpdatedAt());
    }
}
