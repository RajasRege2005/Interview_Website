'use client'

import React, { useState, useRef, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/contexts/AuthContext'
import { extractAudioFromVideo, analyzeAudio, AudioAnalysisResult } from '@/lib/audioUtils'
import { supabase } from '@/lib/supabase'
import AttentionTracker, { AttentionMetrics } from '@/components/AttentionTracker'
import TranscriptCapture from '@/components/TranscriptCapture'
import InterviewAnalysisResults from '@/components/InterviewAnalysisResults'
import { Play } from 'lucide-react'

if (typeof window !== 'undefined') {
  (window as any)._globalActiveStreams = (window as any)._globalActiveStreams || new Set<MediaStream>();
}

function InterviewSessionContent() {
  const { user, loading } = useAuth()
  const searchParams = useSearchParams()
  const router = useRouter()
  const category = searchParams.get('category') || 'Behavioral Interviews'
  
  const [sessionPhase, setSessionPhase] = useState('question') 
  const [timeLeft, setTimeLeft] = useState(0)
  const [isRecording, setIsRecording] = useState(false)
  const [currentQuestion, setCurrentQuestion] = useState('')
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const [analysisResult, setAnalysisResult] = useState<AudioAnalysisResult | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [liveTranscript, setLiveTranscript] = useState<string>('')
  const [attentionMetrics, setAttentionMetrics] = useState<AttentionMetrics | null>(null)
  const [speechEvaluation, setSpeechEvaluation] = useState<any>(null)
  const [isEvaluatingSpeech, setIsEvaluatingSpeech] = useState(false)
  const [isLoadingQuestion, setIsLoadingQuestion] = useState(false)
  
  const videoRef = useRef<HTMLVideoElement>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const sessionPhaseRef = useRef(sessionPhase);
  useEffect(() => {
    sessionPhaseRef.current = sessionPhase;
  }, [sessionPhase]);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  const behavioralQuestions = [
    "Tell me about a time when you had to work under pressure. How did you handle it?",
    "Describe a situation where you had to resolve a conflict with a team member.",
    "Give me an example of a goal you reached and tell me how you achieved it.",
    "Tell me about a time when you made a mistake. How did you handle it?",
    "Describe a time when you had to learn something new quickly.",
    "Tell me about a time when you had to give difficult feedback to someone.",
    "Describe a situation where you had to adapt to a significant change at work.",
    "Give me an example of how you worked effectively under pressure."
  ]

  const technicalQuestions = [
    "Explain how you would optimize the performance of a web application.",
    "Describe your approach to debugging a complex technical issue.",
    "How would you design a scalable system for handling millions of users?",
    "Explain the difference between SQL and NoSQL databases and when you'd use each.",
    "Describe your experience with version control systems like Git.",
    "How do you ensure code quality and maintainability in your projects?",
    "Explain your approach to testing and quality assurance.",
    "Describe how you would implement security best practices in a web application."
  ]

  const situationalQuestions = [
    "How would you handle a situation where you disagree with your manager's decision?",
    "What would you do if you were assigned a project with an unrealistic deadline?",
    "How would you approach a situation where a team member is not contributing?",
    "What would you do if you discovered an error in a product that's already been released?",
    "How would you handle a difficult client or customer?",
    "What would you do if you had to present to a group and you're nervous about public speaking?",
    "How would you prioritize multiple urgent tasks?",
    "What would you do if you had to work with limited resources?"
  ]

  const getRandomQuestion = (cat: string) => {
    let questions
    switch (cat) {
      case 'Technical Interviews':
        questions = technicalQuestions
        break
      case 'Situational Interviews':
        questions = situationalQuestions
        break
      default:
        questions = behavioralQuestions
    }
    return questions[Math.floor(Math.random() * questions.length)]
  }

  const stopCamera = () => {
    const killStream = (stream: MediaStream | null | undefined) => {
      if (stream) {
        try {
          stream.getTracks().forEach(track => {
            track.enabled = false;
            track.stop();
          });
        } catch(e) {}
        try {
          if (typeof window !== 'undefined') {
            (window as any)._globalActiveStreams.delete(stream);
          }
        } catch(e){}
      }
    };

    if (typeof window !== 'undefined') {
      (window as any)._globalActiveStreams.forEach((s: MediaStream) => killStream(s));
    }

    killStream(streamRef.current);
    streamRef.current = null;

    if (videoRef.current) {
      try {
        videoRef.current.pause();
        killStream(videoRef.current.srcObject as MediaStream | null);
        videoRef.current.srcObject = null;
        videoRef.current.removeAttribute('src');
        videoRef.current.load();
      } catch (err) {
        console.error("Error stopping video element:", err);
      }
    }

    if (mediaRecorderRef.current) {
      if (mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch (e) {}
      }
      killStream(mediaRecorderRef.current.stream);
      mediaRecorderRef.current = null;
    }
  }

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  const fetchFreshQuestion = async () => {
    setIsLoadingQuestion(true)
    try {
      const res = await fetch(`/api/interview/questions?category=${encodeURIComponent(category)}`)
      if (res.ok) {
        const data = await res.json()
        if (data.currentQuestion) {
          setCurrentQuestion(data.currentQuestion)
          setIsLoadingQuestion(false)
          return
        }
      }
    } catch (e) {
      console.warn('Dynamic question fetch error, using fallback:', e)
    }
    setCurrentQuestion(getRandomQuestion(category))
    setIsLoadingQuestion(false)
  }

  useEffect(() => {
    fetchFreshQuestion()
    
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
      stopCamera()
    }
  }, [category])

  const startTimer = (duration: number, phase: string) => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
    }
    
    setTimeLeft(duration)
    setSessionPhase(phase)
    
    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current)
          if (phase === 'preparation') {
            startRecording()
          } else if (phase === 'recording') {
            stopRecording()
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  const startPreparation = () => {
    startTimer(60, 'preparation')
  }

  const isStartingRecordingRef = useRef(false);

  const startRecording = async () => {
    if (isStartingRecordingRef.current) return;
    isStartingRecordingRef.current = true;
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => {
          track.enabled = false;
          track.stop();
        });
        streamRef.current = null;
      }

      if (videoRef.current && videoRef.current.srcObject) {
        const oldStream = videoRef.current.srcObject as MediaStream;
        oldStream.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: true, 
        audio: true 
      })
      
      if (!isMountedRef.current || sessionPhaseRef.current === 'completed' || sessionPhaseRef.current === 'question') {
        stream.getTracks().forEach(track => {
          track.enabled = false;
          track.stop();
        });
        return;
      }
      
      if (typeof window !== 'undefined') {
        (window as any)._globalActiveStreams.add(stream);
      }
      streamRef.current = stream
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
      }

      const mediaRecorder = new MediaRecorder(stream)
      const chunks: Blob[] = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunks.push(e.data)
        }
      }

      mediaRecorder.onstop = async () => {
        console.log('📹 MediaRecorder stopped, saving blob...')
        const blob = new Blob(chunks, { type: 'video/webm' })
        
        try { stopCamera(); } catch(e) {}
        
        setRecordedBlob(blob)
        setSessionPhase('completed')
        
        setIsAnalyzing(true)
        try {
          const audioBlob = await extractAudioFromVideo(blob)
          const result = await analyzeAudio(audioBlob)
          setAnalysisResult(result)
        } catch (error) {
          console.error('❌ Audio analysis error:', error)
        } finally {
          setIsAnalyzing(false)
        }
      }

      mediaRecorder.start()
      mediaRecorderRef.current = mediaRecorder
      setIsRecording(true)
      startTimer(120, 'recording')
      isStartingRecordingRef.current = false;
    } catch (error) {
      console.error('Error starting recording:', error)
      alert('Could not access camera/microphone. Please grant permissions.')
      isStartingRecordingRef.current = false;
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try { mediaRecorderRef.current.stop(); } catch(e) {}
    }
    
    setIsRecording(false);
    
    stopCamera();
  }


  const downloadRecording = () => {
    if (recordedBlob) {
      const url = URL.createObjectURL(recordedBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = `interview-${Date.now()}.webm`
      a.click()
      URL.revokeObjectURL(url)
    }
  }

  const hasSavedRef = useRef(false);

  useEffect(() => {
    if (sessionPhase === 'completed' && analysisResult && attentionMetrics && user && !hasSavedRef.current) {
      hasSavedRef.current = true;
      const saveInterviewData = async () => {
        try {
          setIsEvaluatingSpeech(true);
          let evalResult: any = null;
          try {
            const evalRes = await fetch('/api/ai/speech-evaluate', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                question: currentQuestion,
                transcript: liveTranscript || analysisResult?.transcript || '',
                category
              })
            });
            if (evalRes.ok) {
              evalResult = await evalRes.json();
              setSpeechEvaluation(evalResult);
            }
          } catch (err) {
            console.warn('Speech evaluation error:', err);
          } finally {
            setIsEvaluatingSpeech(false);
          }

          const evaluatedContentScore = evalResult?.contentScore ?? 75;
          const speechScore = analysisResult ? analysisResult.delivery_score : 70;
          const confidenceScore = attentionMetrics ? Math.round(attentionMetrics.avgAttention) : 70;

          const finalScore = Math.round(
            (speechScore * 0.35) +
            (confidenceScore * 0.35) +
            (evaluatedContentScore * 0.30)
          );

          const analysisPayload = {
            ...analysisResult,
            speechEvaluation: evalResult
          };

          const feedbackSummary = evalResult?.feedbackSummary || 'Interview analysis completed successfully.';

          const { data: sessionData, error: sessionErr } = await supabase
            .from('interview_sessions')
            .insert({
              user_id: user.id,
              category,
              question: currentQuestion,
              transcript: liveTranscript,
              ai_analysis: JSON.stringify(analysisPayload)
            })
            .select('id')
            .single();

          if (sessionErr) throw sessionErr;

          if (sessionData) {
            await supabase
              .from('interview_reports')
              .insert({
                session_id: sessionData.id,
                user_id: user.id,
                overall_score: finalScore,
                speech_score: speechScore,
                content_score: evaluatedContentScore,
                confidence_score: confidenceScore,
                feedback: feedbackSummary
              });
          }
        } catch (error) {
          console.error("Failed to save interview session:", error);
        }
      }
      saveInterviewData();
    }
  }, [sessionPhase, analysisResult, attentionMetrics, user, category, currentQuestion, liveTranscript]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, '0')}`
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

  return (
    <div className="min-h-screen bg-background noise-bg pt-16 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 mt-4">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-primary font-semibold">
              Speaking Mock Interview
            </span>
            <h1 className="text-2xl font-bold text-foreground">{category}</h1>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-card/80 backdrop-blur-sm rounded-xl border border-border w-max">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-foreground text-xs font-semibold">
              {sessionPhase === 'question' && 'Step 1: Read the Prompt'}
              {sessionPhase === 'preparation' && 'Step 2: Answer Preparation'}
              {sessionPhase === 'recording' && 'Step 3: Recording Response'}
              {sessionPhase === 'completed' && 'Step 4: Evaluation Complete'}
            </span>
          </div>
        </div>

        {sessionPhase === 'question' && (
          <div className="max-w-3xl mx-auto space-y-6 pt-4">
            <div className="bg-card border border-border rounded-3xl shadow-xl p-8 text-center space-y-4">
              <span className="text-xs font-mono uppercase tracking-widest text-primary font-semibold">
                Your Interview Challenge
              </span>
              <p className="text-xl md:text-2xl font-semibold text-foreground leading-relaxed">
                &quot;{currentQuestion}&quot;
              </p>
              <p className="text-xs text-muted-foreground max-w-lg mx-auto">
                Once you start preparation, you have 60 seconds to outline your STAR response before the live camera recording begins automatically.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={fetchFreshQuestion}
                disabled={isLoadingQuestion}
                className="w-full sm:w-auto px-6 py-3.5 bg-secondary hover:bg-secondary/80 text-foreground font-semibold rounded-xl transition-all border border-border text-sm flex items-center justify-center gap-2"
              >
                <span>{isLoadingQuestion ? 'Rolling Question...' : 'Roll Fresh Question 🎲'}</span>
              </button>
              <button
                onClick={startPreparation}
                className="w-full sm:w-auto px-8 py-3.5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl transition-all shadow-[0_0_20px_oklch(0.72_0.19_180/0.3)] hover:shadow-[0_0_30px_oklch(0.72_0.19_180/0.5)] text-sm transform hover:scale-[1.02] flex items-center justify-center gap-2"
              >
                <span>Start Preparation (1 min)</span>
              </button>
            </div>
          </div>
        )}

        {(sessionPhase === 'preparation' || sessionPhase === 'recording') && (
          <div className="space-y-4">
            {/* Top Row: Question on Left, Timer on Right (No Scrolling) */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Left: Question Card */}
              <div className="md:col-span-8 lg:col-span-9 bg-card border border-border/80 rounded-2xl p-5 shadow-sm flex flex-col justify-center">
                <span className="text-[11px] font-mono uppercase tracking-wider text-primary font-semibold mb-1">
                  Interview Question
                </span>
                <p className="text-base sm:text-lg font-semibold text-foreground leading-snug">
                  {currentQuestion}
                </p>
              </div>

              {/* Right: Timer Card beside Question */}
              <div className="md:col-span-4 lg:col-span-3 bg-card border border-border/80 rounded-2xl p-4 shadow-sm flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground font-semibold mb-0.5">
                  {sessionPhase === 'preparation' ? 'Prep Countdown' : 'Recording Timer'}
                </span>
                <div
                  className={`text-4xl font-mono font-bold tracking-tight ${
                    timeLeft <= 10 ? 'text-rose-500 animate-pulse' : 'text-primary'
                  }`}
                >
                  {formatTime(timeLeft)}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs">
                  {sessionPhase === 'recording' ? (
                    <span className="flex items-center gap-1 text-rose-400 font-medium text-[11px]">
                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping inline-block" />
                      Live Recording Active
                    </span>
                  ) : (
                    <span className="text-[11px] text-amber-400 font-medium">
                      Formulate Your Answer
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Video Feed & Side Metrics Row (Fits completely above fold) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Video Element Card */}
              <div className="lg:col-span-8 space-y-2">
                <div className="relative bg-zinc-950 rounded-2xl overflow-hidden border border-border/80 shadow-md aspect-video max-h-[48vh] flex items-center justify-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />

                  {sessionPhase === 'recording' && (
                    <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-white text-xs">
                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                      <span>AI Attention Tracking Active</span>
                    </div>
                  )}

                  {sessionPhase === 'preparation' && (
                    <div className="absolute inset-0 bg-background/50 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center space-y-3">
                      <p className="text-foreground text-sm font-semibold max-w-md">
                        Review the question above. When the timer expires, camera recording starts automatically.
                      </p>
                      <button
                        onClick={startRecording}
                        className="px-5 py-2.5 bg-primary text-primary-foreground font-semibold rounded-xl text-xs hover:bg-primary/90 transition-all shadow-md flex items-center gap-1.5"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Skip Prep & Start Recording Now
                      </button>
                    </div>
                  )}
                </div>

                {sessionPhase === 'recording' && (
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span>Audio & video stream enabled</span>
                    </div>
                    <button
                      onClick={stopRecording}
                      className="px-3.5 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-semibold rounded-xl transition-all"
                    >
                      Finish Response Early
                    </button>
                  </div>
                )}
              </div>

              {/* Side Panels: Live Attention & Speech Transcript */}
              <div className="lg:col-span-4 space-y-3">
                <AttentionTracker
                  videoRef={videoRef}
                  isActive={sessionPhase === 'recording'}
                  showUI={false}
                  onMetricsUpdate={setAttentionMetrics}
                />

                {sessionPhase === 'recording' && (
                  <div className="bg-card border border-border/80 rounded-2xl p-3.5 shadow-sm">
                    <div className="flex items-center gap-2.5 mb-1.5">
                      <div className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                      </div>
                      <h3 className="text-xs font-bold text-foreground">Computer Vision Attention</h3>
                    </div>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                      Tracking eye contact, gaze fixation, and speaking presence in real time.
                    </p>
                  </div>
                )}

                <div className="bg-card border border-border/80 rounded-2xl p-4 shadow-sm">
                  <h4 className="text-xs font-bold text-foreground mb-2 flex items-center justify-between">
                    <span>Live Transcript</span>
                    <span className="text-[10px] text-muted-foreground font-mono">Real-time STT</span>
                  </h4>
                  <div className="max-h-[22vh] overflow-y-auto text-xs text-muted-foreground leading-relaxed">
                    <TranscriptCapture
                      isActive={sessionPhase === 'recording'}
                      onTranscriptUpdate={setLiveTranscript}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {sessionPhase === 'completed' && recordedBlob && (
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-2xl shadow-xl p-8 mb-6">
              <h3 className="text-2xl font-bold text-foreground mb-4">Great job!</h3>
              <p className="text-muted-foreground mb-6">Your interview session has been recorded successfully.</p>
              
              <div className="flex flex-wrap gap-4">
                <button
                  onClick={downloadRecording}
                  className="px-6 py-3 bg-primary hover:bg-primary/90 text-primary-foreground font-bold rounded-xl transition-all shadow-[0_0_20px_oklch(0.72_0.19_180/0.3)] hover:shadow-[0_0_30px_oklch(0.72_0.19_180/0.5)]"
                >
                  Download Recording
                </button>
                <button
                  onClick={() => router.push('/interview')}
                  className="px-6 py-3 bg-secondary hover:bg-secondary/80 text-foreground font-bold rounded-xl transition-colors border border-border"
                >
                  Practice Another
                </button>
                <button
                  onClick={() => router.push('/reports')}
                  className="px-6 py-3 bg-secondary hover:bg-secondary/80 text-foreground font-bold rounded-xl transition-colors border border-border"
                >
                  View Reports
                </button>
              </div>
              
              {isAnalyzing && (
                <div className="bg-blue-500/10 border border-blue-500/30 rounded-xl p-4 mt-4">
                  <div className="flex items-center gap-3">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500"></div>
                    <span className="text-blue-600 font-semibold">Analyzing your audio delivery...</span>
                  </div>
                </div>
              )}
            </div>

            {isEvaluatingSpeech && (
              <div className="bg-primary/10 border border-primary/30 rounded-2xl p-6 text-center space-y-2">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto" />
                <p className="text-sm font-semibold text-foreground">Generating Optimum Standout Answer & Evaluating Transcript...</p>
                <p className="text-xs text-muted-foreground">Comparing your response against the STAR method benchmark</p>
              </div>
            )}

            {speechEvaluation && (
              <div className="bg-card border border-border rounded-2xl shadow-xl p-8 space-y-6">
                <div className="flex items-center justify-between border-b border-border pb-4">
                  <div>
                    <span className="text-xs font-mono uppercase tracking-wider text-primary font-semibold">
                      LLM Executive Evaluation
                    </span>
                    <h3 className="text-xl font-bold text-foreground mt-0.5">Optimum Benchmark Answer & Feedback</h3>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-muted-foreground block">Content Depth Score</span>
                    <span className="text-2xl font-bold text-primary">{speechEvaluation.contentScore}%</span>
                  </div>
                </div>

                <div className="p-4 bg-secondary/40 border border-border/80 rounded-xl space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-primary">Standout Model Answer (STAR Method):</h4>
                  <p className="text-xs text-muted-foreground leading-relaxed font-sans italic">
                    &quot;{speechEvaluation.optimumAnswer}&quot;
                  </p>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {speechEvaluation.strengths && speechEvaluation.strengths.length > 0 && (
                    <div className="p-4 bg-emerald-500/5 border border-emerald-500/20 rounded-xl space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-400">Identified Strengths</h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {speechEvaluation.strengths.map((s: string, idx: number) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {speechEvaluation.areasToImprove && speechEvaluation.areasToImprove.length > 0 && (
                    <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-amber-400">Key Areas to Improve</h4>
                      <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
                        {speechEvaluation.areasToImprove.map((a: string, idx: number) => (
                          <li key={idx}>{a}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}

            <InterviewAnalysisResults
              attentionMetrics={attentionMetrics}
              audioAnalysis={analysisResult}
              transcript={liveTranscript}
            />

            <div className="bg-card border border-border rounded-2xl shadow-xl p-6">
              <h3 className="text-xl font-bold text-foreground mb-4">Your Recording</h3>
              <div className="bg-secondary rounded-lg overflow-hidden border border-border">
                <video
                  src={URL.createObjectURL(recordedBlob)}
                  controls
                  className="w-full max-w-2xl mx-auto"
                />
              </div>
            </div>
          </div>
        )}

        <div className="text-center mt-8">
          <button
            onClick={() => router.push('/interview')}
            className="text-muted-foreground hover:text-foreground transition-colors font-semibold"
          >
            ← Back to Interview Selection
          </button>
        </div>
      </div>
    </div>
  )
}

export default function InterviewSessionPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-background pt-20 flex items-center justify-center">
        <div className="text-foreground text-xl">Loading...</div>
      </div>
    }>
      <InterviewSessionContent />
    </Suspense>
  )
}
