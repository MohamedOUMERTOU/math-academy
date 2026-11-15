import { lazy, Suspense } from 'react';
import { cn } from '@/utils/cn';

export interface MarkdownProps {
  children: string;
  className?: string;
  compact?: boolean;
}

/** A line holding only `$$…$$` becomes a fenced block, so it renders centred (remark-math reads it as inline otherwise). */
export function normalizeDisplayMath(text: string): string {
  return text.replace(/^[ \t]*\$\$(.+?)\$\$[ \t]*$/gm, (_, formula: string) => `$$\n${formula.trim()}\n$$`);
}

// KaTeX and the Markdown parser weigh more than the rest of the public site: pages without lesson text never load them.
const MarkdownView = lazy(() => import('./MarkdownView'));

/**
 * Lesson text: Markdown with KaTeX formulas — `$…$` inline, `$$…$$` on their own line.
 * Until the renderer has loaded (first use only) the source text is shown as is.
 */
export function Markdown({ children, className, compact }: MarkdownProps) {
  return (
    <Suspense fallback={<div dir="auto" className={cn('math-prose whitespace-pre-wrap', compact && 'math-prose-compact', className)}>{children}</div>}>
      <MarkdownView className={className} compact={compact}>{children}</MarkdownView>
    </Suspense>
  );
}
