'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import {
  MessagesSquare,
  Code2,
  Clock,
  Video,
  BrainCircuit,
  BarChart3,
  Play,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  X,
  Shuffle,
  ShieldCheck
} from 'lucide-react';
import {
  CURATED_CODING_PROBLEMS,
  getRandomProblem,
  getDifficultyFromDuration
} from '@/lib/codingTestEngine';
import { supabase } from '@/lib/supabase';

export default function InterviewPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  // Tech interview modal state
  const [showTechModal, setShowTechModal] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState(30);
  const [solvedSlugs, setSolvedSlugs] = useState<Set<string>>(new Set());
  const [isLaunching, setIsLaunching] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  // Fetch user's solved question slugs so we only pick unsolved problems
  useEffect(() => {
    if (!user) return;
    const fetchSolvedProgress = async () => {
      try {
        const { data, error } = await supabase
          .from('user_coding_progress')
          .select('title_slug, done')
          .eq('user_id', user.id)
          .eq('done', true);

        if (!error && data) {
          const solved = new Set(data.map((d: any) => d.title_slug).filter(Boolean));
          setSolvedSlugs(solved);
        }
      } catch (err) {
        console.warn('Could not load user solved progress:', err);
      }
    };
    fetchSolvedProgress();
  }, [user]);

  const handleStartTechInterview = () => {
    setIsLaunching(true);
    const targetDifficulty = getDifficultyFromDuration(selectedDuration);
    const chosenProblem = getRandomProblem(targetDifficulty, solvedSlugs);
    router.push(`/interview/coding?slug=${chosenProblem.titleSlug}&duration=${selectedDuration}`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground text-sm">Loading interview portal...</div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const interviewTracks = [
    {
      id: 'technical',
      title: 'Technical Coding & System Design',
      badge: 'Live Coding IDE',
      description: 'Solve algorithmic challenges in a timed interactive coding environment with automated test suites, or practice technical system concepts.',
      icon: <Code2 className="w-5 h-5 text-sky-400" />,
      features: ['Timed in-browser code editor', 'Instant test case validation', 'Included in performance reports'],
      actionText: 'Configure Tech Interview',
      isTech: true
    },
    {
      id: 'behavioral',
      title: 'Behavioral Interviews',
      badge: 'Speech & Attention AI',
      description: 'Master the STAR method for leadership, teamwork, and problem-solving scenarios with computer-vision attention tracking and voice feedback.',
      icon: <BrainCircuit className="w-5 h-5 text-emerald-400" />,
      features: ['1 min prep + 2 min recording', 'Eye contact & focus tracking', 'Delivery & filler-word analysis'],
      actionText: 'Start Behavioral Mock',
      href: '/interview/session?category=Behavioral%20Interviews'
    },
    {
      id: 'situational',
      title: 'Situational & Leadership',
      badge: 'Workplace Scenarios',
      description: 'Respond to realistic workplace dilemmas, conflict resolution situations, and cross-functional team dynamics with instant AI feedback.',
      icon: <MessagesSquare className="w-5 h-5 text-purple-400" />,
      features: ['Hypothetical decision scenarios', 'Structured response evaluation', 'Detailed coaching feedback'],
      actionText: 'Start Situational Mock',
      href: '/interview/session?category=Situational%20Interviews'
    }
  ];

  const currentDifficulty = getDifficultyFromDuration(selectedDuration);

  return (
    <div className="min-h-screen bg-background py-10 pb-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="text-xs uppercase tracking-widest text-primary font-mono font-semibold">
            Interview Prep Tracks
          </span>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-foreground">
            Select Your Practice Track
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Choose between live coding challenges with automated test execution or AI-powered behavioral and situational mock interviews.
          </p>
        </div>

        {/* Tracks Grid */}
        <div className="grid md:grid-cols-3 gap-6">
          {interviewTracks.map((track) => (
            <div
              key={track.id}
              className="bg-card border border-border/80 hover:border-primary/50 rounded-2xl p-6 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-secondary/80 border border-border/60 flex items-center justify-center">
                    {track.icon}
                  </div>
                  <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-secondary text-muted-foreground border border-border/60">
                    {track.badge}
                  </span>
                </div>

                <div>
                  <h3 className="text-lg font-bold text-foreground mb-1.5">{track.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed">{track.description}</p>
                </div>

                <div className="pt-2 border-t border-border/40 space-y-2">
                  {track.features.map((feat, idx) => (
                    <div key={idx} className="flex items-center text-xs text-muted-foreground gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-6 mt-4">
                {track.isTech ? (
                  <button
                    onClick={() => setShowTechModal(true)}
                    className="w-full py-2.5 px-4 bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <span>{track.actionText}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <Link href={track.href!} className="block w-full">
                    <button className="w-full py-2.5 px-4 bg-secondary hover:bg-secondary/80 text-foreground border border-border text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5">
                      <span>{track.actionText}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* What to Expect section */}
        <div className="bg-card border border-border/70 rounded-3xl p-8 space-y-6">
          <div className="text-center max-w-xl mx-auto">
            <h2 className="text-xl font-bold text-foreground">How Evaluations Work</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Every practice session is automatically analyzed, scored, and added to your performance analytics.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <div className="p-4 rounded-2xl bg-secondary/30 border border-border/50 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center">
                <Code2 className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-semibold text-foreground">Live Code Runner</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Test code against edge cases with instant runtime metrics and syntax validation.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-secondary/30 border border-border/50 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-semibold text-foreground">Custom Timers</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Simulate real technical interview pressure with 15, 30, or 45-minute sprint limits.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-secondary/30 border border-border/50 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                <BrainCircuit className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-semibold text-foreground">Verbal & Eye Contact AI</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Receive instant clarity, filler-word, and attention tracking for video responses.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-secondary/30 border border-border/50 space-y-2">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
                <BarChart3 className="w-4 h-4" />
              </div>
              <h4 className="text-sm font-semibold text-foreground">Exportable PDF Reports</h4>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Download comprehensive reports with full code submissions and scoring bars.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tech Interview Setup Modal (Dynamic Unsolved Question Picker) */}
      {showTechModal && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-border/60 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                  <Code2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-base">Live Technical Interview</h3>
                  <p className="text-xs text-muted-foreground">Automated challenge selection based on sprint duration</p>
                </div>
              </div>
              <button
                onClick={() => setShowTechModal(false)}
                className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode: Live Coding Challenge (Timed Test) */}
            <div className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-foreground uppercase tracking-wide block mb-2">
                  1. Select Sprint Duration
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[15, 30, 45].map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setSelectedDuration(dur)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-medium transition-all ${
                        selectedDuration === dur
                          ? 'bg-primary text-primary-foreground border-primary font-semibold shadow-sm'
                          : 'bg-secondary text-muted-foreground hover:text-foreground border-border'
                      }`}
                    >
                      {dur} Minutes
                    </button>
                  ))}
                </div>
              </div>

              {/* Dynamic Problem Selector Card (No Hardcoding, Unsolved Priority) */}
              <div className="bg-secondary/40 border border-border/70 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground font-medium">Difficulty Level</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      currentDifficulty === 'Easy'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : currentDifficulty === 'Medium'
                        ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                    }`}
                  >
                    {currentDifficulty} Sprint
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground font-medium">Problem Assignment</span>
                  <span className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <Shuffle className="w-3 h-3 text-primary" />
                    Random Unsolved Challenge
                  </span>
                </div>

                <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Auto-filters problems you already completed</span>
                  </div>
                  <span>{solvedSlugs.size} solved so far</span>
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <button
                  onClick={handleStartTechInterview}
                  disabled={isLaunching}
                  className="w-full py-3 bg-primary text-primary-foreground hover:bg-primary/90 font-semibold rounded-xl text-xs transition-all shadow-sm flex items-center justify-center gap-2"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  {isLaunching ? 'Assigning Unsolved Challenge...' : `Start ${selectedDuration}-Min Live Coding Test`}
                </button>

                <div className="relative flex py-2 items-center">
                  <div className="flex-grow border-t border-border"></div>
                  <span className="flex-shrink mx-3 text-[11px] text-muted-foreground">or verbal track</span>
                  <div className="flex-grow border-t border-border"></div>
                </div>

                <Link
                  href="/interview/session?category=Technical%20Interviews"
                  className="block w-full"
                >
                  <button className="w-full py-2.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border font-medium rounded-xl text-xs transition-colors">
                    Technical Conceptual & System Design Mock (Video/Audio)
                  </button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
