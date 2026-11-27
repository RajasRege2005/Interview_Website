'use client';

import React, { useState, useEffect, useRef, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import CodeEditor from '@/components/CodeEditor';
import AiFeedbackView from '@/components/AiFeedbackView';
import {
  CURATED_CODING_PROBLEMS,
  CodingProblem,
  executeCodeInBrowser,
  TestSuiteResult,
  TestCase,
  SupportedLanguage,
  getRandomProblem,
  getDifficultyFromTimestamp,
  markQuestionSolved
} from '@/lib/codingTestEngine';
import {
  Play,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowLeft,
  RotateCcw,
  Sparkles,
  Send,
  Terminal,
  FileCode2,
  Lightbulb,
  Check,
  ChevronRight,
  Pause,
  ExternalLink,
  Bot,
  Shuffle,
  Copy,
  X
} from 'lucide-react';

function LiveCodingInterviewContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const isRandom = searchParams.get('random') === 'true';
  const problemSlugParam = searchParams.get('slug') || searchParams.get('problem') || (isRandom ? 'random' : 'two-sum');
  const durationParam = parseInt(searchParams.get('duration') || '30', 10);

  // Selected Problem
  const [problem, setProblem] = useState<CodingProblem>(() => {
    if (isRandom || problemSlugParam === 'random') {
      return getRandomProblem();
    }
    const found = CURATED_CODING_PROBLEMS.find(p => p.titleSlug === problemSlugParam);
    return found || CURATED_CODING_PROBLEMS[0];
  });

  // Language state (Supports JavaScript, TypeScript, Python, C++, Java)
  const [language, setLanguage] = useState<SupportedLanguage>('javascript');
  const [code, setCode] = useState<string>(problem.starterCode.javascript);

  // Timer state (seconds)
  const totalDurationSeconds = durationParam * 60;
  const [timeLeft, setTimeLeft] = useState(totalDurationSeconds);
  const [isTimerPaused, setIsTimerPaused] = useState(false);

  // Left panel tab: 'problem' | 'hints' | 'custom'
  const [leftTab, setLeftTab] = useState<'problem' | 'hints' | 'custom'>('problem');
  const [revealedHints, setRevealedHints] = useState<number[]>([]);

  // Right panel bottom tab: 'tests' | 'console'
  const [consoleTab, setConsoleTab] = useState<'tests' | 'console'>('tests');

  // Test execution state
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [testSuiteResult, setTestSuiteResult] = useState<TestSuiteResult | null>(null);
  const [customInput, setCustomInput] = useState('');
  const [submissionComplete, setSubmissionComplete] = useState<any>(null);

  // Grok AI Mentor Assistant State
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResponse, setAiResponse] = useState<string>('');
  const [aiProvider, setAiProvider] = useState<string>('Grok (xAI)');
  const [activeAction, setActiveAction] = useState<'explain_problem' | 'debug_error' | 'hint'>('debug_error');
  const [copiedAi, setCopiedAi] = useState(false);

  // Redirect unauthenticated user
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [authLoading, user, router]);

  // Load problem details if not in curated list
  useEffect(() => {
    if (isRandom || problemSlugParam === 'random') {
      const dynamicProb = getRandomProblem();
      setProblem(dynamicProb);
      setCode(dynamicProb.starterCode[language]);
      return;
    }

    const curated = CURATED_CODING_PROBLEMS.find(p => p.titleSlug === problemSlugParam);
    if (curated) {
      setProblem(curated);
      setCode(curated.starterCode[language]);
    } else {
      // Fetch from Supabase or Leetcode API
      const fetchCustom = async () => {
        try {
          const { data } = await supabase
            .from('coding_questions')
            .select('*')
            .eq('title_slug', problemSlugParam)
            .single();

          if (data) {
            const fallbackProblem: CodingProblem = {
              id: String(data.id),
              title: data.title,
              titleSlug: data.title_slug,
              difficulty: data.difficulty || 'Medium',
              category: 'Algorithms',
              description: data.content?.replace(/<[^>]+>/g, ' ').slice(0, 400) || 'Solve the given technical challenge.',
              examples: [
                { input: 'Sample Input', output: 'Sample Output' }
              ],
              constraints: ['Standard algorithmic constraints apply'],
              hints: typeof data.hints === 'string' ? JSON.parse(data.hints) : data.hints || [],
              starterCode: {
                javascript: `function solution(input) {\n  // Implement your algorithm\n  return input;\n}`,
                typescript: `function solution(input: any): any {\n  // Implement your algorithm\n  return input;\n}`,
                python: `class Solution:\n    def solution(self, input_val):\n        # Implement your algorithm\n        return input_val`,
                cpp: `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int solution(int input_val) {\n        return input_val;\n    }\n};`,
                java: `class Solution {\n    public int solution(int input_val) {\n        return input_val;\n    }\n}`
              },
              functionName: 'solution',
              testCases: [
                { id: 1, input: '1', expectedOutput: '1' }
              ]
            };
            setProblem(fallbackProblem);
            setCode(fallbackProblem.starterCode[language]);
          }
        } catch (e) {
          console.error(e);
        }
      };
      fetchCustom();
    }
  }, [problemSlugParam, isRandom]);

  // Handle language switch
  const handleLanguageChange = (newLang: SupportedLanguage) => {
    setLanguage(newLang);
    setCode(problem.starterCode[newLang]);
    setTestSuiteResult(null);
  };

  // Timer countdown
  useEffect(() => {
    if (isTimerPaused || timeLeft <= 0 || submissionComplete) return;

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isTimerPaused, timeLeft, submissionComplete]);

  // Format time mm:ss
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const isTimeCritical = timeLeft < 300;

  // Run Code against visible test cases
  const handleRunCode = async () => {
    setIsRunning(true);
    setConsoleTab('tests');
    try {
      const activeTests = [...problem.testCases.filter(t => !t.isHidden)];
      if (customInput.trim()) {
        activeTests.push({
          id: 'custom',
          input: customInput.trim(),
          expectedOutput: '(Custom Evaluation)'
        });
      }

      const res = await executeCodeInBrowser(code, problem.functionName, activeTests, language);
      setTestSuiteResult(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsRunning(false);
    }
  };

  // Auto-submit on time expiry
  const handleAutoSubmit = () => {
    if (!submissionComplete) {
      handleSubmitSolution(true);
    }
  };

  // Grok LLM Assistant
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
          problemTitle: problem.title,
          problemDescription: problem.description,
          code,
          language,
          errorMessage: testSuiteResult?.results?.find(r => !r.passed)?.error || testSuiteResult?.results?.find(r => !r.passed)?.actualOutput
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
            ? `Unable to reach AI mentor: ${errJson.error}`
            : 'Unable to reach AI mentor. Please try again.'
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

  // Submit Solution for Final Interview Assessment
  const handleSubmitSolution = async (isTimeout = false) => {
    if (!user) return;
    setIsSubmitting(true);

    try {
      // Execute against ALL tests including hidden edge tests
      const res = await executeCodeInBrowser(code, problem.functionName, problem.testCases, language);
      setTestSuiteResult(res);

      const timeSpentSeconds = totalDurationSeconds - timeLeft;
      const timeSpentMinutes = Math.max(1, Math.round(timeSpentSeconds / 60));

      const testAccuracy = res.score;
      const timeEfficiency = Math.min(100, Math.round(100 - (timeSpentSeconds / totalDurationSeconds) * 40));
      const codeQualityScore = code.trim().length > 30 ? 90 : 50;

      const overallScore = Math.round(testAccuracy * 0.7 + timeEfficiency * 0.15 + codeQualityScore * 0.15);

      const feedbackSummary = `Technical Live Coding Assessment completed for "${problem.title}". ` +
        `Candidate achieved ${res.passedTests}/${res.totalTests} tests passed (${testAccuracy}%) ` +
        `using ${language.toUpperCase()} in ${timeSpentMinutes} minutes. ` +
        (res.allPassed
          ? 'Exceptional problem-solving and algorithmic precision.'
          : 'Solid attempt with opportunities for optimizing edge cases.');

      const analysisPayload = {
        type: 'live_coding',
        problemTitle: problem.title,
        problemSlug: problem.titleSlug,
        difficulty: problem.difficulty,
        language,
        timeSpentSeconds,
        totalDurationMinutes: durationParam,
        testSuiteResult: res,
        codeLength: code.length,
        submittedAt: new Date().toISOString()
      };

      // 1. Insert session record
      const { data: sessionData, error: sessionErr } = await supabase
        .from('interview_sessions')
        .insert({
          user_id: user.id,
          category: 'Technical Live Coding',
          question: `${problem.title} (${problem.difficulty})`,
          transcript: code,
          ai_analysis: JSON.stringify(analysisPayload)
        })
        .select('id')
        .single();

      if (sessionErr) throw sessionErr;

      // 2. Insert report record
      if (sessionData) {
        await supabase
          .from('interview_reports')
          .insert({
            session_id: sessionData.id,
            user_id: user.id,
            overall_score: overallScore,
            speech_score: codeQualityScore,
            content_score: testAccuracy,
            confidence_score: timeEfficiency,
            feedback: feedbackSummary
          });
      }

      // 3. Mark in user_coding_progress if passing
      if (res.allPassed) {
        await markQuestionSolved(
          supabase,
          user.id,
          problem.titleSlug,
          problem.title,
          code,
          language,
          problem.difficulty
        );
      }

      setSubmissionComplete({
        overallScore,
        testAccuracy,
        timeSpentMinutes,
        passedTests: res.passedTests,
        totalTests: res.totalTests,
        isTimeout,
        sessionId: sessionData?.id
      });
    } catch (err: any) {
      console.error('Submission error:', err);
      alert('Error saving assessment report: ' + (err.message || 'Please try again'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleHint = (index: number) => {
    setRevealedHints(prev =>
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };

  return (
    <div className="min-h-screen bg-background flex flex-col pt-16">
      {/* Top Test Header Bar */}
      <header className="border-b border-border bg-card/70 backdrop-blur-md sticky top-16 z-30 px-4 md:px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          {/* Left: Back & Problem Info */}
          <div className="flex items-center gap-3">
            <Link
              href="/interview"
              className="p-1.5 rounded-lg border border-border bg-secondary/50 hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
              title="Exit test"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-semibold text-foreground text-sm md:text-base leading-tight">
                  {problem.title}
                </h1>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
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
              <p className="text-xs text-muted-foreground">Technical Live Coding Assessment</p>
            </div>
          </div>

          {/* Center: Timer */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-sm font-semibold transition-all ${
                isTimeCritical
                  ? 'bg-red-500/10 text-red-400 border-red-500/30 animate-pulse'
                  : 'bg-secondary/70 text-foreground border-border'
              }`}
            >
              <Clock className={`w-4 h-4 ${isTimeCritical ? 'text-red-400' : 'text-primary'}`} />
              <span>{formatTime(timeLeft)}</span>
            </div>
            <button
              onClick={() => setIsTimerPaused(!isTimerPaused)}
              className="p-1.5 rounded-lg border border-border bg-secondary/40 hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors hidden sm:block"
              title={isTimerPaused ? 'Resume Timer' : 'Pause Timer'}
            >
              {isTimerPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Right: Language, Grok Mentor & Action Buttons */}
          <div className="flex items-center gap-2">
            <select
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value as SupportedLanguage)}
              className="text-xs bg-secondary border border-border rounded-lg px-2.5 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="javascript">JavaScript</option>
              <option value="typescript">TypeScript</option>
              <option value="python">Python 3</option>
              <option value="cpp">C++ (C++17)</option>
              <option value="java">Java 17</option>
            </select>

            <button
              onClick={() => handleAskGrok('explain_problem')}
              className="px-3 py-1.5 rounded-lg border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors"
              title="Get assistance from Grok"
            >
              <Bot className="w-3.5 h-3.5 text-primary" />
              <span className="hidden sm:inline">Ask Grok</span>
            </button>

            <button
              onClick={handleRunCode}
              disabled={isRunning || isSubmitting}
              className="px-3.5 py-1.5 rounded-lg border border-border bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
              <span>{isRunning ? 'Running...' : 'Run'}</span>
            </button>

            <button
              onClick={() => handleSubmitSolution(false)}
              disabled={isSubmitting || isRunning}
              className="px-4 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Evaluating...' : 'Submit'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Coding Workspace */}
      <div className="flex-1 max-w-7xl mx-auto w-full px-4 md:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Problem Details & Tabs (5 cols) */}
        <div className="lg:col-span-5 flex flex-col bg-card border border-border rounded-2xl overflow-hidden shadow-sm h-[calc(100vh-140px)]">
          {/* Navigation Tabs */}
          <div className="flex border-b border-border bg-secondary/30 px-3 pt-2 gap-1">
            <button
              onClick={() => setLeftTab('problem')}
              className={`px-3 py-1.5 text-xs font-medium rounded-t-lg transition-colors flex items-center gap-1.5 ${
                leftTab === 'problem'
                  ? 'bg-card text-foreground border-t border-x border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5 text-primary" />
              Problem
            </button>
            <button
              onClick={() => setLeftTab('hints')}
              className={`px-3 py-1.5 text-xs font-medium rounded-t-lg transition-colors flex items-center gap-1.5 ${
                leftTab === 'hints'
                  ? 'bg-card text-foreground border-t border-x border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
              Hints ({problem.hints.length})
            </button>
            <button
              onClick={() => setLeftTab('custom')}
              className={`px-3 py-1.5 text-xs font-medium rounded-t-lg transition-colors flex items-center gap-1.5 ${
                leftTab === 'custom'
                  ? 'bg-card text-foreground border-t border-x border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Terminal className="w-3.5 h-3.5 text-sky-400" />
              Custom Input
            </button>
          </div>

          {/* Left Tab Content */}
          <div className="flex-1 p-5 overflow-y-auto space-y-5 text-sm text-muted-foreground leading-relaxed">
            {leftTab === 'problem' && (
              <>
                <div>
                  <h2 className="text-base font-semibold text-foreground mb-2">Description</h2>
                  <div className="whitespace-pre-line text-foreground/90 font-sans">
                    {problem.description}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    Examples
                  </h3>
                  {problem.examples.map((ex, idx) => (
                    <div
                      key={idx}
                      className="bg-secondary/40 border border-border/80 rounded-xl p-3.5 space-y-1.5 text-xs font-mono"
                    >
                      <div className="text-foreground">
                        <span className="text-primary font-semibold">Input: </span>
                        {ex.input}
                      </div>
                      <div className="text-foreground">
                        <span className="text-emerald-400 font-semibold">Output: </span>
                        {ex.output}
                      </div>
                      {ex.explanation && (
                        <div className="text-muted-foreground font-sans pt-1 border-t border-border/40 text-[11px]">
                          <span className="font-semibold text-foreground/80">Explanation: </span>
                          {ex.explanation}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {problem.constraints && problem.constraints.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Constraints
                    </h3>
                    <ul className="list-disc list-inside space-y-1 text-xs text-muted-foreground font-mono">
                      {problem.constraints.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}

            {leftTab === 'hints' && (
              <div className="space-y-3">
                <h2 className="text-base font-semibold text-foreground mb-2">Interview Hints</h2>
                <p className="text-xs text-muted-foreground mb-4">
                  Stuck? Reveal progressive hints one by one. Try to solve the problem before unlocking.
                </p>
                {problem.hints.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">No hints available for this problem.</p>
                ) : (
                  problem.hints.map((hint, idx) => {
                    const isRevealed = revealedHints.includes(idx);
                    return (
                      <div
                        key={idx}
                        className="border border-border rounded-xl overflow-hidden bg-secondary/30 transition-all"
                      >
                        <button
                          onClick={() => toggleHint(idx)}
                          className="w-full px-4 py-3 text-left flex items-center justify-between text-xs font-medium text-foreground hover:bg-secondary/50"
                        >
                          <span className="flex items-center gap-2">
                            <Lightbulb className={`w-3.5 h-3.5 ${isRevealed ? 'text-amber-400' : 'text-muted-foreground'}`} />
                            Hint {idx + 1}
                          </span>
                          <span className="text-[10px] text-muted-foreground uppercase">
                            {isRevealed ? 'Hide' : 'Reveal'}
                          </span>
                        </button>
                        {isRevealed && (
                          <div className="px-4 pb-3 pt-1 text-xs text-muted-foreground border-t border-border/40 leading-relaxed font-sans">
                            {hint}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {leftTab === 'custom' && (
              <div className="space-y-4">
                <h2 className="text-base font-semibold text-foreground">Custom Test Arguments</h2>
                <p className="text-xs text-muted-foreground">
                  Provide custom arguments for <code className="text-primary">{problem.functionName}</code> to test edge cases.
                </p>
                <div>
                  <label className="text-xs font-medium text-foreground block mb-1">
                    Function Inputs (comma separated):
                  </label>
                  <textarea
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="e.g. [2,7,11,15], 9"
                    rows={4}
                    className="w-full bg-secondary/50 border border-border rounded-xl p-3 text-xs font-mono text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <button
                  onClick={handleRunCode}
                  disabled={isRunning || !customInput.trim()}
                  className="w-full py-2 bg-primary/10 hover:bg-primary text-primary hover:text-primary-foreground border border-primary/20 rounded-xl text-xs font-medium transition-colors disabled:opacity-50"
                >
                  Run Custom Test
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Code Editor & Results Console (7 cols) */}
        <div className="lg:col-span-7 flex flex-col gap-4 h-[calc(100vh-140px)]">
          {/* Top: Code Editor */}
          <div className="flex-1 min-h-[300px]">
            <CodeEditor
              value={code}
              onChange={setCode}
              language={language}
              onReset={() => setCode(problem.starterCode[language])}
            />
          </div>

          {/* Bottom: Test Results / Console Output */}
          <div className="h-[240px] bg-card border border-border rounded-2xl flex flex-col overflow-hidden shadow-sm">
            {/* Header Tabs */}
            <div className="flex items-center justify-between border-b border-border bg-secondary/40 px-4 py-2">
              <div className="flex gap-2">
                <button
                  onClick={() => setConsoleTab('tests')}
                  className={`text-xs font-medium px-2.5 py-1 rounded-md transition-colors flex items-center gap-1.5 ${
                    consoleTab === 'tests'
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Test Results
                  {testSuiteResult && (
                    <span
                      className={`ml-1 text-[10px] px-1.5 py-0.2 rounded-full ${
                        testSuiteResult.allPassed
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-rose-500/20 text-rose-400'
                      }`}
                    >
                      {testSuiteResult.passedTests}/{testSuiteResult.totalTests}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => setConsoleTab('console')}
                  className={`text-xs font-medium px-2.5 py-1 rounded-md transition-colors flex items-center gap-1.5 ${
                    consoleTab === 'console'
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  Execution Logs
                </button>
              </div>

              {testSuiteResult && (
                <div className="text-[11px] text-muted-foreground font-mono">
                  Runtime: <span className="text-foreground">{testSuiteResult.executionTimeMs} ms</span>
                </div>
              )}
            </div>

            {/* Console Content */}
            <div className="flex-1 p-3.5 overflow-y-auto font-mono text-xs">
              {consoleTab === 'tests' && (
                <div>
                  {!testSuiteResult ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground py-8">
                      <Play className="w-6 h-6 mb-2 text-muted-foreground/60" />
                      <p className="text-xs">Click &quot;Run&quot; to test your solution against test cases.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {testSuiteResult.results.map((res, i) => (
                        <div
                          key={i}
                          className={`border rounded-xl p-3 text-xs ${
                            res.passed
                              ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/5 border-rose-500/20 text-rose-300'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold flex items-center gap-1.5">
                              {res.passed ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                              )}
                              Test Case #{i + 1}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {res.executionTimeMs}ms
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 text-[11px] mt-2 font-mono">
                            <div className="bg-background/40 p-2 rounded border border-border/40">
                              <span className="text-muted-foreground block text-[10px] uppercase">Input</span>
                              <span className="text-foreground truncate block">{res.input}</span>
                            </div>
                            <div className="bg-background/40 p-2 rounded border border-border/40">
                              <span className="text-muted-foreground block text-[10px] uppercase">Expected</span>
                              <span className="text-foreground truncate block">{res.expectedOutput}</span>
                            </div>
                          </div>

                          {!res.passed && (
                            <div className="mt-2 p-2 rounded bg-rose-950/30 border border-rose-900/40 text-rose-300 text-[11px]">
                              <span className="text-[10px] uppercase font-bold block text-rose-400">Output / Error</span>
                              <span>{res.actualOutput || res.error}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {consoleTab === 'console' && (
                <div className="space-y-2">
                  {!testSuiteResult || !testSuiteResult.results.some(r => r.logs && r.logs.length > 0) ? (
                    <div className="text-muted-foreground text-xs py-4 text-center">
                      No console output recorded. Use print / log statements in your code to trace output.
                    </div>
                  ) : (
                    testSuiteResult.results.map((r, i) => (
                      r.logs && r.logs.length > 0 ? (
                        <div key={i} className="space-y-1">
                          <span className="text-muted-foreground text-[10px]">Test #{i + 1} stdout:</span>
                          <div className="bg-secondary/40 p-2 rounded border border-border text-foreground">
                            {r.logs.map((log, idx) => (
                              <div key={idx}>{log}</div>
                            ))}
                          </div>
                        </div>
                      ) : null
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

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
                  <p className="text-[11px] text-muted-foreground">Line-by-line inspection & real-time guidance</p>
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

      {/* Submission Success & Assessment Report Modal */}
      {submissionComplete && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-3xl max-w-lg w-full p-8 shadow-2xl space-y-6 text-center animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto text-primary">
              <Sparkles className="w-8 h-8" />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-foreground">Assessment Complete!</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Your live coding performance has been evaluated and saved to your reports.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-secondary/50 border border-border rounded-2xl p-4">
                <span className="text-xs text-muted-foreground block">Overall Score</span>
                <span className="text-2xl font-bold text-primary mt-1 block">
                  {submissionComplete.overallScore}/100
                </span>
              </div>
              <div className="bg-secondary/50 border border-border rounded-2xl p-4">
                <span className="text-xs text-muted-foreground block">Tests Passed</span>
                <span className="text-2xl font-bold text-emerald-400 mt-1 block">
                  {submissionComplete.passedTests}/{submissionComplete.totalTests}
                </span>
              </div>
              <div className="bg-secondary/50 border border-border rounded-2xl p-4">
                <span className="text-xs text-muted-foreground block">Time Spent</span>
                <span className="text-2xl font-bold text-foreground mt-1 block">
                  {submissionComplete.timeSpentMinutes}m
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link href="/reports" className="flex-1">
                <button className="w-full py-3 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold rounded-xl text-sm transition-all shadow-md">
                  View Full Report
                </button>
              </Link>
              <Link href="/interview" className="flex-1">
                <button className="w-full py-3 bg-secondary hover:bg-secondary/80 text-foreground font-semibold rounded-xl text-sm transition-all border border-border">
                  Back to Interviews
                </button>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LiveCodingInterviewPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-muted-foreground">Loading coding interview session...</div>}>
      <LiveCodingInterviewContent />
    </Suspense>
  );
}
