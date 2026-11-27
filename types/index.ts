export interface User {
  id: string;
  email: string;
  name: string;
  created_at: string;
}

export interface AuthResponse {
  user: User;
  session: {
    access_token: string;
    token_type: string;
  };
}

export interface InterviewSession {
  id: string;
  user_id: string;
  category: string;
  question: string;
  recording_url?: string;
  transcript?: string;
  ai_analysis?: string;
  created_at: string;
}

export interface InterviewReport {
  id: string;
  session_id: string;
  user_id: string;
  overall_score: number;
  speech_score: number;
  content_score: number;
  confidence_score: number;
  feedback?: string;
  created_at: string;
  interview_sessions?: InterviewSession;
}

