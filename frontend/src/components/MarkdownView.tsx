import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { cn } from '@/utils/cn';
import { normalizeDisplayMath, type MarkdownProps } from './Markdown';

/**
 * The actual renderer: Markdown (GitHub flavour: tables, lists) with KaTeX formulas. It is the heaviest part of the
 * app (KaTeX + the Markdown parser), so it lives in its own chunk, loaded by {@link Markdown} on first use.
 * Raw HTML is not rendered, so teacher content cannot inject scripts.
 */
export default function MarkdownView({ children, className, compact }: MarkdownProps) {
  return (
    <div dir="auto" className={cn('math-prose', compact && 'math-prose-compact', className)}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: 'ignore' }]]}
        components={{
          a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
        }}
      >
        {normalizeDisplayMath(children)}
      </ReactMarkdown>
    </div>
  );
}
