import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Markdown } from './Markdown';
import MarkdownView from './MarkdownView';

describe('MarkdownView', () => {
  it('renders inline and display formulas with KaTeX', () => {
    const { container } = render(<MarkdownView>{'Inline $a^2 + b^2$ and\n\n$$\\frac{1}{3}$$'}</MarkdownView>);
    expect(container.querySelectorAll('.katex').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('.katex-display')).not.toBeNull();
  });

  it('does not render raw HTML from the content', () => {
    const { container } = render(<MarkdownView>{'<script>alert(1)</script><b>bold</b>'}</MarkdownView>);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
  });

  it('renders Markdown tables', () => {
    const { container } = render(<MarkdownView>{'| f | f\' |\n|---|---|\n| $x^2$ | $2x$ |'}</MarkdownView>);
    expect(container.querySelector('table')).not.toBeNull();
  });
});

describe('Markdown', () => {
  it('shows the source text, then the rendered text once the renderer has loaded', async () => {
    const { container } = render(<Markdown>{'A **bold** word and $x^2$'}</Markdown>);
    expect(container.textContent).toContain('**bold**');
    expect(await screen.findByText('bold', { selector: 'strong' })).toBeInTheDocument();
    expect(container.querySelector('.katex')).not.toBeNull();
  });
});
