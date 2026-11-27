'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import CodeEditor from '@/components/CodeEditor';
import AiFeedbackView from '@/components/AiFeedbackView';
import {
  CURATED_CODING_PROBLEMS,
  SupportedLanguage,
  executeCodeInBrowser,
  TestSuiteResult,
  markQuestionSolved
} from '@/lib/codingTestEngine';
import {
  Code2,
  Play,
  ArrowLeft,
  Sparkles,
  Bot,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Send,
  X,
  FileCode2,
  Lightbulb,
  CheckCheck
} from 'lucide-react';

export default function CodingChallengePage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [problem, setProblem] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<SupportedLanguage>('javascript');
  const [code, setCode] = useState<string>('');
  const [testResult, setTestResult] = useState<TestSuiteResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSolved, setIsSolved] = useState(false);
  const [isSubmitMode, setIsSubmitMode] = useState(false);

  // Grok AI Mentor State
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<string>('');
  const [aiProvider, setAiProvider] = useState<string>('Grok (xAI)');
  const [activeAction, setActiveAction] = useState<'explain_problem' | 'debug_error' | 'hint'>('debug_error');
  const [copiedAi, setCopiedAi] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [authLoading, user, router]);

  const slug = params.slug as string;
  const curated = CURATED_CODING_PROBLEMS.find((p) => p.titleSlug === slug);

  // Load problem details and check solved status
  useEffect(() => {
    const fetchProblem = async () => {
      if (!slug) return;
      setLoading(true);

      // Check if user already solved this question
      if (user) {
        try {
          const { data } = await supabase
            .from('user_coding_progress')
            .select('done')
            .eq('user_id', user.id)
            .eq('title_slug', slug)
            .eq('done', true)
            .maybeSingle();

          if (data?.done) {
            setIsSolved(true);
          }
        } catch (e) {
          console.warn('Could not query user progress:', e);
        }
      }

      if (curated) {
        setProblem({
          frontend_id: curated.id === 'two-sum' ? '1' : curated.id === 'valid-parentheses' ? '20' : '3',
          title: curated.title,
          title_slug: curated.titleSlug,
          difficulty: curated.difficulty,
          content: `<p>${curated.description.replace(/\n\n/g, '</p><p>')}</p>`,
          hints: curated.hints,
          topic_tags: [curated.category],
          starterCode: curated.starterCode,
          url: ''
        });
        setCode(curated.starterCode[language]);
        setLoading(false);
        return;
      }

      // Check Supabase or Leetcode API
      try {
        const { data, error } = await supabase
          .from('coding_questions')
          .select('*')
          .eq('title_slug', slug)
          .single();

        if (error || !data) {
          const res = await fetch(`/api/leetcode?slug=${slug}`);
          if (res.ok) {
            const apiData = await res.json();
            if (apiData.problem) {
              setProblem(apiData.problem);
              setCode(getDefaultStarterCode(language, 'solution'));
              setLoading(false);
              return;
            }
          }
        } else {
          setProblem(data);
          setCode(getDefaultStarterCode(language, 'solution'));
        }
      } catch (e) {
        console.warn('Problem load fallback:', e);
      }
      setLoading(false);
    };

    fetchProblem();
  }, [slug, curated, user]);

  const handleLanguageChange = (newLang: SupportedLanguage) => {
    setLanguage(newLang);
    if (problem?.starterCode?.[newLang]) {
      setCode(problem.starterCode[newLang]);
    } else {
      setCode(getDefaultStarterCode(newLang, curated?.functionName || 'solution'));
    }
    setTestResult(null);
  };

  // Run Sample Tests
  const handleRunPractice = async () => {
    setIsRunning(true);
    setIsSubmitMode(false);
    try {
      const funcName = curated?.functionName || 'solution';
      const tests = curated?.testCases?.filter((t) => !t.isHidden) || [
        { id: 1, input: '1', expectedOutput: '1' }
      ];
      const res = await executeCodeInBrowser(code, funcName, tests, language);
      setTestResult(res);
    } catch (e) {
      console.error(e);
    } finally {
      setIsRunning(false);
    }
  };

  // Submit Solution against ALL test cases (including hidden edge cases) & Mark Solved
  const handleSubmitPractice = async () => {
    setIsSubmitting(true);
    setIsSubmitMode(true);
    try {
      const funcName = curated?.functionName || 'solution';
      const allTests = curated?.testCases || [{ id: 1, input: '1', expectedOutput: '1' }];
      const res = await executeCodeInBrowser(code, funcName, allTests, language);
      setTestResult(res);

      if (res.allPassed && user) {
        const marked = await markQuestionSolved(
          supabase,
          user.id,
          slug,
          problem.title,
          code,
          language,
          problem.difficulty
        );
        if (marked) {
          setIsSolved(true);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Call Groq / Grok LLM Assistant
  const handleAskGrok = async (action: 'explain_problem' | 'debug_error' | 'hint') => {
    setActiveAction(action);
    setAiLoading(true);
    setAiAssistantOpen(true);
    try {
      const res = await fetch('/api/ai/coding-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          problemTitle: problem?.title,
          problemDescription: problem?.content?.replace(/<[^>]+>/g, ' '),
          code,
          language,
          errorMessage:
            testResult?.results?.find((r) => !r.passed)?.error ||
            testResult?.results?.find((r) => !r.passed)?.actualOutput
        })
      });

      if (res.ok) {
        const data = await res.json();
        setAiResponse(data.response || 'No feedback generated.');
        if (data.provider) setAiProvider(data.provider);
      } else {
        const errJson = await res.json().catch(() => null);
        console.error('AI mentor request failed:', errJson);
        setAiResponse(
          errJson?.error
            ? `Unable to connect to AI mentor: ${errJson.error}`
            : 'Unable to connect to AI mentor. Please try again.'
        );
      }
    } catch (err: any) {
      setAiResponse('Mentor request error: ' + err.message);
    } finally {
      setAiLoading(false);
    }
  };

  const handleCopyAiResponse = async () => {
    try {
      await navigator.clipboard.writeText(aiResponse);
      setCopiedAi(true);
      setTimeout(() => setCopiedAi(false), 2000);
    } catch (e) {
      console.error(e);
    }
  };

  if (loading || authLoading) {
    return <div className="max-w-4xl mx-auto p-12 text-center text-sm text-muted-foreground">Loading challenge details...</div>;
  }

  if (!problem) {
    return (
      <div className="max-w-4xl mx-auto p-12 text-center space-y-4">
        <h1 className="text-xl font-bold">Problem Not Found</h1>
        <Link href="/coding" className="text-primary hover:underline text-xs flex items-center justify-center gap-1.5">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Challenges
        </Link>
      </div>
    );
  }

  const tags = typeof problem.topic_tags === 'string' ? JSON.parse(problem.topic_tags) : problem.topic_tags || [];
  const hints = typeof problem.hints === 'string' ? JSON.parse(problem.hints) : problem.hints || [];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Link href="/coding" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1.5 group w-max transition-colors">
          <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" /> Back to Challenges
        </Link>

        <div className="flex items-center gap-3">
          <button
            onClick={() => handleAskGrok('explain_problem')}
            className="px-3.5 py-2 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <Bot className="w-3.5 h-3.5 text-primary" />
            <span>AI Code Mentor</span>
          </button>

          <Link href={`/interview/coding?slug=${slug}&duration=30`}>
            <button className="px-4 py-2 bg-secondary hover:bg-secondary/80 border border-border font-semibold text-xs rounded-xl transition-all shadow-sm flex items-center gap-2">
              <Play className="w-3.5 h-3.5 fill-current text-primary" />
              <span>Timed Sprint (30m)</span>
            </button>
          </Link>
        </div>
      </div>

      {/* Problem Header Card */}
      <div className="bg-card border border-border/80 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border/60">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold text-foreground">
                {problem.frontend_id ? `#${problem.frontend_id} ` : ''}{problem.title}
              </h1>
              {isSolved && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                  <CheckCheck className="w-3 h-3" />
                  Solved
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Algorithmic Practice Playground</p>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold border ${
              problem.difficulty === 'Easy'
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                : problem.difficulty === 'Medium'
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
            }`}
          >
            {problem.difficulty}
          </span>
        </div>

        {tags.length > 0 && (
          <div className="flex gap-1.5 flex-wrap">
            {tags.map((tag: any, idx: number) => (
              <span key={idx} className="bg-secondary/60 border border-border/50 px-2.5 py-0.5 rounded-lg text-xs text-muted-foreground font-medium">
                {tag.name || tag}
              </span>
            ))}
          </div>
        )}

        {/* Problem Description */}
        <div
          className="prose prose-invert max-w-none text-sm text-foreground/90 font-sans leading-relaxed
                    prose-pre:bg-secondary/40 prose-pre:text-foreground prose-pre:border prose-pre:border-border/60 prose-pre:rounded-xl
                    prose-code:text-primary prose-code:bg-secondary/60 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md"
          dangerouslySetInnerHTML={{ __html: problem.content }}
        />
      </div>

      {/* Interactive Code Playground */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-primary" />
            <h2 className="text-base font-bold text-foreground">Code Workspace</h2>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Language Switcher */}
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value as SupportedLanguage)}
              className="text-xs bg-secondary border border-border rounded-lg px-2.5 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
            >
              <option value="javascript">JavaScript</option>
              <option value="typescript">TypeScript</option>
              <option value="python">Python 3</option>
              <option value="cpp">C++ (C++17)</option>
              <option value="java">Java 17</option>
            </select>

            <button
              onClick={() => handleAskGrok('debug_error')}
              className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary/80 text-foreground border border-border text-xs font-medium flex items-center gap-1.5 transition-colors"
              title="Inspect lines with AI Mentor"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Debug Lines</span>
            </button>

            {/* Run Tests Button */}
            <button
              onClick={handleRunPractice}
              disabled={isRunning || isSubmitting}
              className="px-3.5 py-1.5 rounded-lg border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-semibold flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              <Play className="w-3 h-3 text-emerald-400 fill-emerald-400" />
              <span>{isRunning ? 'Running...' : 'Run Tests'}</span>
            </button>

            {/* Submit Solution Button */}
            <button
              onClick={handleSubmitPractice}
              disabled={isSubmitting || isRunning}
              className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-50"
            >
              <Send className="w-3 h-3" />
              <span>{isSubmitting ? 'Evaluating...' : 'Submit Solution'}</span>
            </button>
          </div>
        </div>

        {/* Code Editor with Auto-bracket completion, tab & smart indent */}
        <div className="h-96">
          <CodeEditor
            value={code}
            onChange={setCode}
            language={language}
            onReset={() => {
              if (problem?.starterCode?.[language]) setCode(problem.starterCode[language]);
              else setCode(getDefaultStarterCode(language, curated?.functionName || 'solution'));
            }}
          />
        </div>

        {/* Test / Submission Results Bar */}
        {testResult && (
          <div className="p-4 bg-card border border-border/80 rounded-2xl space-y-3 text-xs font-mono shadow-sm">
            <div className="flex items-center justify-between font-semibold">
              <div className="flex items-center gap-2">
                {testResult.allPassed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400" />
                )}
                <span className={testResult.allPassed ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                  {testResult.allPassed
                    ? isSubmitMode
                      ? '✓ Accepted! All test cases passed & marked as completed'
                      : '✓ All Sample Tests Passed'
                    : `✗ ${testResult.passedTests}/${testResult.totalTests} Test Cases Passed`}
                </span>
              </div>
              <span className="text-muted-foreground">{testResult.executionTimeMs} ms</span>
            </div>

            {testResult.allPassed && isSubmitMode && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-300 text-xs font-sans flex items-center justify-between">
                <span>Great job! Your solution passed all test assertions and has been recorded in your coding progress.</span>
                <span className="font-semibold text-emerald-400">Score: {testResult.score}%</span>
              </div>
            )}

            {/* Render any failing tests */}
            {testResult.results.some((r) => !r.passed) && (
              <div className="space-y-2 pt-1 font-sans">
                {testResult.results
                  .filter((r) => !r.passed)
                  .slice(0, 2)
                  .map((failCase, i) => (
                    <div key={i} className="p-3 rounded-xl bg-rose-950/30 border border-rose-900/40 text-xs space-y-1">
                      <div className="text-rose-300 font-semibold font-mono">
                        Test #{failCase.testId}: {failCase.error || 'Failed output comparison'}
                      </div>
                      <div className="text-muted-foreground font-mono text-[11px]">
                        Input: <code className="text-foreground">{failCase.input}</code>
                      </div>
                      <div className="text-muted-foreground font-mono text-[11px]">
                        Expected: <code className="text-emerald-400">{failCase.expectedOutput}</code> | Actual:{' '}
                        <code className="text-rose-400">{failCase.actualOutput}</code>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hints Accordion */}
      {hints.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wide">Hints</h3>
          <div className="grid gap-2">
            {hints.map((hint: string, index: number) => (
              <details key={index} className="bg-card border border-border/80 rounded-xl overflow-hidden group">
                <summary className="p-3.5 text-xs font-medium cursor-pointer list-none flex justify-between items-center text-foreground hover:bg-secondary/30">
                  <span>Hint #{index + 1}</span>
                  <span className="text-[10px] text-muted-foreground uppercase transition-transform group-open:rotate-180">
                    ▼
                  </span>
                </summary>
                <div
                  className="p-4 pt-1 text-xs text-muted-foreground border-t border-border/40 font-sans leading-relaxed"
                  dangerouslySetInnerHTML={{ __html: hint }}
                />
              </details>
            ))}
          </div>
        </div>
      )}

      {/* Grok AI Mentor Assistant Modal */}
      {aiAssistantOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-sm flex items-center gap-2">
                    <span>AI Code Mentor</span>
                    <span className="text-[11px] font-normal text-primary px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20">
                      {aiProvider}
                    </span>
                  </h3>
                  <p className="text-[11px] text-muted-foreground">Line-by-line inspection & real-time debugging</p>
                </div>
              </div>
              <button
                onClick={() => setAiAssistantOpen(false)}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Action Selector */}
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => handleAskGrok('explain_problem')}
                className={`py-2 px-3 text-xs font-medium rounded-xl border transition-all ${
                  activeAction === 'explain_problem'
                    ? 'bg-primary text-primary-foreground border-primary font-semibold'
                    : 'bg-secondary text-muted-foreground hover:text-foreground border-border'
                }`}
              >
                💡 Explain Problem
              </button>
              <button
                onClick={() => handleAskGrok('debug_error')}
                className={`py-2 px-3 text-xs font-medium rounded-xl border transition-all ${
                  activeAction === 'debug_error'
                    ? 'bg-primary text-primary-foreground border-primary font-semibold'
                    : 'bg-secondary text-muted-foreground hover:text-foreground border-border'
                }`}
              >
                🛠️ Debug Line-by-Line
              </button>
              <button
                onClick={() => handleAskGrok('hint')}
                className={`py-2 px-3 text-xs font-medium rounded-xl border transition-all ${
                  activeAction === 'hint'
                    ? 'bg-primary text-primary-foreground border-primary font-semibold'
                    : 'bg-secondary text-muted-foreground hover:text-foreground border-border'
                }`}
              >
                🚀 Algorithmic Hint
              </button>
            </div>

            {/* AI Response Display */}
            <div className="relative p-5 bg-secondary/30 border border-border rounded-2xl text-xs font-sans leading-relaxed text-foreground max-h-96 overflow-y-auto">
              {aiLoading ? (
                <div className="py-12 text-center text-muted-foreground flex flex-col items-center gap-3">
                  <Sparkles className="w-6 h-6 text-primary animate-spin" />
                  <span className="font-medium text-xs">Analyzing your code lines with {aiProvider}...</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-border/40 pb-2">
                    <span className="text-[11px] font-mono text-muted-foreground uppercase tracking-wider font-semibold">
                      Live Feedback
                    </span>
                    <button
                      onClick={handleCopyAiResponse}
                      className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                    >
                      {copiedAi ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedAi ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <AiFeedbackView content={aiResponse} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function getDefaultStarterCode(lang: SupportedLanguage, funcName: string): string {
  switch (lang) {
    case 'python':
      return `class Solution:\n    def ${funcName}(self, input_val):\n        # Implement your algorithm\n        return input_val`;
    case 'cpp':
      return `#include <iostream>\n#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int ${funcName}(int input_val) {\n        // Implement your algorithm\n        return input_val;\n    }\n};`;
    case 'java':
      return `class Solution {\n    public int ${funcName}(int input_val) {\n        // Implement your algorithm\n        return input_val;\n    }\n}`;
    case 'typescript':
      return `function ${funcName}(inputVal: any): any {\n  // Implement your algorithm\n  return inputVal;\n}`;
    default:
      return `function ${funcName}(inputVal) {\n  // Implement your algorithm\n  return inputVal;\n}`;
  }
}
