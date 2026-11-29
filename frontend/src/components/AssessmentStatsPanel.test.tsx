import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AssessmentStats } from '@/types';
import { AssessmentStatsPanel } from './AssessmentStatsPanel';

const stats: AssessmentStats = {
  kind: 'QUIZ', id: 1, title: 'Quiz', chapterId: 2, chapterTitle: 'Pythagore',
  students: 10, attempts: 14, averageFirstPct: 55, passedStudents: 7, passPct: 70,
  questions: [
    { id: 11, position: 1, type: 'NUMERIC', prompt: 'Calculer $5^2$', points: 1, answered: 10, correct: 9, successPct: 90,
      averagePointsPct: 90, awaitingCorrection: 0, options: [] },
    { id: 12, position: 2, type: 'MULTIPLE_CHOICE', prompt: 'Hypoténuse ?', points: 1, answered: 10, correct: 3, successPct: 30,
      averagePointsPct: 30, awaitingCorrection: 0, options: [
        { id: 1, label: 'Le plus long côté', correct: true, chosen: 3, chosenPct: 30 },
        { id: 2, label: 'Le côté adjacent', correct: false, chosen: 6, chosenPct: 60 },
        { id: 3, label: 'Le plus court côté', correct: false, chosen: 1, chosenPct: 10 },
      ] },
  ],
};

let mocked: { data?: AssessmentStats; isLoading: boolean; error: unknown } = { data: stats, isLoading: false, error: null };
vi.mock('@/hooks/queries', () => ({ useAssessmentStats: () => ({ ...mocked, refetch: vi.fn() }) }));

describe('AssessmentStatsPanel', () => {
  it('flags the hardest question and the wrong answer most students picked', () => {
    mocked = { data: stats, isLoading: false, error: null };
    render(<AssessmentStatsPanel kind="quizzes" id={1} />);

    expect(screen.getByText('70 %')).toBeInTheDocument(); // passed the quiz
    const second = screen.getByText('Question 2').closest('li')!;
    expect(within(second).getByText('La plus difficile')).toBeInTheDocument();
    expect(within(second).getByText('Erreur fréquente')).toBeInTheDocument();
    expect(within(second).getAllByText('Erreur fréquente')).toHaveLength(1); // 10 % is not a common mistake
    const first = screen.getByText('Question 1').closest('li')!;
    expect(within(first).queryByText('La plus difficile')).toBeNull();
  });

  it('names no "hardest" question when several share the lowest score', () => {
    mocked = { data: { ...stats, questions: stats.questions.map((q) => ({ ...q, correct: 0, successPct: 0 })) }, isLoading: false, error: null };
    render(<AssessmentStatsPanel kind="quizzes" id={1} />);
    expect(screen.queryByText('La plus difficile')).toBeNull();
    expect(screen.getAllByText('À retravailler')).toHaveLength(2);
  });

  it('says so when nobody answered yet', () => {
    mocked = { data: { ...stats, students: 0, attempts: 0, questions: [] }, isLoading: false, error: null };
    render(<AssessmentStatsPanel kind="quizzes" id={1} />);
    expect(screen.getByText('Aucun élève n’a encore répondu')).toBeInTheDocument();
  });
});
