import jsPDF from 'jspdf';

export interface Report {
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
  profiles?: {
    name: string;
  };
}

export async function generateReportPDF(report: Report, candidateName?: string) {
  const pdf = new jsPDF();
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  let yPosition = 20;

  // Helper function to check if we need a new page
  const checkNewPage = (requiredSpace: number) => {
    if (yPosition + requiredSpace > pageHeight - 20) {
      pdf.addPage();
      yPosition = 20;
    }
  };

  // Header
  pdf.setFontSize(24);
  pdf.setTextColor(40, 44, 52);
  pdf.text('Interview Performance Report', pageWidth / 2, yPosition, { align: 'center' });
  yPosition += 15;

  // Horizontal line
  pdf.setDrawColor(200, 200, 200);
  pdf.line(20, yPosition, pageWidth - 20, yPosition);
  yPosition += 10;

  // Candidate Info
  pdf.setFontSize(12);
  pdf.setTextColor(60, 60, 60);
  pdf.text(`Candidate: ${candidateName || 'N/A'}`, 20, yPosition);
  yPosition += 7;

  const reportDate = new Date(report.created_at).toLocaleDateString();
  pdf.text(`Report Date: ${reportDate}`, 20, yPosition);
  yPosition += 7;

  const sessionDate = report.interview_sessions?.created_at
    ? new Date(report.interview_sessions.created_at).toLocaleDateString()
    : 'N/A';
  pdf.text(`Interview Date: ${sessionDate}`, 20, yPosition);
  yPosition += 15;

  // Overall Scores Section
  checkNewPage(50);
  pdf.setFontSize(14);
  pdf.setTextColor(40, 44, 52);
  pdf.text('Performance Scores', 20, yPosition);
  yPosition += 10;

  pdf.setFontSize(11);
  pdf.setTextColor(60, 60, 60);

  const scores = [
    { label: 'Overall Score', value: report.overall_score },
    { label: 'Speech Score', value: report.speech_score },
    { label: 'Content Score', value: report.content_score },
    { label: 'Confidence Score', value: report.confidence_score },
  ];

  scores.forEach((score) => {
    const scoreText = `${score.label}: ${score.value}/100`;
    pdf.text(scoreText, 25, yPosition);

    // Draw a score bar
    const barWidth = (score.value / 100) * 60;
    const barColor = score.value >= 80 ? [76, 175, 80] : score.value >= 60 ? [255, 193, 7] : [244, 67, 54];
    pdf.setFillColor(...barColor);
    pdf.rect(130, yPosition - 3, barWidth, 5, 'F');

    pdf.setDrawColor(200, 200, 200);
    pdf.rect(130, yPosition - 3, 60, 5);

    yPosition += 8;
  });

  yPosition += 8;

  // Interview Details Section
  checkNewPage(40);
  pdf.setFontSize(14);
  pdf.setTextColor(40, 44, 52);
  pdf.text('Interview Details', 20, yPosition);
  yPosition += 10;

  pdf.setFontSize(11);
  pdf.setTextColor(60, 60, 60);

  if (report.interview_sessions) {
    const { category, question } = report.interview_sessions;
    pdf.text(`Category: ${category || 'N/A'}`, 25, yPosition);
    yPosition += 7;

    // Question - with text wrapping
    const questionLabel = 'Question:';
    pdf.text(questionLabel, 25, yPosition);
    const wrappedQuestion = pdf.splitTextToSize(question || 'N/A', pageWidth - 50);
    pdf.setFontSize(10);
    pdf.setTextColor(80, 80, 80);
    pdf.text(wrappedQuestion, 35, yPosition + 3);
    yPosition += wrappedQuestion.length * 4 + 8;
  }

  // Feedback Section
  checkNewPage(40);
  pdf.setFontSize(14);
  pdf.setTextColor(40, 44, 52);
  pdf.text('Feedback', 20, yPosition);
  yPosition += 10;

  pdf.setFontSize(11);
  pdf.setTextColor(60, 60, 60);

  if (report.feedback) {
    const wrappedFeedback = pdf.splitTextToSize(report.feedback, pageWidth - 40);
    pdf.text(wrappedFeedback, 25, yPosition);
    yPosition += wrappedFeedback.length * 5;
  } else {
    pdf.text('No feedback provided', 25, yPosition);
  }

  // Transcript Section (if available)
  if (report.interview_sessions?.transcript) {
    checkNewPage(40);
    yPosition += 10;
    pdf.setFontSize(14);
    pdf.setTextColor(40, 44, 52);
    pdf.text('Interview Transcript', 20, yPosition);
    yPosition += 10;

    pdf.setFontSize(10);
    pdf.setTextColor(60, 60, 60);
    const wrappedTranscript = pdf.splitTextToSize(report.interview_sessions.transcript, pageWidth - 40);
    
    // Limit transcript to first 100 lines or so to avoid huge PDFs
    const truncatedTranscript = wrappedTranscript.slice(0, 50);
    pdf.text(truncatedTranscript, 25, yPosition);

    if (wrappedTranscript.length > 50) {
      yPosition += truncatedTranscript.length * 3 + 5;
      pdf.setFontSize(9);
      pdf.setTextColor(150, 150, 150);
      pdf.text('[Transcript truncated - see full report for complete text]', 25, yPosition);
    }
  }

  // Footer
  pdf.setFontSize(9);
  pdf.setTextColor(150, 150, 150);
  pdf.text(
    `Generated on ${new Date().toLocaleString()}`,
    pageWidth / 2,
    pageHeight - 10,
    { align: 'center' }
  );

  return pdf;
}
