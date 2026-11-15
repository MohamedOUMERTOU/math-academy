import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { cn } from '@/utils/cn';

/** A line holding only `$$…$$` becomes a fenced block, so it renders centred (remark-math reads it as inline otherwise). */
export function normalizeDisplayMath(text: string): string {
  return text.replace(/^[ \t]*\$\$(.+?)\$\$[ \t]*$/gm, (_, formula: string) => `$$\n${formula.trim()}\n$$`);
}

/**
 * Lesson text: Markdown (GitHub flavour: tables, lists) with KaTeX formulas — `$…$` inline, `$$…$$` on their own line.
 * Raw HTML is not rendered, so teacher content cannot inject scripts.
 */
export function Markdown({ children, className, compact }: { children: string; className?: string; compact?: boolean }) {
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
