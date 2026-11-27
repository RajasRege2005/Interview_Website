'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { BarChart3, Download } from 'lucide-react'
import { ReportCard } from '@/components/ReportCard'
import type { ReportData } from '@/components/ReportCard'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import {
  LineChart,
  Line,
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
} from 'recharts'

export default function ReportsPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [reports, setReports] = useState<ReportData[]>([])
  const [isLoadingReports, setIsLoadingReports] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedReport, setSelectedReport] = useState<ReportData | null>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (user) {
      fetchReports()
    }
  }, [user])

  const fetchReports = async () => {
    if (!user) return

    try {
      setIsLoadingReports(true)
      setError(null)

      const response = await fetch(`/api/reports?userId=${user.id}`)
      if (!response.ok) {
        throw new Error('Failed to fetch reports')
      }

      const data = await response.json()
      setReports(data)
    } catch (err) {
      console.error('Error fetching reports:', err)
      setError(err instanceof Error ? err.message : 'Failed to load reports')
    } finally {
      setIsLoadingReports(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background pt-20 flex items-center justify-center">
        <div className="text-foreground text-xl">Loading...</div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  const averageOverallScore = reports.length > 0
    ? Math.round(reports.reduce((sum, r) => sum + r.overall_score, 0) / reports.length)
    : 0

  const averageSpeechScore = reports.length > 0
    ? Math.round(reports.reduce((sum, r) => sum + r.speech_score, 0) / reports.length)
    : 0

  const averageContentScore = reports.length > 0
    ? Math.round(reports.reduce((sum, r) => sum + r.content_score, 0) / reports.length)
    : 0

  const averageConfidenceScore = reports.length > 0
    ? Math.round(reports.reduce((sum, r) => sum + r.confidence_score, 0) / reports.length)
    : 0

  const trendsData = reports
    .slice()
    .reverse()
    .map((report, index) => ({
      date: new Date(report.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      overall: report.overall_score,
      speech: report.speech_score,
      content: report.content_score,
      confidence: report.confidence_score,
    }))

  const averageScoresData = [
    { name: 'Overall', value: averageOverallScore, fill: '#3b82f6' },
    { name: 'Speech', value: averageSpeechScore, fill: '#10b981' },
    { name: 'Content', value: averageContentScore, fill: '#f59e0b' },
    { name: 'Confidence', value: averageConfidenceScore, fill: '#8b5cf6' },
  ]

  const performanceDistribution = [
    {
      name: 'Excellent (80+)',
      value: reports.filter(r => r.overall_score >= 80).length,
      fill: '#10b981',
    },
    {
      name: 'Good (60-79)',
      value: reports.filter(r => r.overall_score >= 60 && r.overall_score < 80).length,
      fill: '#f59e0b',
    },
    {
      name: 'Fair (<60)',
      value: reports.filter(r => r.overall_score < 60).length,
      fill: '#ef4444',
    },
  ]

  const excellentCount = performanceDistribution[0].value
  const goodCount = performanceDistribution[1].value

  return (
    <div className="min-h-screen bg-background noise-bg pt-20 pb-16">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-12 mt-8">
          <h1 className="text-5xl md:text-6xl font-bold text-foreground mb-4">
            Interview Analytics
          </h1>
          <p className="text-lg text-muted-foreground">
            Track your performance and progress over time
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {isLoadingReports ? (
          <div className="flex justify-center items-center py-12">
            <div className="text-foreground">Loading reports...</div>
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-card border border-border rounded-2xl shadow-2xl p-12 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-primary/10 mx-auto mb-4">
              <BarChart3 className="h-16 w-16 text-primary" />
            </div>
            <h2 className="text-2xl font-bold text-foreground mb-4">No Reports Yet</h2>
            <p className="text-muted-foreground mb-8">
              Complete an interview session to see your detailed performance analysis here
            </p>
            <button
              onClick={() => router.push('/interview')}
              className="px-8 py-3 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl transition-all shadow-lg hover:shadow-xl"
            >
              Start Your First Interview
            </button>
          </div>
        ) : (
          <>
            <div className="grid md:grid-cols-4 gap-4 mb-8">
              <div className="bg-card border border-border rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-200">
                <p className="text-sm font-semibold text-muted-foreground mb-2">INTERVIEWS COMPLETED</p>
                <p className="text-4xl font-bold text-primary">{reports.length}</p>
                <p className="text-xs text-muted-foreground mt-2">Total sessions</p>
              </div>

              <div className="bg-card border border-border rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-200">
                <p className="text-sm font-semibold text-muted-foreground mb-2">EXCELLENT SCORES</p>
                <p className="text-4xl font-bold text-green-500">{excellentCount}</p>
                <p className="text-xs text-muted-foreground mt-2">Scores 80 and above</p>
              </div>

              <div className="bg-card border border-border rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-200">
                <p className="text-sm font-semibold text-muted-foreground mb-2">GOOD SCORES</p>
                <p className="text-4xl font-bold text-amber-500">{goodCount}</p>
                <p className="text-xs text-muted-foreground mt-2">Scores 60-79</p>
              </div>

              <div className="bg-card border border-border rounded-xl p-6 shadow-lg hover:shadow-xl transition-all duration-200">
                <p className="text-sm font-semibold text-muted-foreground mb-2">AVERAGE OVERALL</p>
                <p className="text-4xl font-bold text-foreground">{averageOverallScore}</p>
                <p className="text-xs text-muted-foreground mt-2">Across all interviews</p>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6 mb-8">
              <div className="bg-card border border-border rounded-xl p-6 shadow-lg">
                <h3 className="text-lg font-bold text-foreground mb-4">Average Performance</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={averageScoresData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="name" tick={{ fill: '#888', fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#888', fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1f2937',
                        border: '1px solid #333',
                        borderRadius: '8px',
                        color: '#fff',
                      }}
                      formatter={(value) => `${value}/100`}
                    />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                      {averageScoresData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-card border border-border rounded-xl p-6 shadow-lg flex flex-col items-center justify-center">
                <h3 className="text-lg font-bold text-foreground mb-4 w-full">Performance Distribution</h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={performanceDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={110}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {performanceDistribution.map((entry, index) => (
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
                <div className="flex flex-wrap gap-4 mt-4 justify-center">
                  {performanceDistribution.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.fill }} />
                      <span className="text-sm text-muted-foreground">{item.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {trendsData.length > 1 && (
              <div className="bg-card border border-border rounded-xl p-6 shadow-lg mb-8">
                <h3 className="text-lg font-bold text-foreground mb-4">Performance Trends</h3>
                <ResponsiveContainer width="100%" height={350}>
                  <LineChart data={trendsData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="date" tick={{ fill: '#888', fontSize: 12 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: '#888', fontSize: 12 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1f2937',
                        border: '1px solid #333',
                        borderRadius: '8px',
                        color: '#fff',
                      }}
                      formatter={(value) => `${value}/100`}
                    />
                    <Legend wrapperStyle={{ color: '#888' }} />
                    <Line
                      type="monotone"
                      dataKey="overall"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={{ fill: '#3b82f6', r: 5 }}
                      activeDot={{ r: 7 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="speech"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={{ fill: '#10b981', r: 5 }}
                      activeDot={{ r: 7 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="content"
                      stroke="#f59e0b"
                      strokeWidth={2}
                      dot={{ fill: '#f59e0b', r: 5 }}
                      activeDot={{ r: 7 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="confidence"
                      stroke="#8b5cf6"
                      strokeWidth={2}
                      dot={{ fill: '#8b5cf6', r: 5 }}
                      activeDot={{ r: 7 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="mb-8">
              <h3 className="text-2xl font-bold text-foreground mb-6">
                Recent Reports {reports.length > 10 && `(Showing 10 of ${reports.length})`}
              </h3>
              <div className="overflow-x-auto pb-4 scroll-smooth -mx-6 px-6">
                <div className="flex gap-4 flex-nowrap">
                  {reports
                    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
                    .slice(0, 10)
                    .map((report) => {
                      const averageScore = Math.round(
                        ((report.overall_score || 0) +
                          (report.speech_score || 0) +
                          (report.content_score || 0) +
                          (report.confidence_score || 0)) / 4
                      )
                      return (
                        <div
                          key={report.id}
                          className="flex-shrink-0 w-80 bg-card border border-border rounded-lg p-4 cursor-pointer hover:shadow-lg transition-all duration-300 hover:border-primary/50"
                          onClick={() => {
                            setSelectedReport(report)
                            setIsSheetOpen(true)
                          }}
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <h4 className="font-semibold text-foreground text-sm">
                                {report.interview_sessions?.category || 'Interview'}
                              </h4>
                              <p className="text-xs text-muted-foreground mt-1">
                                {new Date(report.created_at).toLocaleDateString()}
                              </p>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                              }}
                              className="ml-2 p-1.5 hover:bg-primary/10 rounded transition-colors"
                              title="Download PDF"
                            >
                              <Download className="w-4 h-4 text-primary" />
                            </button>
                          </div>
                          <div className="bg-secondary/30 rounded p-3 text-center">
                            <p className="text-3xl font-bold text-primary">{averageScore}</p>
                            <p className="text-xs text-muted-foreground mt-1">Average Score</p>
                          </div>
                          <p className="text-xs text-muted-foreground text-center mt-3 text-primary hover:underline">
                            Click to view details →
                          </p>
                        </div>
                      )
                    })}
                </div>
              </div>
            </div>

            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
              <SheetContent side="right" className="w-full sm:max-w-2xl p-0 flex flex-col overflow-hidden">
                <SheetHeader className="px-6 py-4 border-b border-border">
                  <SheetTitle>Report Details</SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-primary/30 scrollbar-track-secondary/20">
                  <div className="px-6 py-4">
                    {selectedReport && (
                      <ReportCard
                        report={selectedReport}
                        candidateName={user.name || user.email || 'Candidate'}
                      />
                    )}
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </>
        )}
      </div>
    </div>
  )
}
