package com.mathacademy.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Key/value platform configuration edited by administrators (see {@code SettingsService} for the known keys). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "platform_setting")
public class PlatformSetting extends Auditable {

    @Id
    @Column(name = "setting_key", length = 100)
    private String key;

    @Column(nullable = false, length = 500)
    private String value;

    @Column(columnDefinition = "text")
    private String description;
}
