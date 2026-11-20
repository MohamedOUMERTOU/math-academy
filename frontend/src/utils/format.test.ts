import { afterEach, describe, expect, it } from 'vitest';
import i18n from '@/i18n';
import { countLabel, formatBytes, formatDuration, formatPrice, LEVEL_STREAMS, levelAndStream, levelLabel, timeAgo, toEmbedUrl } from './format';

describe('format utils', () => {
  it('affiche Gratuit pour un prix nul', () => {
    expect(formatPrice(null)).toBe('Gratuit');
    expect(formatPrice(0)).toBe('Gratuit');
    expect(formatPrice(450)).toMatch(/450/);
  });

  it('formate les durées en minutes et heures', () => {
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(60)).toBe('1 h');
    expect(formatDuration(95)).toBe('1 h 35 min');
  });

  it('formate les tailles de fichiers', () => {
    expect(formatBytes(512)).toBe('512 o');
    expect(formatBytes(1536)).toBe('1,5 Ko');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5,0 Mo');
  });

  it('calcule les durées relatives', () => {
    const now = new Date('2026-01-01T12:00:00Z');
    expect(timeAgo('2026-01-01T11:59:40Z', now)).toBe('à l’instant');
    expect(timeAgo('2026-01-01T11:30:00Z', now)).toBe('il y a 30 min');
    expect(timeAgo('2025-12-30T12:00:00Z', now)).toBe('il y a 2 j');
  });

  it('connaît les filières de chaque niveau', () => {
    expect(LEVEL_STREAMS.SECOND_BAC).toContain('SCIENCES_ECONOMIQUES');
    expect(LEVEL_STREAMS.MIDDLE_SCHOOL).toHaveLength(0);
    expect(levelAndStream('SECOND_BAC', 'SCIENCES_ECONOMIQUES')).toBe('2ème année Bac · Sciences économiques');
    expect(levelAndStream('MIDDLE_SCHOOL', null)).toBe('Collège');
    expect(countLabel('lessons', 1)).toBe('1 leçon');
    expect(countLabel('lessons', 3)).toBe('3 leçons');
  });

  it('convertit les URL YouTube et Vimeo et ignore les autres', () => {
    expect(toEmbedUrl('https://www.youtube.com/watch?v=abc123')).toBe('https://www.youtube-nocookie.com/embed/abc123');
    expect(toEmbedUrl('https://youtu.be/abc123')).toBe('https://www.youtube-nocookie.com/embed/abc123');
    expect(toEmbedUrl('https://vimeo.com/76979871')).toBe('https://player.vimeo.com/video/76979871');
    // the other usual YouTube forms, and a start time
    const embed = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ';
    expect(toEmbedUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ&feature=share')).toBe(embed);
    expect(toEmbedUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe(embed);
    expect(toEmbedUrl('https://www.youtube.com/live/dQw4w9WgXcQ?si=abc')).toBe(embed);
    expect(toEmbedUrl('https://youtu.be/dQw4w9WgXcQ?si=xyz')).toBe(embed);
    expect(toEmbedUrl('https://youtu.be/dQw4w9WgXcQ?t=90')).toBe(embed + '?start=90');
    expect(toEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s')).toBe(embed + '?start=90');
    expect(toEmbedUrl('https://www.youtube.com/@MathAcademy')).toBeNull();
    expect(toEmbedUrl('https://example.com/video.mp4')).toBeNull();
    expect(toEmbedUrl('/api/public/files?key=x')).toBeNull();
  });

  describe('dans les autres langues', () => {
    afterEach(() => i18n.changeLanguage('fr'));

    it('anglais', async () => {
      await i18n.changeLanguage('en');
      expect(formatPrice(0)).toBe('Free');
      expect(levelAndStream('SECOND_BAC', 'SCIENCES_ECONOMIQUES')).toBe('2nd year Bac · Economics');
      expect(countLabel('lessons', 1)).toBe('1 lesson');
      expect(formatDuration(95)).toBe('1 h 35 min');
    });

    it('arabe, avec ses formes du pluriel', async () => {
      await i18n.changeLanguage('ar');
      expect(levelLabel('SECOND_BAC')).toBe('الثانية باكالوريا');
      expect(countLabel('lessons', 1)).toBe('درس واحد');
      expect(countLabel('lessons', 2)).toBe('درسان');
      expect(countLabel('lessons', 5)).toBe('5 دروس');
      expect(countLabel('lessons', 11)).toBe('11 درسًا');
      expect(formatPrice(450)).toMatch(/450/); // Western digits (ar-MA)
    });
  });
});
