'use client';

import React from 'react';
import { stripPreamble } from '@/lib/aiUtils';
export { stripPreamble };
import {
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Lightbulb,
  Terminal,
  Zap,
  ChevronRight,
  Code2
} from 'lucide-react';

interface AiFeedbackViewProps {
  content: string;
}

/**
 * Renders rich inline formatting for bold text, line numbers, and inline code pills.
 */
function renderInlineContent(text: string): React.ReactNode[] {
  // Regex to split on code snippets (`...`), line numbers (Line X:), and bold (**...**)
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\bLine(?:\(s\))?\s+\d+(?:,\s*\d+)*:?)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, index) => {
    if (!part) return null;

    // Inline code snippet: `code`
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      const codeVal = part.slice(1, -1);
      return (
        <code
          key={index}
          className="mx-1 px-1.5 py-0.5 rounded bg-secondary/80 border border-border/80 text-primary font-mono text-[11px] font-medium"
        >
          {codeVal}
        </code>
      );
    }

    // Bold text: **bold**
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const boldVal = part.slice(2, -2);
      // If the bold contains Line X, give it badge styling
      if (/^Line(?:\(s\))?\s+\d+/i.test(boldVal)) {
        return (
          <span
            key={index}
            className="inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/25 font-mono text-[11px] font-semibold"
          >
            <Terminal className="w-3 h-3 text-primary" />
            {boldVal}
          </span>
        );
      }
      return (
        <strong key={index} className="font-semibold text-foreground">
          {boldVal}
        </strong>
      );
    }

    // Line reference without bold: Line 4:
    if (/^Line(?:\(s\))?\s+\d+/i.test(part)) {
      return (
        <span
          key={index}
          className="inline-flex items-center gap-1 mx-1 px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/25 font-mono text-[11px] font-semibold"
        >
          <Terminal className="w-3 h-3 text-primary" />
          {part}
        </span>
      );
    }

    return <span key={index}>{part}</span>;
  });
}

export default function AiFeedbackView({ content }: AiFeedbackViewProps) {
  const cleaned = stripPreamble(content);

  if (!cleaned) {
    return (
      <div className="py-6 text-center text-muted-foreground text-xs">
        No active feedback generated yet. Select an action above to inspect your code.
      </div>
    );
  }

  // Split into paragraphs / blocks
  const blocks = cleaned.split(/\n\n+/);

  return (
    <div className="space-y-3.5 text-xs text-foreground/90 font-sans leading-relaxed">
      {blocks.map((block, blockIdx) => {
        const trimmed = block.trim();
        if (!trimmed) return null;

        // 1. Heading block (e.g. ### 💡 Heading)
        if (trimmed.startsWith('#')) {
          const headingText = trimmed.replace(/^#+\s*/, '').trim();
          return (
            <div
              key={blockIdx}
              className="flex items-center gap-2 pb-1.5 border-b border-border/50 text-foreground font-bold text-sm"
            >
              <Zap className="w-4 h-4 text-primary" />
              <span>{headingText}</span>
            </div>
          );
        }

        // 2. Horizontal divider
        if (trimmed === '---') {
          return <div key={blockIdx} className="border-t border-border/40 my-2" />;
        }

        // 3. Alert / Callout blocks (🚨 Critical Warning, ⚠️ Performance, 💡 Tip, 🎯 Target)
        const isCriticalAlert = trimmed.startsWith('🚨');
        const isWarningAlert = trimmed.startsWith('⚠️');
        const isTipAlert = trimmed.startsWith('💡');
        const isTargetAlert = trimmed.startsWith('🎯');

        if (isCriticalAlert || isWarningAlert || isTipAlert || isTargetAlert) {
          const alertTheme = isCriticalAlert
            ? 'bg-rose-500/10 border-rose-500/25 text-rose-200'
            : isWarningAlert
            ? 'bg-amber-500/10 border-amber-500/25 text-amber-200'
            : isTipAlert
            ? 'bg-primary/10 border-primary/25 text-primary'
            : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200';

          const AlertIcon = isCriticalAlert
            ? AlertCircle
            : isWarningAlert
            ? AlertTriangle
            : isTipAlert
            ? Lightbulb
            : CheckCircle2;

          return (
            <div
              key={blockIdx}
              className={`p-3.5 rounded-xl border ${alertTheme} space-y-1.5 shadow-sm`}
            >
              <div className="flex items-start gap-2">
                <AlertIcon className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1">
                  {trimmed.split('\n').map((line, lIdx) => (
                    <div key={lIdx} className="leading-relaxed">
                      {renderInlineContent(line.replace(/^[🚨⚠️💡🎯]\s*/, ''))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        }

        // 4. Code Blocks (```lang ... ```)
        if (trimmed.startsWith('```') && trimmed.endsWith('```')) {
          const codeLines = trimmed.split('\n');
          const lang = codeLines[0].replace('```', '') || 'code';
          const codeContent = codeLines.slice(1, -1).join('\n');
          return (
            <div
              key={blockIdx}
              className="rounded-xl overflow-hidden border border-border/80 bg-[#141416] text-[#e4e4e7] font-mono text-[11px]"
            >
              <div className="px-3 py-1 bg-secondary/40 border-b border-border/60 text-[10px] text-muted-foreground uppercase flex justify-between items-center">
                <span>{lang}</span>
              </div>
              <pre className="p-3 overflow-x-auto leading-relaxed">
                <code>{codeContent}</code>
              </pre>
            </div>
          );
        }

        // 5. Numbered List or Bulleted lines
        const linesInBlock = trimmed.split('\n');
        const isList = linesInBlock.some(l => /^(?:\d+\.|\-|\*)\s+/.test(l.trim()));

        if (isList) {
          return (
            <div key={blockIdx} className="space-y-1.5">
              {linesInBlock.map((line, lIdx) => {
                const lineTrimmed = line.trim();
                const numMatch = lineTrimmed.match(/^(\d+)\.\s+(.*)/);
                const bulletMatch = lineTrimmed.match(/^(?:-|\*)\s+(.*)/);

                if (numMatch) {
                  return (
                    <div key={lIdx} className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-primary/15 text-primary border border-primary/20 flex items-center justify-center font-bold text-[10px] flex-shrink-0 mt-0.5">
                        {numMatch[1]}
                      </span>
                      <div className="flex-1 leading-relaxed">
                        {renderInlineContent(numMatch[2])}
                      </div>
                    </div>
                  );
                }

                if (bulletMatch) {
                  return (
                    <div key={lIdx} className="flex items-start gap-2">
                      <ChevronRight className="w-3.5 h-3.5 text-primary flex-shrink-0 mt-0.5" />
                      <div className="flex-1 leading-relaxed">
                        {renderInlineContent(bulletMatch[1])}
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={lIdx} className="leading-relaxed">
                    {renderInlineContent(lineTrimmed)}
                  </div>
                );
              })}
            </div>
          );
        }

        // 6. Regular Paragraph
        return (
          <p key={blockIdx} className="leading-relaxed text-foreground/90">
            {renderInlineContent(trimmed)}
          </p>
        );
      })}
    </div>
  );
}
