package com.mathacademy.service;

import com.mathacademy.dto.CountDto;
import com.mathacademy.dto.NotificationDto;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.entity.Notification;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.enums.UserRole;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.NotificationMapper;
import com.mathacademy.repository.NotificationRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserProfileRepository userProfileRepository;
    private final CurrentUserService currentUserService;

    @Transactional
    public void notify(UserProfile recipient, NotificationType type, String title, String message, String link) {
        Notification n = new Notification();
        n.setRecipient(recipient);
        n.setType(type);
        n.setTitle(title);
        n.setMessage(message);
        n.setLink(link);
        notificationRepository.save(n);
    }

    @Transactional
    public void notifyAdmins(NotificationType type, String title, String message, String link) {
        userProfileRepository.findByRole(UserRole.ADMIN).forEach(admin -> notify(admin, type, title, message, link));
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationDto> myNotifications(Pageable pageable) {
        UserProfile me = currentUserService.require();
        return PageResponse.of(notificationRepository.findByRecipientId(me.getId(), pageable).map(NotificationMapper::toDto));
    }

    @Transactional(readOnly = true)
    public CountDto unreadCount() {
        UserProfile me = currentUserService.require();
        return new CountDto(notificationRepository.countByRecipientIdAndReadFalse(me.getId()));
    }

    @Transactional
    public NotificationDto markRead(Long id) {
        UserProfile me = currentUserService.require();
        Notification n = notificationRepository.findByIdAndRecipientId(id, me.getId())
                .orElseThrow(() -> new NotFoundException("Notification", id));
        n.setRead(true);
        return NotificationMapper.toDto(n);
    }

    @Transactional
    public CountDto markAllRead() {
        UserProfile me = currentUserService.require();
        return new CountDto(notificationRepository.markAllRead(me.getId()));
    }
}
