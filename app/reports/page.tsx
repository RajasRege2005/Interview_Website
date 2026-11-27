'use client'

import { useAuth } from '@/contexts/AuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useState, useMemo } from 'react'
import { BarChart3, Download, Code2, BrainCircuit, Sparkles, Filter, ChevronRight } from 'lucide-react'
import { ReportCard } from '@/components/ReportCard'
import type { ReportData } from '@/components/ReportCard'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import Link from 'next/link'

export default function ReportsPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [reports, setReports] = useState<ReportData[]>([])
  const [isLoadingReports, setIsLoadingReports] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedReport, setSelectedReport] = useState<ReportData | null>(null)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'coding' | 'behavioral'>('all')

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
      setReports(data || [])
    } catch (err) {
      console.error('Error fetching reports:', err)
      setError(err instanceof Error ? err.message : 'Failed to load reports')
    } finally {
      setIsLoadingReports(false)
    }
  }

  // Filtered reports
  const filteredReports = useMemo(() => {
    if (categoryFilter === 'coding') {
      return reports.filter(r => r.interview_sessions?.category === 'Technical Live Coding')
    }
    if (categoryFilter === 'behavioral') {
      return reports.filter(r => r.interview_sessions?.category !== 'Technical Live Coding')
    }
    return reports
  }, [reports, categoryFilter])

  const codingCount = reports.filter(
    r => r.interview_sessions?.category === 'Technical Live Coding'
  ).length

  const behavioralCount = reports.length - codingCount

  const averageOverallScore = reports.length > 0
    ? Math.round(reports.reduce((sum, r) => sum + (r.overall_score || 0), 0) / reports.length)
    : 0

  const highPerformers = reports.filter(r => (r.overall_score || 0) >= 80).length

  // Trend data
  const trendsData = useMemo(() => {
    return reports
      .slice(0, 10)
      .reverse()
      .map(report => ({
        date: new Date(report.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        overall: report.overall_score || 0,
        type: report.interview_sessions?.category === 'Technical Live Coding' ? 'Coding' : 'Verbal'
      }))
  }, [reports])

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground text-sm font-medium">Loading reports...</div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  return (
    <div className="min-h-screen bg-background py-8 pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border/60 pb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              Performance Reports
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Detailed evaluations across your technical coding challenges and behavioral mock interviews.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/interview/coding">
              <button className="px-4 py-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm">
                <Code2 className="w-3.5 h-3.5" />
                Live Coding Test
              </button>
            </Link>
            <Link href="/interview">
              <button className="px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs font-medium border border-border flex items-center gap-1.5 transition-colors">
                <BrainCircuit className="w-3.5 h-3.5" />
                Practice Interview
              </button>
            </Link>
          </div>
        </div>

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 text-xs text-rose-400">
            {error}
          </div>
        )}

        {/* Top Metric Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-card border border-border/70 rounded-2xl p-5 shadow-sm">
            <span className="text-xs font-medium text-muted-foreground">Total Sessions</span>
            <p className="text-3xl font-bold text-foreground mt-1">{reports.length}</p>
            <p className="text-[11px] text-muted-foreground mt-1">Completed assessments</p>
          </div>

          <div className="bg-card border border-border/70 rounded-2xl p-5 shadow-sm">
            <span className="text-xs font-medium text-muted-foreground">Live Coding Tests</span>
            <p className="text-3xl font-bold text-sky-400 mt-1">{codingCount}</p>
            <p className="text-[11px] text-muted-foreground mt-1">Algorithmic challenges</p>
          </div>

          <div className="bg-card border border-border/70 rounded-2xl p-5 shadow-sm">
            <span className="text-xs font-medium text-muted-foreground">Behavioral Sessions</span>
            <p className="text-3xl font-bold text-emerald-400 mt-1">{behavioralCount}</p>
            <p className="text-[11px] text-muted-foreground mt-1">AI video/audio mocks</p>
          </div>

          <div className="bg-card border border-border/70 rounded-2xl p-5 shadow-sm">
            <span className="text-xs font-medium text-muted-foreground">Average Score</span>
            <p className="text-3xl font-bold text-primary mt-1">{averageOverallScore}%</p>
            <p className="text-[11px] text-muted-foreground mt-1">{highPerformers} sessions &gt;= 80%</p>
          </div>
        </div>

        {isLoadingReports ? (
          <div className="py-16 text-center text-sm text-muted-foreground">
            Loading assessment reports...
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-card border border-border/70 rounded-3xl p-12 text-center max-w-lg mx-auto space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto text-primary">
              <BarChart3 className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">No Reports Found</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Complete a timed live coding test or mock interview session to unlock comprehensive AI insights.
              </p>
            </div>
            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
              <Link href="/interview/coding">
                <button className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 text-xs font-semibold shadow-sm">
                  Start Coding Challenge
                </button>
              </Link>
              <Link href="/interview">
                <button className="px-5 py-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs font-semibold border border-border">
                  Mock Interview
                </button>
              </Link>
            </div>
          </div>
        ) : (
          <>
            {/* Trends Chart (if multiple reports) */}
            {trendsData.length > 1 && (
              <div className="bg-card border border-border/70 rounded-2xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Score Progress Over Time</h3>
                  <span className="text-xs text-muted-foreground font-mono">Recent 10 Sessions</span>
                </div>
                <div className="h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendsData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#a1a1aa' }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#a1a1aa' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#18181b',
                          border: '1px solid #27272a',
                          borderRadius: '8px',
                          color: '#fff',
                          fontSize: '12px'
                        }}
                        formatter={(val: any) => [`${val}/100`, 'Score']}
                      />
                      <Line
                        type="monotone"
                        dataKey="overall"
                        stroke="#0ea5e9"
                        strokeWidth={2.5}
                        dot={{ fill: '#0ea5e9', r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Category Filter Tabs */}
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-1.5 bg-secondary/40 p-1 rounded-xl border border-border/60 text-xs font-medium">
                <button
                  onClick={() => setCategoryFilter('all')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    categoryFilter === 'all'
                      ? 'bg-card text-foreground shadow-sm font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  All ({reports.length})
                </button>
                <button
                  onClick={() => setCategoryFilter('coding')}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                    categoryFilter === 'coding'
                      ? 'bg-card text-foreground shadow-sm font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5 text-sky-400" />
                  Live Coding ({codingCount})
                </button>
                <button
                  onClick={() => setCategoryFilter('behavioral')}
                  className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                    categoryFilter === 'behavioral'
                      ? 'bg-card text-foreground shadow-sm font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <BrainCircuit className="w-3.5 h-3.5 text-emerald-400" />
                  Behavioral ({behavioralCount})
                </button>
              </div>

              <span className="text-xs text-muted-foreground hidden sm:block">
                Showing {filteredReports.length} records
              </span>
            </div>

            {/* List of Report Cards */}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredReports.map((report) => {
                const isCoding = report.interview_sessions?.category === 'Technical Live Coding'
                return (
                  <div
                    key={report.id}
                    onClick={() => {
                      setSelectedReport(report)
                      setIsSheetOpen(true)
                    }}
                    className="bg-card border border-border/70 hover:border-primary/50 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span
                          className={`text-[11px] px-2.5 py-0.5 rounded-full font-medium inline-flex items-center gap-1.5 border ${
                            isCoding
                              ? 'bg-sky-500/10 text-sky-400 border-sky-500/20'
                              : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          }`}
                        >
                          {isCoding ? <Code2 className="w-3 h-3" /> : <BrainCircuit className="w-3 h-3" />}
                          {isCoding ? 'Live Coding' : 'Interview'}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {new Date(report.created_at).toLocaleDateString()}
                        </span>
                      </div>

                      <h3 className="font-semibold text-foreground text-sm line-clamp-2 mb-2 group-hover:text-primary transition-colors">
                        {report.interview_sessions?.question || 'Interview Session'}
                      </h3>

                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {report.feedback || 'Assessment completed successfully.'}
                      </p>
                    </div>

                    <div className="mt-4 pt-4 border-t border-border/40 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                          Score
                        </span>
                        <span className="text-lg font-bold text-primary">
                          {report.overall_score || 0}%
                        </span>
                      </div>

                      <span className="text-xs text-primary font-medium flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                        Details <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Report Details Slide-over Sheet */}
            <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
              <SheetContent side="right" className="w-full sm:max-w-2xl p-0 flex flex-col bg-background border-border">
                <SheetHeader className="px-6 py-4 border-b border-border/60">
                  <SheetTitle className="text-base font-bold text-foreground">
                    Assessment Report
                  </SheetTitle>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto p-6">
                  {selectedReport && (
                    <ReportCard
                      report={selectedReport}
                      candidateName={user.name || user.email || 'Candidate'}
                    />
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </>
        )}
      </div>
    </div>
  )
}
