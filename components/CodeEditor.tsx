'use client';

import React, { useRef, useState } from 'react';
import { Copy, Check, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: string;
  onReset?: () => void;
  readOnly?: boolean;
}

const BRACKET_PAIRS: Record<string, string> = {
  '(': ')',
  '[': ']',
  '{': '}',
  '"': '"',
  "'": "'",
  '`': '`'
};

const CLOSING_BRACKETS = new Set([')', ']', '}', '"', "'", '`']);

export default function CodeEditor({
  value,
  onChange,
  language,
  onReset,
  readOnly = false,
}: CodeEditorProps) {
  const [copied, setCopied] = useState(false);
  const [fontSize, setFontSize] = useState(14);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);

  const lines = value.split('\n');
  const lineCount = Math.max(lines.length, 18);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (readOnly) return;
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const hasSelection = start !== end;

    // 1. Tab & Shift+Tab indentation
    if (e.key === 'Tab') {
      e.preventDefault();

      if (hasSelection) {
        // Multi-line indent/dedent
        const beforeSelection = value.substring(0, start);
        const lastNewlineBefore = beforeSelection.lastIndexOf('\n');
        const lineStartIndex = lastNewlineBefore === -1 ? 0 : lastNewlineBefore + 1;

        const selectedText = value.substring(lineStartIndex, end);
        const selectedLines = selectedText.split('\n');

        let modifiedLines: string[];
        let charsChanged = 0;

        if (e.shiftKey) {
          // Dedent: remove up to 2 leading spaces per line
          modifiedLines = selectedLines.map((line) => {
            if (line.startsWith('  ')) {
              charsChanged -= 2;
              return line.substring(2);
            } else if (line.startsWith(' ')) {
              charsChanged -= 1;
              return line.substring(1);
            }
            return line;
          });
        } else {
          // Indent: add 2 leading spaces per line
          modifiedLines = selectedLines.map((line) => {
            charsChanged += 2;
            return '  ' + line;
          });
        }

        const replacement = modifiedLines.join('\n');
        const newValue = value.substring(0, lineStartIndex) + replacement + value.substring(end);
        onChange(newValue);

        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = lineStartIndex;
            textareaRef.current.selectionEnd = end + charsChanged;
          }
        }, 0);
      } else {
        // Single cursor indent: insert 2 spaces
        const newValue = value.substring(0, start) + '  ' + value.substring(end);
        onChange(newValue);

        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 2;
          }
        }, 0);
      }
      return;
    }

    // 2. Auto-Bracket / Quote Pairing & Selection Wrapping
    if (BRACKET_PAIRS[e.key]) {
      const openChar = e.key;
      const closeChar = BRACKET_PAIRS[openChar];

      // Over-typing closing character if same quote and next char matches
      if (!hasSelection && (openChar === '"' || openChar === "'" || openChar === '`')) {
        if (value[start] === openChar) {
          e.preventDefault();
          textarea.selectionStart = textarea.selectionEnd = start + 1;
          return;
        }
      }

      e.preventDefault();
      if (hasSelection) {
        // Wrap selected text: e.g. "foo" -> "(foo)"
        const selected = value.substring(start, end);
        const newValue = value.substring(0, start) + openChar + selected + closeChar + value.substring(end);
        onChange(newValue);
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = start + 1;
            textareaRef.current.selectionEnd = end + 1;
          }
        }, 0);
      } else {
        // Insert pair and place cursor between
        const newValue = value.substring(0, start) + openChar + closeChar + value.substring(end);
        onChange(newValue);
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 1;
          }
        }, 0);
      }
      return;
    }

    // 3. Over-typing closing bracket
    if (CLOSING_BRACKETS.has(e.key) && !hasSelection) {
      if (value[start] === e.key) {
        e.preventDefault();
        textarea.selectionStart = textarea.selectionEnd = start + 1;
        return;
      }
    }

    // 4. Backspace deletion of empty bracket/quote pair
    if (e.key === 'Backspace' && !hasSelection && start > 0) {
      const prevChar = value[start - 1];
      const nextChar = value[start];

      if (BRACKET_PAIRS[prevChar] === nextChar) {
        e.preventDefault();
        const newValue = value.substring(0, start - 1) + value.substring(start + 1);
        onChange(newValue);
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start - 1;
          }
        }, 0);
        return;
      }
    }

    // 5. Smart Enter key auto-indentation
    if (e.key === 'Enter') {
      e.preventDefault();
      const currentLineStart = value.lastIndexOf('\n', start - 1) + 1;
      const currentLine = value.substring(currentLineStart, start);
      const indentMatch = currentLine.match(/^[ \t]*/);
      const currentIndent = indentMatch ? indentMatch[0] : '';

      const prevChar = value[start - 1];
      const nextChar = value[start];

      // Case A: Between { and } -> Expand to 3 lines
      if (prevChar === '{' && nextChar === '}') {
        const innerIndent = currentIndent + '  ';
        const insertion = '\n' + innerIndent + '\n' + currentIndent;
        const newValue = value.substring(0, start) + insertion + value.substring(end);
        onChange(newValue);
        setTimeout(() => {
          if (textareaRef.current) {
            const newCursor = start + 1 + innerIndent.length;
            textareaRef.current.selectionStart = textareaRef.current.selectionEnd = newCursor;
          }
        }, 0);
        return;
      }

      // Case B: Line ends with '{', '(', '[', or ':' -> Increase indent
      const shouldIncreaseIndent = /[{\(\[:]\s*$/.test(currentLine);
      const extraIndent = shouldIncreaseIndent ? '  ' : '';
      const newIndent = currentIndent + extraIndent;

      const insertion = '\n' + newIndent;
      const newValue = value.substring(0, start) + insertion + value.substring(end);
      onChange(newValue);

      setTimeout(() => {
        if (textareaRef.current) {
          const newCursor = start + insertion.length;
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = newCursor;
        }
      }, 0);
      return;
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLTextAreaElement>) => {
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = e.currentTarget.scrollTop;
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#18181b] border border-border/80 rounded-xl overflow-hidden shadow-sm">
      {/* Editor Top Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-secondary/40 border-b border-border/60 text-xs">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/70" />
            <span className="w-2.5 h-2.5 rounded-full bg-green-500/70" />
          </div>
          <span className="text-muted-foreground font-mono ml-2 uppercase font-semibold">
            {language}
          </span>
          {readOnly && (
            <span className="bg-muted px-2 py-0.5 rounded text-[10px] text-muted-foreground">
              Read-Only
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-muted-foreground">
          <button
            type="button"
            onClick={() => setFontSize(s => Math.max(12, s - 1))}
            className="p-1 hover:text-foreground hover:bg-secondary rounded transition-colors"
            title="Decrease font size"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono w-6 text-center">{fontSize}</span>
          <button
            type="button"
            onClick={() => setFontSize(s => Math.min(20, s + 1))}
            className="p-1 hover:text-foreground hover:bg-secondary rounded transition-colors"
            title="Increase font size"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <div className="w-[1px] h-3.5 bg-border mx-1" />
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="p-1 hover:text-foreground hover:bg-secondary rounded transition-colors"
              title="Reset starter code"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="p-1 hover:text-foreground hover:bg-secondary rounded transition-colors"
            title="Copy code"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Editor Body with Line Numbers */}
      <div className="relative flex-1 flex overflow-hidden font-mono" style={{ fontSize: `${fontSize}px` }}>
        {/* Line Numbers column */}
        <div
          ref={lineNumbersRef}
          className="w-12 py-3 bg-[#131316] text-[#6b7280] select-none text-right pr-3 overflow-hidden border-r border-border/40 font-mono"
          style={{ lineHeight: '1.6rem' }}
        >
          {Array.from({ length: lineCount }).map((_, i) => (
            <div key={i} className="text-xs">
              {i + 1}
            </div>
          ))}
        </div>

        {/* Text Area */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onScroll={handleScroll}
          readOnly={readOnly}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          className="flex-1 py-3 px-4 bg-transparent text-[#e4e4e7] resize-none outline-none overflow-auto font-mono leading-[1.6rem] whitespace-pre tab-2 selection:bg-primary/20"
          placeholder="Write your code solution here..."
        />
      </div>
    </div>
  );
}
