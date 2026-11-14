package com.mathacademy.controller;

import com.mathacademy.dto.CountDto;
import com.mathacademy.dto.NotificationDto;
import com.mathacademy.dto.PageResponse;
import com.mathacademy.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public PageResponse<NotificationDto> list(
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return notificationService.myNotifications(pageable);
    }

    @GetMapping("/unread-count")
    public CountDto unreadCount() {
        return notificationService.unreadCount();
    }

    @PostMapping("/{id}/read")
    public NotificationDto markRead(@PathVariable Long id) {
        return notificationService.markRead(id);
    }

    @PostMapping("/read-all")
    public CountDto markAllRead() {
        return notificationService.markAllRead();
    }
}
