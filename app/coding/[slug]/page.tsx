'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { ArrowLeft, Play, Code2, Clock, CheckCircle2, Terminal } from 'lucide-react';
import CodeEditor from '@/components/CodeEditor';
import { CURATED_CODING_PROBLEMS, executeCodeInBrowser, TestSuiteResult } from '@/lib/codingTestEngine';

export default function ProblemDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [problem, setProblem] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState<string>('');
  const [testResult, setTestResult] = useState<TestSuiteResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [authLoading, user, router]);

  const slug = params.slug as string;
  const curated = CURATED_CODING_PROBLEMS.find((p) => p.titleSlug === slug);

  useEffect(() => {
    const fetchProblem = async () => {
      if (!slug) return;
      setLoading(true);

      if (curated) {
        setProblem({
          frontend_id: '1',
          title: curated.title,
          title_slug: curated.titleSlug,
          difficulty: curated.difficulty,
          content: `<p>${curated.description.replace(/\n\n/g, '</p><p>')}</p>`,
          hints: curated.hints,
          topic_tags: [curated.category],
          url: ''
        });
        setCode(curated.starterCode.javascript);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('coding_questions')
        .select('*')
        .eq('title_slug', slug)
        .single();

      if (error) {
        console.error('Error fetching problem details:', error);
      } else {
        setProblem(data);
        setCode(`function solution(input) {\n  // Write your code here\n  return input;\n}`);
      }
      setLoading(false);
    };

    fetchProblem();
  }, [slug, curated]);

  const handleRunPractice = async () => {
    if (!curated) return;
    setIsRunning(true);
    try {
      const res = await executeCodeInBrowser(code, curated.functionName, curated.testCases, 'javascript');
      setTestResult(res);
    } catch (e) {
      console.error(e);
    } finally {
      setIsRunning(false);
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

        <Link href={`/interview/coding?slug=${slug}&duration=30`}>
          <button className="px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold text-xs rounded-xl transition-all shadow-sm flex items-center gap-2">
            <Play className="w-3.5 h-3.5 fill-current" />
            Start Timed Interview Test (30m)
          </button>
        </Link>
      </div>

      {/* Problem Header Card */}
      <div className="bg-card border border-border/80 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border/60">
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {problem.frontend_id ? `#${problem.frontend_id} ` : ''}{problem.title}
            </h1>
            <p className="text-xs text-muted-foreground mt-1">Algorithmic Challenge</p>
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

        {/* Content */}
        <div
          className="prose prose-invert max-w-none text-sm text-foreground/90 font-sans leading-relaxed
                    prose-pre:bg-secondary/40 prose-pre:text-foreground prose-pre:border prose-pre:border-border/60 prose-pre:rounded-xl
                    prose-code:text-primary prose-code:bg-secondary/60 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md"
          dangerouslySetInnerHTML={{ __html: problem.content }}
        />
      </div>

      {/* Interactive Code Practice Editor */}
      {curated && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Code2 className="w-4 h-4 text-primary" />
              <h2 className="text-base font-bold text-foreground">Practice Playground</h2>
            </div>
            <button
              onClick={handleRunPractice}
              disabled={isRunning}
              className="px-3.5 py-1.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground border border-border text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
              <span>{isRunning ? 'Running...' : 'Run Tests'}</span>
            </button>
          </div>

          <div className="h-80">
            <CodeEditor
              value={code}
              onChange={setCode}
              language="javascript"
              onReset={() => setCode(curated.starterCode.javascript)}
            />
          </div>

          {testResult && (
            <div className="p-4 bg-secondary/30 border border-border/80 rounded-2xl space-y-2 text-xs">
              <div className="flex items-center justify-between font-semibold">
                <span className={testResult.allPassed ? 'text-emerald-400' : 'text-rose-400'}>
                  {testResult.allPassed ? 'All Sample Tests Passed' : `${testResult.passedTests}/${testResult.totalTests} Tests Passed`}
                </span>
                <span className="text-muted-foreground font-mono">{testResult.executionTimeMs} ms</span>
              </div>
            </div>
          )}
        </div>
      )}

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
    </div>
  );
}
