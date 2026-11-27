'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { CheckCircle2, Circle, ArrowRight, Play, Search, Code2, Sparkles, Shuffle } from 'lucide-react';
import { CURATED_CODING_PROBLEMS, getRandomProblem, getDifficultyFromTimestamp } from '@/lib/codingTestEngine';

export default function CodingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [questions, setQuestions] = useState<any[]>([]);
  const [userSolvedSet, setUserSolvedSet] = useState<Set<string>>(new Set());
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [filterDifficulty, setFilterDifficulty] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const ITEMS_PER_PAGE = 50;

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [loading, user, router]);

  // Load user progress
  const fetchUserProgress = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('user_coding_progress')
        .select('question_id, done')
        .eq('user_id', userId);

      if (!error && data) {
        const solved = new Set(data.filter((p: any) => p.done).map((p: any) => String(p.question_id)));
        setUserSolvedSet(solved);
      }
    } catch (e) {
      console.warn('User progress table lookup:', e);
    }
  };

  const toggleDone = async (questionId: number | string, currentDone: boolean) => {
    const qIdStr = String(questionId);
    const newDoneState = !currentDone;

    // Optimistically update set
    setUserSolvedSet((prev) => {
      const next = new Set(prev);
      if (newDoneState) {
        next.add(qIdStr);
      } else {
        next.delete(qIdStr);
      }
      return next;
    });

    if (user) {
      try {
        const targetQ = questions.find((q) => String(q.id) === qIdStr);
        const numericQId = parseInt(qIdStr, 10);
        if (newDoneState) {
          await supabase.from('user_coding_progress').upsert(
            {
              user_id: user.id,
              question_id: isNaN(numericQId) ? 1 : numericQId,
              title_slug: targetQ?.title_slug || '',
              done: true,
              updated_at: new Date().toISOString()
            },
            { onConflict: 'user_id,question_id' }
          );
        } else {
          await supabase
            .from('user_coding_progress')
            .delete()
            .eq('user_id', user.id)
            .eq('question_id', isNaN(numericQId) ? 1 : numericQId);
        }
      } catch (err) {
        console.warn('Progress sync error:', err);
      }
    }
  };

  useEffect(() => {
    const fetchQuestions = async () => {
      setLoadingQuestions(true);
      setFetchError(null);

      try {
        const { data, error } = await supabase
          .from('coding_questions')
          .select('id, frontend_id, title, title_slug, difficulty, topic_tags')
          .order('id', { ascending: true });

        if (error) {
          console.error('Error fetching questions:', error);
          setFetchError(error.message);
          // Fallback to curated problems
          const fallback = CURATED_CODING_PROBLEMS.map((p, idx) => ({
            id: idx + 1,
            frontend_id: String(idx + 1),
            title: p.title,
            title_slug: p.titleSlug,
            difficulty: p.difficulty,
            topic_tags: [p.category]
          }));
          setQuestions(fallback);
        } else if (data && data.length > 0) {
          const sortedData = data.sort((a, b) => {
            const idA = parseInt(a.frontend_id) || a.id;
            const idB = parseInt(b.frontend_id) || b.id;
            return idA - idB;
          });
          setQuestions(sortedData);
        } else {
          // Fallback
          setQuestions(
            CURATED_CODING_PROBLEMS.map((p, idx) => ({
              id: idx + 1,
              frontend_id: String(idx + 1),
              title: p.title,
              title_slug: p.titleSlug,
              difficulty: p.difficulty,
              topic_tags: [p.category]
            }))
          );
        }
      } catch (err: any) {
        setFetchError(err.message);
      } finally {
        setLoadingQuestions(false);
      }
    };

    fetchQuestions();
    if (user) {
      fetchUserProgress(user.id);
    }
  }, [user]);

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      const matchDiff = filterDifficulty === 'All' || q.difficulty === filterDifficulty;
      const matchSearch =
        !searchQuery.trim() ||
        q.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        String(q.frontend_id || '').includes(searchQuery);
      return matchDiff && matchSearch;
    });
  }, [questions, filterDifficulty, searchQuery]);

  const currentItems = filteredQuestions.slice(0, page * ITEMS_PER_PAGE);
  const hasMore = currentItems.length < filteredQuestions.length;

  // Launch a dynamic random question based on timestamp difficulty
  const handleRandomChallenge = () => {
    const timestampDiff = getDifficultyFromTimestamp();
    const matching = questions.filter(
      (q) => q.difficulty?.toLowerCase() === timestampDiff.toLowerCase()
    );
    const chosenList = matching.length > 0 ? matching : questions;
    const randomIndex = Math.floor(Math.random() * chosenList.length);
    const chosen = chosenList[randomIndex] || CURATED_CODING_PROBLEMS[0];
    const slug = chosen.title_slug || chosen.titleSlug || 'two-sum';
    router.push(`/interview/coding?slug=${slug}&duration=30`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Banner: Timed Technical Coding Test */}
      <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-r from-primary/10 via-card to-card p-6 md:p-8 shadow-sm">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <span className="text-[11px] font-mono uppercase tracking-wider text-primary font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Live Interview Feature
            </span>
            <h2 className="text-2xl font-bold text-foreground">
              Timed Technical Interview Assessment
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Test your problem-solving under real interview timers. Multi-language IDE with automated test cases, and your evaluation is permanently saved in your performance reports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={handleRandomChallenge}
              className="px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground border border-border text-xs font-semibold flex items-center gap-2 transition-colors shadow-sm"
              title="Pick a random problem based on current interview timestamp"
            >
              <Shuffle className="w-3.5 h-3.5 text-primary" />
              <span>Surprise Challenge</span>
            </button>
            <Link href="/interview/coding">
              <button className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold flex items-center gap-2 shadow-sm transition-all">
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Live Test</span>
              </button>
            </Link>
          </div>
        </div>
      </div>

      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Coding Challenges</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Select a problem to solve in the playground or launch as a timed interview
          </p>
        </div>

        {/* Search & Difficulty Filter with Fixed High-Contrast Legibility */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by title or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-zinc-800/80 text-zinc-100 placeholder:text-zinc-400 border border-zinc-700/80 rounded-xl pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary w-52"
            />
          </div>

          <div className="flex gap-1 bg-secondary/50 p-1 rounded-xl border border-border">
            {['All', 'Easy', 'Medium', 'Hard'].map((diff) => (
              <button
                key={diff}
                onClick={() => setFilterDifficulty(diff)}
                className={`px-3 py-1 text-xs rounded-lg transition-all ${
                  filterDifficulty === diff
                    ? 'bg-card text-foreground font-semibold shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {diff}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Questions List */}
      {loadingQuestions && questions.length === 0 ? (
        <div className="text-center py-12 text-sm text-muted-foreground">Loading challenges...</div>
      ) : filteredQuestions.length === 0 ? (
        <div className="text-center py-12 text-sm text-muted-foreground">No challenges match your search.</div>
      ) : (
        <div className="space-y-2.5">
          {currentItems.map((question) => {
            const tags =
              typeof question.topic_tags === 'string'
                ? JSON.parse(question.topic_tags)
                : question.topic_tags || [];
            const isSolved = userSolvedSet.has(String(question.id));

            return (
              <div
                key={question.id}
                className="bg-card border border-border/70 hover:border-border rounded-xl p-4 transition-all duration-150 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3.5 flex-1 min-w-0">
                  <span className="text-xs font-mono text-muted-foreground w-8 text-right flex-shrink-0">
                    #{question.frontend_id || question.id}
                  </span>

                  <button
                    type="button"
                    onClick={() => toggleDone(question.id, isSolved)}
                    className={`flex-shrink-0 transition-colors ${
                      isSolved
                        ? 'text-emerald-400 hover:text-emerald-500'
                        : 'text-muted-foreground/60 hover:text-primary'
                    }`}
                    title={isSolved ? 'Mark as unsolved' : 'Mark as solved'}
                  >
                    {isSolved ? (
                      <CheckCircle2 className="w-4 h-4 fill-emerald-500/10 text-emerald-400" />
                    ) : (
                      <Circle className="w-4 h-4" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/coding/${question.title_slug}`}
                        className="text-sm font-semibold text-foreground hover:text-primary transition-colors truncate"
                      >
                        {question.title}
                      </Link>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium border flex-shrink-0 ${
                          question.difficulty === 'Easy'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : question.difficulty === 'Medium'
                            ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                            : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                        }`}
                      >
                        {question.difficulty}
                      </span>
                    </div>

                    {Array.isArray(tags) && tags.length > 0 && (
                      <div className="flex gap-1.5 flex-wrap mt-1">
                        {tags.slice(0, 3).map((tag: any, idx: number) => (
                          <span
                            key={idx}
                            className="text-[10px] text-muted-foreground bg-secondary/60 px-2 py-0.2 rounded"
                          >
                            {tag.name || tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto justify-end">
                  <Link href={`/interview/coding?slug=${question.title_slug}&duration=30`}>
                    <button className="px-3 py-1.5 bg-primary/10 hover:bg-primary text-primary hover:text-primary-foreground border border-primary/20 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5">
                      <Play className="w-3 h-3 fill-current" />
                      Timed Test
                    </button>
                  </Link>

                  <Link href={`/coding/${question.title_slug}`}>
                    <button className="px-3 py-1.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-lg text-xs font-medium transition-colors flex items-center gap-1">
                      Playground <ArrowRight className="w-3 h-3" />
                    </button>
                  </Link>
                </div>
              </div>
            );
          })}

          {hasMore && (
            <div className="pt-4 flex justify-center">
              <button
                onClick={() => setPage((p) => p + 1)}
                className="px-6 py-2 bg-secondary hover:bg-secondary/80 text-foreground border border-border rounded-xl text-xs font-medium transition-colors"
              >
                Load More Challenges
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
