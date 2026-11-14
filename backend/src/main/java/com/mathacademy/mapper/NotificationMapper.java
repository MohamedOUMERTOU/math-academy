package com.mathacademy.mapper;

import com.mathacademy.dto.ContactMessageDto;
import com.mathacademy.dto.NotificationDto;
import com.mathacademy.entity.ContactMessage;
import com.mathacademy.entity.Notification;

public final class NotificationMapper {

    private NotificationMapper() {
    }

    public static NotificationDto toDto(Notification n) {
        return new NotificationDto(n.getId(), n.getType(), n.getTitle(), n.getMessage(), n.getLink(), n.isRead(),
                n.getCreatedAt());
    }

    public static ContactMessageDto toDto(ContactMessage m) {
        return new ContactMessageDto(m.getId(), m.getName(), m.getEmail(), m.getSubject(), m.getMessage(),
                m.isHandled(), m.getCreatedAt());
    }
}
