import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '@/test/renderWithProviders';
import { CurriculumCard } from './CurriculumCard';
import type { CurriculumSummary } from '@/types';

const curriculum: CurriculumSummary = {
  id: 7,
  title: 'Mathématiques – 2ème Bac Sciences économiques',
  slug: 'maths-2bac-sciences-economiques',
  shortDescription: 'Analyse et probabilités.',
  level: 'SECOND_BAC',
  stream: 'SCIENCES_ECONOMIQUES',
  thumbnailUrl: null,
  price: 450,
  free: false,
  status: 'PUBLISHED',
  featured: true,
  contentApprovalRequired: true,
  openEnrollment: false,
  teacher: null,
  chapterCount: 3,
  lessonCount: 4,
  createdAt: '2026-11-01T10:00:00Z',
};

describe('CurriculumCard', () => {
  it('affiche le niveau, la filière et la structure du programme', () => {
    renderWithProviders(<CurriculumCard curriculum={curriculum} />);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/curricula/7');
    expect(screen.getByText('Mathématiques – 2ème Bac Sciences économiques')).toBeInTheDocument();
    expect(screen.getByText('2ème année Bac')).toBeInTheDocument();
    expect(screen.getByText('Sciences économiques')).toBeInTheDocument();
    expect(screen.getByText(/3 chapitres/)).toBeInTheDocument();
    expect(screen.getByText(/4 leçons/)).toBeInTheDocument();
  });
});
