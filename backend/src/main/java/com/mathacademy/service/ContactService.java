package com.mathacademy.service;

import com.mathacademy.dto.ContactMessageDto;
import com.mathacademy.dto.ContactRequest;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.entity.ContactMessage;
import com.mathacademy.enums.NotificationType;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.NotificationMapper;
import com.mathacademy.repository.ContactMessageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ContactService {

    private final ContactMessageRepository contactMessageRepository;
    private final NotificationService notificationService;

    @Transactional
    public ContactMessageDto submit(ContactRequest request) {
        ContactMessage m = new ContactMessage();
        m.setName(request.name().trim());
        m.setEmail(request.email().trim());
        m.setSubject(request.subject().trim());
        m.setMessage(request.message());
        contactMessageRepository.save(m);
        notificationService.notifyAdmins(NotificationType.SYSTEM, "Nouveau message de contact",
                m.getName() + ": " + m.getSubject(), "/admin/messages");
        return NotificationMapper.toDto(m);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public PageResponse<ContactMessageDto> list(Pageable pageable) {
        return PageResponse.of(contactMessageRepository.findAll(pageable).map(NotificationMapper::toDto));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ContactMessageDto markHandled(Long id) {
        ContactMessage m = contactMessageRepository.findById(id).orElseThrow(() -> new NotFoundException("Message", id));
        m.setHandled(true);
        return NotificationMapper.toDto(m);
    }
}
