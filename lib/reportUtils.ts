/**
 * Utility functions for saving interview reports to the database
 */

export interface ReportInput {
  session_id: string;
  user_id: string;
  overall_score: number;
  speech_score: number;
  content_score: number;
  confidence_score: number;
  feedback: string;
}

/**
 * Save an interview report to the database
 * @param reportData - The report data to save
 * @returns The saved report or error
 */
export async function saveInterviewReport(reportData: ReportInput) {
  try {
    const response = await fetch('/api/reports', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(reportData),
    });

    if (!response.ok) {
      throw new Error(`Failed to save report: ${response.statusText}`);
    }

    const savedReport = await response.json();
    return { success: true, data: savedReport };
  } catch (error) {
    console.error('Error saving report:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
    };
  }
}

/**
 * Calculate scores from analysis data
 * This is a helper function to generate scores from AI analysis
 * @param analysisData - The AI analysis data
 * @returns Object with calculated scores
 */
export function calculateScoresFromAnalysis(analysisData: any) {
  // This is a template function - adjust based on your actual analysis data structure
  const overallScore = analysisData?.overall_score ?? 0;
  const speechScore = analysisData?.speech_score ?? 0;
  const contentScore = analysisData?.content_score ?? 0;
  const confidenceScore = analysisData?.confidence_score ?? 0;

  return {
    overall_score: Math.min(100, Math.max(0, overallScore)),
    speech_score: Math.min(100, Math.max(0, speechScore)),
    content_score: Math.min(100, Math.max(0, contentScore)),
    confidence_score: Math.min(100, Math.max(0, confidenceScore)),
  };
}

/**
 * Extract feedback from analysis
 * @param analysisData - The analysis data
 * @returns Formatted feedback string
 */
export function extractFeedbackFromAnalysis(analysisData: any): string {
  if (!analysisData) return '';

  const feedbackParts = [];

  if (analysisData.strengths) {
    feedbackParts.push(`Strengths: ${analysisData.strengths}`);
  }

  if (analysisData.improvements) {
    feedbackParts.push(`Areas for improvement: ${analysisData.improvements}`);
  }

  if (analysisData.suggestions) {
    feedbackParts.push(`Suggestions: ${analysisData.suggestions}`);
  }

  if (analysisData.comments) {
    feedbackParts.push(`Comments: ${analysisData.comments}`);
  }

  return feedbackParts.join('\n\n');
}
