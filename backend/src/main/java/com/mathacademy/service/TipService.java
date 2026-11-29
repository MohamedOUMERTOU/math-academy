package com.mathacademy.service;

import com.mathacademy.dto.ChapterTipDto;
import com.mathacademy.dto.ChapterTipRequest;
import com.mathacademy.entity.Chapter;
import com.mathacademy.entity.ChapterTip;
import com.mathacademy.entity.UserProfile;
import com.mathacademy.enums.ContentStatus;
import com.mathacademy.exception.BusinessException;
import com.mathacademy.exception.NotFoundException;
import com.mathacademy.mapper.ContentMapper;
import com.mathacademy.repository.ChapterTipRepository;
import com.mathacademy.repository.UserProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Tips ("astuces") of a chapter, written by the programme's teacher and published after review. */
@Service
@RequiredArgsConstructor
public class TipService {

    private final ChapterTipRepository tipRepository;
    private final UserProfileRepository userProfileRepository;
    private final CurriculumService curriculumService;
    private final CurrentUserService currentUserService;
    private final AccessPolicy accessPolicy;
    private final PublicationWorkflow workflow;
    private final AuditService auditService;

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional(readOnly = true)
    public List<ChapterTipDto> forChapter(Long chapterId) {
        Chapter chapter = curriculumService.findChapter(chapterId);
        accessPolicy.assertCanEditChapter(chapter, currentUserService.require());
        return tipRepository.findByChapterIdOrderByPositionAscIdAsc(chapterId).stream().map(ContentMapper::toDto).toList();
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ChapterTipDto create(Long chapterId, ChapterTipRequest request) {
        UserProfile me = currentUserService.require();
        Chapter chapter = curriculumService.findChapter(chapterId);
        accessPolicy.assertCanEditChapter(chapter, me);
        ChapterTip tip = new ChapterTip();
        tip.setChapter(chapter);
        tip.setTitle(request.title().trim());
        tip.setBody(request.body().trim());
        tip.setPosition(tipRepository.maxPosition(chapterId) + 1);
        tip.setAuthor(userProfileRepository.getReferenceById(me.getId()));
        tipRepository.saveAndFlush(tip);
        return ContentMapper.toDto(tip);
    }

    /** A published tip goes back to DRAFT and must be submitted again. */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ChapterTipDto update(Long id, ChapterTipRequest request) {
        ChapterTip tip = findEditable(id);
        tip.setTitle(request.title().trim());
        tip.setBody(request.body().trim());
        tip.setStatus(ContentStatus.DRAFT);
        tipRepository.saveAndFlush(tip);
        return ContentMapper.toDto(tip);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ChapterTipDto submit(Long id) {
        ChapterTip tip = findEditable(id);
        workflow.submit(tip, currentUserService.require());
        return ContentMapper.toDto(tip);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public ChapterTipDto withdraw(Long id) {
        ChapterTip tip = findEditable(id);
        workflow.withdraw(tip);
        return ContentMapper.toDto(tip);
    }

    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public void delete(Long id) {
        ChapterTip tip = findEditable(id);
        tip.markDeleted();
        int position = 1;
        for (ChapterTip t : tipRepository.findByChapterIdOrderByPositionAscIdAsc(tip.getChapter().getId())) {
            if (!t.getId().equals(id)) {
                t.setPosition(position++);
            }
        }
        auditService.record("TIP_DELETED", "ChapterTip", id, Map.of("title", tip.getTitle()));
    }

    /** Moves the tip one place up ({@code direction < 0}) or down ({@code direction > 0}). */
    @PreAuthorize("hasAnyRole('TEACHER','ADMIN')")
    @Transactional
    public List<ChapterTipDto> move(Long id, int direction) {
        ChapterTip tip = findOwned(id);
        List<ChapterTip> list = new ArrayList<>(tipRepository.findByChapterIdOrderByPositionAscIdAsc(tip.getChapter().getId()));
        int from = list.indexOf(tip);
        int to = from + Integer.signum(direction);
        if (from >= 0 && to >= 0 && to < list.size()) {
            list.remove(from);
            list.add(to, tip);
            for (int i = 0; i < list.size(); i++) {
                list.get(i).setPosition(i + 1);
            }
            tipRepository.flush();
        }
        return list.stream().map(ContentMapper::toDto).toList();
    }

    // ------------------------------------------------------------------ admin review

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public ChapterTipDto get(Long id) {
        return ContentMapper.toDto(find(id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ChapterTipDto approve(Long id) {
        ChapterTip tip = find(id);
        workflow.approve(tip, currentUserService.require());
        return ContentMapper.toDto(tip);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public ChapterTipDto reject(Long id, String comment) {
        ChapterTip tip = find(id);
        workflow.reject(tip, currentUserService.require(), comment);
        return ContentMapper.toDto(tip);
    }

    // ------------------------------------------------------------------ students

    @Transactional(readOnly = true)
    public List<ChapterTipDto> published(Chapter chapter) {
        return tipRepository.findByChapterIdAndStatusOrderByPositionAscIdAsc(chapter.getId(), ContentStatus.PUBLISHED)
                .stream().map(ContentMapper::toDto).toList();
    }

    // ------------------------------------------------------------------ helpers

    private ChapterTip find(Long id) {
        ChapterTip tip = tipRepository.findById(id).orElseThrow(() -> new NotFoundException("Tip", id));
        if (tip.getChapter().isDeleted() || tip.getChapter().getCurriculum().isDeleted()) {
            throw new NotFoundException("Tip", id);
        }
        return tip;
    }

    private ChapterTip findOwned(Long id) {
        ChapterTip tip = find(id);
        accessPolicy.assertCanEditChapter(tip.getChapter(), currentUserService.require());
        return tip;
    }

    private ChapterTip findEditable(Long id) {
        ChapterTip tip = findOwned(id);
        if (tip.getStatus() == ContentStatus.PENDING) {
            throw BusinessException.conflict("Cette astuce est en cours de validation. Retirez-la pour la modifier.");
        }
        return tip;
    }
}
