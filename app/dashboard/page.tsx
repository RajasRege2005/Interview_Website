'use client';

import React, { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import DashboardChart from "@/components/DashboardChart";
import { Code2, BrainCircuit, Play, ArrowRight, CheckCircle2 } from "lucide-react";

interface InterviewRecord {
  id: string;
  category: string;
  question: string;
  created_at: string;
  reports: {
    overall_score: number;
    speech_score: number;
    confidence_score: number;
    content_score?: number;
  }[];
}

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [records, setRecords] = useState<InterviewRecord[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => {
    if (!user && !loading) {
      router.push('/login');
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      fetchRecords();
    }
  }, [user]);

  const fetchRecords = async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const { data, error } = await supabase
        .from('interview_sessions')
        .select(`
          id,
          category,
          question,
          created_at,
          reports:interview_reports(
            overall_score,
            speech_score,
            confidence_score,
            content_score
          )
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRecords((data as any as InterviewRecord[]) || []);
    } catch (err) {
      console.error("Error fetching records:", err);
    } finally {
      setLoadingData(false);
    }
  };

  if (loading || loadingData) {
    return <div className="py-20 text-center text-sm text-muted-foreground">Loading dashboard...</div>;
  }

  const completedInterviews = records.filter(r => r.reports && r.reports.length > 0);
  const codingSessions = records.filter(r => r.category === 'Technical Live Coding');
  const behavioralSessions = records.filter(r => r.category !== 'Technical Live Coding');

  const avgOverall = completedInterviews.length 
    ? Math.round(completedInterviews.reduce((acc, curr) => acc + (curr.reports[0]?.overall_score || 0), 0) / completedInterviews.length)
    : 0;
  const avgSpeech = completedInterviews.length
    ? Math.round(completedInterviews.reduce((acc, curr) => acc + (curr.reports[0]?.speech_score || 0), 0) / completedInterviews.length)
    : 0;
  const avgConfidence = completedInterviews.length
    ? Math.round(completedInterviews.reduce((acc, curr) => acc + (curr.reports[0]?.confidence_score || 0), 0) / completedInterviews.length)
    : 0;

  const chartData = completedInterviews
    .slice(0, 6)
    .reverse()
    .map((record) => ({
      name: new Date(record.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      score: Math.round(record.reports[0]?.overall_score || 0),
    }));

  return (
    <div className="max-w-6xl mx-auto space-y-8 px-4 sm:px-6 py-8 pb-16">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-border/80 bg-card p-6 md:p-8 shadow-sm">
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">Performance Dashboard</h1>
            <p className="text-xs text-muted-foreground max-w-xl">
              Track your technical coding proficiency and verbal interview readiness in one place.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/interview/coding">
              <button className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all">
                <Code2 className="w-3.5 h-3.5" />
                Live Coding
              </button>
            </Link>
            <Link href="/interview">
              <button className="px-3.5 py-2 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground border border-border text-xs font-semibold flex items-center gap-1.5 transition-colors">
                <BrainCircuit className="w-3.5 h-3.5" />
                Mock Interview
              </button>
            </Link>
          </div>
        </div>
      </div>

      {/* Visual Chart */}
      <DashboardChart
        data={chartData}
        averageOverall={avgOverall}
        completedCount={completedInterviews.length}
        totalCount={records.length}
        speechScore={avgSpeech}
        confidenceScore={avgConfidence}
      />

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="rounded-2xl border-border/70 shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Total Sessions</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold text-foreground">{records.length}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Attempted interviews</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/70 shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Live Coding Tests</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold text-sky-400">{codingSessions.length}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Algorithmic tests</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/70 shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Behavioral Mocks</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold text-emerald-400">{behavioralSessions.length}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Speech & focus mocks</p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/70 shadow-sm">
          <CardHeader className="p-4 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">Overall Average</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="text-2xl font-bold text-primary">{avgOverall}%</div>
            <Progress value={avgOverall} className="h-1.5 mt-2" />
          </CardContent>
        </Card>
      </div>

      {/* Recent Interviews */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-foreground">Recent Sessions</h2>
          <Link href="/reports" className="text-xs text-primary hover:underline flex items-center gap-1 font-medium">
            View All Reports <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {records.length === 0 ? (
          <Card className="rounded-2xl border-border/70 shadow-sm">
            <CardContent className="h-32 flex flex-col items-center justify-center text-muted-foreground text-xs text-center space-y-2">
              <p>No interview records found yet.</p>
              <Link href="/interview/coding" className="text-primary hover:underline font-semibold">
                Start your first timed coding challenge →
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {records.slice(0, 6).map((record) => {
              const report = record.reports?.[0];
              const isCoding = record.category === 'Technical Live Coding';
              return (
                <Card key={record.id} className="flex flex-col justify-between rounded-2xl border-border/70 shadow-sm hover:border-primary/40 transition-all p-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium border ${
                          isCoding
                            ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        }`}
                      >
                        {isCoding ? 'Live Coding' : 'Interview'}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(record.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <h3 className="text-sm font-semibold text-foreground line-clamp-2">
                      {record.question}
                    </h3>
                  </div>

                  <div className="pt-4 mt-2 border-t border-border/40">
                    {report ? (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Score</span>
                        <span className="font-bold text-primary">{report.overall_score || 0}%</span>
                      </div>
                    ) : (
                      <span className="text-xs text-amber-400/80 italic">Analysis pending</span>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
