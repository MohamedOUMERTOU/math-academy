import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { LessonTip } from '@/types';
import { TipGrid, tipsOn } from './LessonTips';

const tips: LessonTip[] = [
  { id: 1, targetType: 'COURSE', targetId: null, body: 'Sur le cours' },
  { id: 2, targetType: 'SERIES', targetId: 10, body: 'Sur la série 10' },
  { id: 3, targetType: 'SERIES', targetId: 11, body: 'Sur la série 11' },
  { id: 4, targetType: 'EXAM', targetId: 50, body: "Sur le sujet d'examen" },
  { id: 5, targetType: 'EXAM', targetId: 99, body: 'Sujet disparu' },
];

describe('tipsOn', () => {
  it('keeps the tips about one target', () => {
    expect(tipsOn(tips, 'COURSE').map((t) => t.id)).toEqual([1]);
    expect(tipsOn(tips, 'SERIES', 11).map((t) => t.id)).toEqual([3]);
    expect(tipsOn(tips, 'EXAM', 50).map((t) => t.id)).toEqual([4]);
  });
});

describe('TipGrid', () => {
  it('labels each tip with what it is about, a missing target reading as the course', () => {
    render(<TipGrid tips={tips} targets={{
      series: [{ id: 10, title: 'Série 1' }, { id: 11, title: 'Série 2' }],
      exams: [{ id: 50, title: 'Examen national 2024' }],
      exercises: [],
    }} />);
    expect(screen.getByText('Série 1')).toBeInTheDocument();
    expect(screen.getByText('Série 2')).toBeInTheDocument();
    expect(screen.getByText('Examen national 2024')).toBeInTheDocument();
    // the course tip and the tip whose exam paper is gone
    expect(screen.getAllByText('Cours')).toHaveLength(2);
  });
});
