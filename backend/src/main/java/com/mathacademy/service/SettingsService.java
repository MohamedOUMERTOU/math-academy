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

    /** Settings whose value is one of a fixed list (none at the moment: approval and enrollment are set per programme). */
    private static final Map<String, List<String>> ALLOWED_VALUES = Map.of();

    private final PlatformSettingRepository settingRepository;
    private final AuditService auditService;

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
