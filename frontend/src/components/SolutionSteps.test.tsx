import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SolutionSteps, splitSteps } from './SolutionSteps';

describe('splitSteps', () => {
  it('makes one step per paragraph', () => {
    expect(splitSteps('On factorise.\n\nOn simplifie.\n \nOn conclut.')).toEqual(['On factorise.', 'On simplifie.', 'On conclut.']);
  });

  it('keeps a display formula containing a blank line in one step', () => {
    const steps = splitSteps('Calcul :\n\n$$\nx = 1\n\ny = 2\n$$\n\nDonc $x < y$.');
    expect(steps).toHaveLength(3);
    expect(steps[1]).toContain('x = 1');
    expect(steps[1]).toContain('y = 2');
  });

  it('returns a single step for a one-paragraph text', () => {
    expect(splitSteps('  Une seule étape.  ')).toEqual(['Une seule étape.']);
  });
});

describe('SolutionSteps', () => {
  const text = 'Première étape.\n\nDeuxième étape.\n\nTroisième étape.';

  it('reveals the steps one at a time after a wrong answer', () => {
    render(<SolutionSteps text={text} stepwise />);
    expect(screen.getByText('Première étape.')).toBeInTheDocument();
    expect(screen.queryByText('Deuxième étape.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Étape suivante (1 / 3)' }));
    expect(screen.getByText('Deuxième étape.')).toBeInTheDocument();
    expect(screen.queryByText('Troisième étape.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tout afficher' }));
    expect(screen.getByText('Troisième étape.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Étape suivante/ })).toBeNull();
  });

  it('shows the whole solution at once when the answer was right', () => {
    render(<SolutionSteps text={text} />);
    expect(screen.getByText(/Troisième étape\./)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
