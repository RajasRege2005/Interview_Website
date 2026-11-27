'use client';

import { Download, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { generateReportPDF } from '@/lib/pdfGenerator';
import { useState } from 'react';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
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
    recording_url: string;
    created_at: string;
  };
}

interface ReportCardProps {
  report: ReportData;
  candidateName: string;
}

export function ReportCard({ report, candidateName }: ReportCardProps) {
  const [isDownloading, setIsDownloading] = useState(false);

  const handleDownloadPDF = async () => {
    try {
      setIsDownloading(true);
      const pdf = await generateReportPDF(report, candidateName);
      const fileName = `Interview_Report_${new Date(report.created_at).toLocaleDateString().replace(/\//g, '-')}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF');
    } finally {
      setIsDownloading(false);
    }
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

  // Data for bar chart
  const scoreData = [
    { name: 'Overall', value: report.overall_score, fill: '#3b82f6' },
    { name: 'Speech', value: report.speech_score, fill: '#10b981' },
    { name: 'Content', value: report.content_score, fill: '#f59e0b' },
    { name: 'Confidence', value: report.confidence_score, fill: '#8b5cf6' },
  ];

  // Data for pie chart
  const pieData = [
    { name: 'Excellent', value: scoreData.filter(s => s.value >= 80).length, fill: '#10b981' },
    { name: 'Good', value: scoreData.filter(s => s.value >= 60 && s.value < 80).length, fill: '#f59e0b' },
    { name: 'Fair', value: scoreData.filter(s => s.value < 60).length, fill: '#ef4444' },
  ];

  const averageScore = Math.round((report.overall_score + report.speech_score + report.content_score + report.confidence_score) / 4);

  return (
    <Card className="overflow-hidden hover:shadow-xl transition-all duration-300 bg-card border-border">
      <CardHeader className="pb-4 bg-gradient-to-r from-primary/80 to-primary/60">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-xl text-foreground">
              {report.interview_sessions?.category || 'Interview Session'}
            </CardTitle>
            <CardDescription className="text-muted-foreground">{formatDate(report.created_at)}</CardDescription>
          </div>
          <Button
            size="sm"
            onClick={handleDownloadPDF}
            disabled={isDownloading}
            className="ml-4 bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            <Download className="w-4 h-4 mr-2" />
            {isDownloading ? 'Generating...' : 'PDF'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {/* Question Section */}
        {report.interview_sessions?.question && (
          <div className="p-4 bg-secondary/50 border border-border rounded-lg">
            <p className="text-xs font-bold text-foreground mb-2 uppercase tracking-wide">Interview Question</p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {report.interview_sessions.question}
            </p>
          </div>
        )}

        {/* Charts Section */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Bar Chart */}
          <div className="bg-secondary/30 p-4 rounded-lg border border-border shadow-sm">
            <p className="text-xs font-bold text-foreground mb-3 uppercase tracking-wide">Performance Scores</p>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={scoreData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: '1px solid #333',
                    borderRadius: '8px',
                    color: '#fff',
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

          {/* Pie Chart */}
          <div className="bg-secondary/30 p-4 rounded-lg border border-border shadow-sm flex flex-col items-center justify-center">
            <p className="text-xs font-bold text-foreground mb-3 uppercase tracking-wide w-full">Score Distribution</p>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={70}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#1f2937',
                    border: '1px solid #333',
                    borderRadius: '8px',
                    color: '#fff',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex gap-2 mt-2 text-xs">
              {pieData.map((item, idx) => (
                <div key={idx} className="flex items-center gap-1">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.fill }} />
                  <span className="text-muted-foreground">{item.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Overall Score Summary */}
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-primary/10 rounded-lg border border-primary/30">
            <p className="text-xs font-bold text-foreground uppercase tracking-wide mb-2">Average Score</p>
            <p className="text-3xl font-bold text-primary">{averageScore}</p>
            <p className="text-xs text-muted-foreground mt-1">out of 100</p>
          </div>

          <div className="p-4 bg-secondary/30 rounded-lg border border-border">
            <p className="text-xs font-bold text-foreground uppercase tracking-wide mb-2">Performance Rating</p>
            <p className="text-3xl font-bold text-primary">
              {averageScore >= 80 ? '⭐⭐⭐' : averageScore >= 60 ? '⭐⭐' : '⭐'}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {averageScore >= 80 ? 'Excellent' : averageScore >= 60 ? 'Good' : 'Needs Improvement'}
            </p>
          </div>
        </div>

        {/* Feedback */}
        {report.feedback && (
          <div className="p-4 bg-secondary/30 border border-border rounded-lg">
            <div className="flex items-start gap-3">
              <MessageCircle className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs font-bold text-foreground mb-2 uppercase tracking-wide">Feedback</p>
                <p className="text-sm text-muted-foreground leading-relaxed">{report.feedback}</p>
              </div>
            </div>
          </div>
        )}

        {/* Transcript */}
        {report.interview_sessions?.transcript && (
          <div className="p-4 bg-secondary/30 border border-border rounded-lg">
            <p className="text-xs font-bold text-foreground mb-2 uppercase tracking-wide">Interview Transcript</p>
            <p className="text-sm text-muted-foreground leading-relaxed line-clamp-4">
              {report.interview_sessions.transcript}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
