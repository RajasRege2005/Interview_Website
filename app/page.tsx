'use client';

import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import {
  ArrowRight,
  Code2,
  BrainCircuit,
  BarChart3,
  Clock,
  Play,
  Terminal,
  Sparkles,
  CheckCircle2,
  ShieldCheck
} from 'lucide-react';

export default function Home() {
  const { user } = useAuth();

  const coreFeatures = [
    {
      icon: <Code2 className="w-5 h-5 text-sky-400" />,
      title: 'Timed Live Coding Tests',
      desc: 'Solve algorithmic challenges in a real in-browser IDE with automated test case validation, runtime metrics, and custom timers (15m, 30m, 45m).'
    },
    {
      icon: <BrainCircuit className="w-5 h-5 text-emerald-400" />,
      title: 'AI Behavioral Mock Interviews',
      desc: 'Practice STAR-method leadership and behavioral questions with real-time gaze and attention tracking plus audio delivery assessment.'
    },
    {
      icon: <BarChart3 className="w-5 h-5 text-amber-400" />,
      title: 'Detailed Performance Reports',
      desc: 'Review test pass rates, code quality scores, time management benchmarks, and download structured PDF reports for your progress.'
    },
    {
      icon: <Terminal className="w-5 h-5 text-purple-400" />,
      title: 'Interactive Practice Playground',
      desc: 'Test your solutions across JavaScript, TypeScript, and Python with instant test results and progressive hints.'
    }
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Hero Section */}
      <section className="relative overflow-hidden py-16 md:py-24 border-b border-border/40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/20 bg-primary/5 text-primary text-xs font-mono font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Technical Live Coding &amp; AI Mock Interviews</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-foreground leading-[1.15] text-balance">
            Master Technical Interviews &amp; <br />
            <span className="text-primary">Live Coding Challenges</span>
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-muted-foreground leading-relaxed">
            Practice algorithmic coding under realistic countdown timers, get automated test case validation, and rehearse behavioral questions with instant AI delivery feedback.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Link href={user ? '/interview/coding' : '/signup'}>
              <button className="w-full sm:w-auto px-6 py-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-sm font-semibold transition-all shadow-sm flex items-center justify-center gap-2">
                <Play className="w-4 h-4 fill-current" />
                <span>Start Live Coding Test</span>
              </button>
            </Link>

            <Link href={user ? '/interview' : '/login'}>
              <button className="w-full sm:w-auto px-6 py-3 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground border border-border text-sm font-semibold transition-colors flex items-center justify-center gap-2">
                <BrainCircuit className="w-4 h-4 text-emerald-400" />
                <span>Behavioral Mock</span>
              </button>
            </Link>
          </div>

          {/* Feature Highlights Pills */}
          <div className="pt-8 flex flex-wrap justify-center gap-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary/50 border border-border/60">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Multi-Language Code Runner</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary/50 border border-border/60">
              <Clock className="w-3.5 h-3.5 text-primary" />
              <span>15m / 30m / 45m Timers</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-secondary/50 border border-border/60">
              <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
              <span>Instant Reports &amp; PDF Export</span>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities Grid */}
      <section className="py-16 bg-card/20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              Built for Modern Tech Interviews
            </h2>
            <p className="text-xs text-muted-foreground">
              A balanced prep environment designed to eliminate interview anxiety through focused practice.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {coreFeatures.map((feat, idx) => (
              <div
                key={idx}
                className="bg-card border border-border/80 hover:border-border rounded-2xl p-6 shadow-sm space-y-3 transition-all duration-150"
              >
                <div className="w-10 h-10 rounded-xl bg-secondary border border-border/60 flex items-center justify-center">
                  {feat.icon}
                </div>
                <h3 className="text-base font-bold text-foreground">{feat.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works workflow */}
      <section className="py-16 border-t border-border/40">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="text-center max-w-md mx-auto space-y-2">
            <h2 className="text-2xl font-bold text-foreground">How It Works</h2>
            <p className="text-xs text-muted-foreground">
              Three streamlined steps to measure and improve your interview skills
            </p>
          </div>

          <div className="grid sm:grid-cols-3 gap-6">
            <div className="p-5 rounded-2xl bg-secondary/20 border border-border/60 space-y-2">
              <span className="text-xs font-mono font-bold text-primary">01. Choose Track</span>
              <h3 className="text-sm font-semibold text-foreground">Pick Assessment Mode</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Choose between a timed live coding challenge (Easy, Medium, Hard) or a behavioral mock interview.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-secondary/20 border border-border/60 space-y-2">
              <span className="text-xs font-mono font-bold text-primary">02. Live Execution</span>
              <h3 className="text-sm font-semibold text-foreground">Solve &amp; Rehearse</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Write clean code against real test cases with timer alerts, or record speech answers with camera focus.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-secondary/20 border border-border/60 space-y-2">
              <span className="text-xs font-mono font-bold text-primary">03. Review Insights</span>
              <h3 className="text-sm font-semibold text-foreground">Track in Reports</h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Review automated test scores, code quality, time efficiency, and download your assessment PDF.
              </p>
            </div>
          </div>

          <div className="text-center pt-4">
            <Link href={user ? '/interview' : '/signup'}>
              <button className="px-6 py-3 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold shadow-sm inline-flex items-center gap-2 transition-all">
                <span>Start Practicing Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
