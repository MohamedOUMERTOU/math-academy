import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Markdown } from './Markdown';

describe('Markdown', () => {
  it('renders inline and display formulas with KaTeX', () => {
    const { container } = render(<Markdown>{'Inline $a^2 + b^2$ and\n\n$$\\frac{1}{3}$$'}</Markdown>);
    expect(container.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('.katex-display')).not.toBeNull();
  });

  it('does not render raw HTML from the content', () => {
    const { container } = render(<Markdown>{'<script>alert(1)</script><b>bold</b>'}</Markdown>);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
  });

  it('renders Markdown tables', () => {
    const { container } = render(<Markdown>{'| f | f\' |\n|---|---|\n| $x^2$ | $2x$ |'}</Markdown>);
    expect(container.querySelector('table')).not.toBeNull();
  });
});
