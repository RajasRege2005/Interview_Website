'use client';

import React, { useRef, useState, useEffect } from 'react';
import { Copy, Check, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: string;
  onReset?: () => void;
  readOnly?: boolean;
}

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
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;

      const newValue = value.substring(0, start) + '  ' + value.substring(end);
      onChange(newValue);

      // Restore cursor position
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 2;
        }
      }, 0);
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
