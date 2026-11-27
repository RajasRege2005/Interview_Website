'use client';

import { Download, MessageCircle, Code2, CheckCircle2, Clock, Copy, Check, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { generateReportPDF } from '@/lib/pdfGenerator';
import { useState } from 'react';
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export interface ReportData {
  id: string;
  session_id: string;
  overall_score: number;
  speech_score: number;
  content_score: number;
  confidence_score: number;
  feedback: string;
  created_at: string;
  interview_sessions?: {
    id: string;
    category: string;
    question: string;
    transcript: string;
    recording_url?: string;
    ai_analysis?: string;
    created_at: string;
  };
}

interface ReportCardProps {
  report: ReportData;
  candidateName: string;
}

export function ReportCard({ report, candidateName }: ReportCardProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const isLiveCoding = report.interview_sessions?.category === 'Technical Live Coding';

  let analysisPayload: any = null;
  if (report.interview_sessions?.ai_analysis) {
    try {
      analysisPayload = JSON.parse(report.interview_sessions.ai_analysis);
    } catch (e) {
      // ignore
    }
  }

  const handleDownloadPDF = async () => {
    try {
      setIsDownloading(true);
      const pdf = await generateReportPDF(report, candidateName);
      const cleanTitle = (report.interview_sessions?.category || 'Interview')
        .replace(/\s+/g, '_');
      const dateStr = new Date(report.created_at).toISOString().split('T')[0];
      pdf.save(`${cleanTitle}_Report_${dateStr}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleCopyCode = async () => {
    if (!report.interview_sessions?.transcript) return;
    try {
      await navigator.clipboard.writeText(report.interview_sessions.transcript);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (e) {}
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const scoreData = isLiveCoding
    ? [
        { name: 'Overall', value: report.overall_score || 0, fill: '#3b82f6' },
        { name: 'Test Accuracy', value: report.content_score || 0, fill: '#10b981' },
        { name: 'Code Quality', value: report.speech_score || 0, fill: '#f59e0b' },
        { name: 'Time Mgmt', value: report.confidence_score || 0, fill: '#8b5cf6' },
      ]
    : [
        { name: 'Overall', value: report.overall_score || 0, fill: '#3b82f6' },
        { name: 'Speech', value: report.speech_score || 0, fill: '#10b981' },
        { name: 'Content', value: report.content_score || 0, fill: '#f59e0b' },
        { name: 'Confidence', value: report.confidence_score || 0, fill: '#8b5cf6' },
      ];

  const ratingLabel =
    report.overall_score >= 80 ? 'Excellent' : report.overall_score >= 60 ? 'Proficient' : 'Needs Work';

  return (
    <Card className="overflow-hidden border border-border/80 bg-card rounded-2xl shadow-sm transition-all duration-200">
      <CardHeader className="p-6 border-b border-border/60 bg-secondary/20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1.5 border ${
                  isLiveCoding
                    ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                }`}
              >
                {isLiveCoding ? <Code2 className="w-3.5 h-3.5" /> : <Terminal className="w-3.5 h-3.5" />}
                {report.interview_sessions?.category || 'Interview Session'}
              </span>
              <span className="text-xs text-muted-foreground">{formatDate(report.created_at)}</span>
            </div>
            <CardTitle className="text-lg font-bold text-foreground">
              {report.interview_sessions?.question || 'Evaluation Report'}
            </CardTitle>
          </div>

          <Button
            size="sm"
            onClick={handleDownloadPDF}
            disabled={isDownloading}
            className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-medium text-xs px-4"
          >
            <Download className="w-3.5 h-3.5 mr-1.5" />
            {isDownloading ? 'Generating...' : 'Export PDF'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-6">
        {/* Quick Highlights Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3.5 bg-secondary/30 rounded-xl border border-border/60">
            <span className="text-xs text-muted-foreground block">Overall Score</span>
            <span className="text-2xl font-bold text-primary mt-0.5 block">
              {report.overall_score}/100
            </span>
          </div>

          <div className="p-3.5 bg-secondary/30 rounded-xl border border-border/60">
            <span className="text-xs text-muted-foreground block">
              {isLiveCoding ? 'Test Pass Rate' : 'Speech Score'}
            </span>
            <span className="text-2xl font-bold text-emerald-400 mt-0.5 block">
              {isLiveCoding ? `${report.content_score}%` : `${report.speech_score}/100`}
            </span>
          </div>

          <div className="p-3.5 bg-secondary/30 rounded-xl border border-border/60">
            <span className="text-xs text-muted-foreground block">
              {isLiveCoding ? 'Code Quality' : 'Content Score'}
            </span>
            <span className="text-2xl font-bold text-amber-400 mt-0.5 block">
              {isLiveCoding ? `${report.speech_score}/100` : `${report.content_score}/100`}
            </span>
          </div>

          <div className="p-3.5 bg-secondary/30 rounded-xl border border-border/60">
            <span className="text-xs text-muted-foreground block">Rating</span>
            <span className="text-xl font-bold text-foreground mt-1 block">
              {ratingLabel}
            </span>
          </div>
        </div>

        {/* Live Coding Specific Metrics */}
        {isLiveCoding && analysisPayload && (
          <div className="bg-secondary/20 border border-border/60 rounded-xl p-4 flex flex-wrap gap-4 items-center justify-between text-xs font-mono">
            <div className="flex items-center gap-1.5 text-muted-foreground">
              <span>Language:</span>
              <span className="text-foreground uppercase font-bold bg-secondary px-2 py-0.5 rounded">
                {analysisPayload.language || 'JS'}
              </span>
            </div>

            {analysisPayload.testSuiteResult && (
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <span>Tests Passed:</span>
                <span className="text-emerald-400 font-bold">
                  {analysisPayload.testSuiteResult.passedTests} / {analysisPayload.testSuiteResult.totalTests}
                </span>
              </div>
            )}

            {analysisPayload.timeSpentSeconds !== undefined && (
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Clock className="w-3.5 h-3.5 text-primary" />
                <span>Time Spent:</span>
                <span className="text-foreground font-semibold">
                  {Math.floor(analysisPayload.timeSpentSeconds / 60)}m {analysisPayload.timeSpentSeconds % 60}s
                </span>
              </div>
            )}
          </div>
        )}

        {/* Performance Score Bar Chart */}
        <div className="bg-secondary/20 p-4 rounded-xl border border-border/60">
          <p className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">
            Evaluation Breakdown
          </p>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scoreData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#a1a1aa' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#a1a1aa' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#18181b',
                    border: '1px solid #27272a',
                    borderRadius: '8px',
                    color: '#fff',
                    fontSize: '12px'
                  }}
                  formatter={(value) => `${value}/100`}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                  {scoreData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Feedback Section */}
        {report.feedback && (
          <div className="p-4 bg-secondary/20 border border-border/60 rounded-xl">
            <div className="flex items-start gap-2.5">
              <MessageCircle className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-foreground uppercase tracking-wide">
                  Feedback & Observations
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed font-sans">
                  {report.feedback}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Code Solution / Speech Transcript Section */}
        {report.interview_sessions?.transcript && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-foreground flex items-center gap-1.5 uppercase tracking-wide">
                {isLiveCoding ? <Code2 className="w-3.5 h-3.5 text-primary" /> : null}
                {isLiveCoding ? 'Submitted Code Solution' : 'Interview Response Transcript'}
              </p>
              {isLiveCoding && (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                >
                  {copiedCode ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedCode ? 'Copied' : 'Copy Code'}
                </button>
              )}
            </div>
            <pre className="p-4 bg-[#18181b] border border-border/60 rounded-xl text-xs font-mono text-[#e4e4e7] overflow-x-auto max-h-60 leading-relaxed whitespace-pre selection:bg-primary/20">
              {report.interview_sessions.transcript}
            </pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
