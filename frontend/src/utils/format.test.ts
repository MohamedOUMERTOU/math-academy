import { describe, expect, it } from 'vitest';
import { formatBytes, formatDuration, formatPrice, LEVEL_STREAMS, levelAndStream, plural, timeAgo, toEmbedUrl } from './format';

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
    expect(plural(1, 'leçon')).toBe('1 leçon');
    expect(plural(3, 'leçon')).toBe('3 leçons');
  });

  it('convertit les URL YouTube et Vimeo et ignore les autres', () => {
    expect(toEmbedUrl('https://www.youtube.com/watch?v=abc123')).toBe('https://www.youtube-nocookie.com/embed/abc123');
    expect(toEmbedUrl('https://youtu.be/abc123')).toBe('https://www.youtube-nocookie.com/embed/abc123');
    expect(toEmbedUrl('https://vimeo.com/76979871')).toBe('https://player.vimeo.com/video/76979871');
    expect(toEmbedUrl('https://example.com/video.mp4')).toBeNull();
    expect(toEmbedUrl('/api/public/files?key=x')).toBeNull();
  });
});
