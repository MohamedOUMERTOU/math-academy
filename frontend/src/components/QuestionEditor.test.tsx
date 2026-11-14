import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { emptyQuestion, QuestionEditor } from './QuestionEditor';
import type { QuestionInput } from '@/types';

function Harness({ allowText, onValue }: { allowText: boolean; onValue?: (q: QuestionInput[]) => void }) {
  const [value, setValue] = useState<QuestionInput[]>([emptyQuestion()]);
  return <QuestionEditor allowText={allowText} value={value} onChange={(q) => { setValue(q); onValue?.(q); }} />;
}

describe('QuestionEditor', () => {
  it('does not offer open questions in quizzes', () => {
    render(<Harness allowText={false} />);
    expect(screen.queryByRole('option', { name: /réponse rédigée/i })).toBeNull();
  });

  it('offers open questions in exercises and adds questions', async () => {
    let latest: QuestionInput[] = [];
    render(<Harness allowText onValue={(q) => { latest = q; }} />);
    expect(screen.getByRole('option', { name: /réponse rédigée/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /ajouter une question/i }));
    expect(latest).toHaveLength(2);
  });

  it('creates true/false questions with two fixed options', () => {
    const q = emptyQuestion('TRUE_FALSE');
    expect(q.options).toEqual([{ label: 'Vrai', correct: true }, { label: 'Faux', correct: false }]);
  });
});
