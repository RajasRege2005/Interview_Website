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
    transcript?: string;
    recording_url?: string;
    ai_analysis?: string;
    created_at?: string;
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

  const isLiveCoding = report.interview_sessions?.category === 'Technical Live Coding';

  // Helper function to check if we need a new page
  const checkNewPage = (requiredSpace: number) => {
    if (yPosition + requiredSpace > pageHeight - 20) {
      pdf.addPage();
      yPosition = 20;
    }
  };

  // Header
  pdf.setFontSize(22);
  pdf.setTextColor(24, 24, 27);
  const title = isLiveCoding
    ? 'Technical Live Coding Assessment Report'
    : 'Interview Performance Report';
  pdf.text(title, pageWidth / 2, yPosition, { align: 'center' });
  yPosition += 12;

  // Horizontal line
  pdf.setDrawColor(220, 220, 225);
  pdf.line(20, yPosition, pageWidth - 20, yPosition);
  yPosition += 10;

  // Candidate Info
  pdf.setFontSize(11);
  pdf.setTextColor(70, 70, 80);
  pdf.text(`Candidate: ${candidateName || 'Candidate'}`, 20, yPosition);
  yPosition += 6;

  const reportDate = new Date(report.created_at).toLocaleDateString();
  pdf.text(`Assessment Date: ${reportDate}`, 20, yPosition);
  yPosition += 6;

  if (report.interview_sessions) {
    const { category, question } = report.interview_sessions;
    pdf.text(`Category: ${category || 'Interview'}`, 20, yPosition);
    yPosition += 6;

    if (question) {
      const questionLabel = isLiveCoding ? 'Problem: ' : 'Question: ';
      pdf.text(questionLabel, 20, yPosition);
      const wrappedQuestion = pdf.splitTextToSize(question, pageWidth - 50);
      pdf.setFontSize(10);
      pdf.setTextColor(90, 90, 100);
      pdf.text(wrappedQuestion, 42, yPosition);
      yPosition += Math.max(wrappedQuestion.length * 5, 8);
    }
  }

  yPosition += 4;

  // Performance Scores Section
  checkNewPage(50);
  pdf.setFontSize(13);
  pdf.setTextColor(24, 24, 27);
  pdf.text('Performance Summary', 20, yPosition);
  yPosition += 8;

  pdf.setFontSize(10);
  pdf.setTextColor(70, 70, 80);

  const scores = isLiveCoding
    ? [
        { label: 'Overall Score', value: report.overall_score },
        { label: 'Test Case Accuracy', value: report.content_score },
        { label: 'Code Quality & Structure', value: report.speech_score },
        { label: 'Time Management', value: report.confidence_score },
      ]
    : [
        { label: 'Overall Score', value: report.overall_score },
        { label: 'Speech & Delivery', value: report.speech_score },
        { label: 'Content & Knowledge', value: report.content_score },
        { label: 'Confidence & Focus', value: report.confidence_score },
      ];

  scores.forEach((score) => {
    const scoreText = `${score.label}: ${score.value}/100`;
    pdf.text(scoreText, 25, yPosition);

    // Draw a score bar
    const barWidth = Math.max(0, Math.min(60, (score.value / 100) * 60));
    const barColor =
      score.value >= 80 ? [16, 185, 129] : score.value >= 60 ? [245, 158, 11] : [239, 68, 68];
    pdf.setFillColor(barColor[0], barColor[1], barColor[2]);
    pdf.rect(130, yPosition - 3, barWidth, 4, 'F');

    pdf.setDrawColor(220, 220, 225);
    pdf.rect(130, yPosition - 3, 60, 4);

    yPosition += 7;
  });

  yPosition += 8;

  // Feedback Section
  checkNewPage(40);
  pdf.setFontSize(13);
  pdf.setTextColor(24, 24, 27);
  pdf.text('Assessment Feedback & Notes', 20, yPosition);
  yPosition += 8;

  pdf.setFontSize(10);
  pdf.setTextColor(70, 70, 80);

  if (report.feedback) {
    const wrappedFeedback = pdf.splitTextToSize(report.feedback, pageWidth - 40);
    pdf.text(wrappedFeedback, 25, yPosition);
    yPosition += wrappedFeedback.length * 5 + 6;
  } else {
    pdf.text('Assessment recorded successfully.', 25, yPosition);
    yPosition += 10;
  }

  // Code Submission or Transcript Section
  if (report.interview_sessions?.transcript) {
    checkNewPage(45);
    pdf.setFontSize(13);
    pdf.setTextColor(24, 24, 27);
    const sectionTitle = isLiveCoding ? 'Submitted Code Solution' : 'Interview Transcript';
    pdf.text(sectionTitle, 20, yPosition);
    yPosition += 8;

    pdf.setFontSize(8.5);
    pdf.setFont('courier', 'normal');
    pdf.setTextColor(50, 50, 60);

    const wrappedCode = pdf.splitTextToSize(report.interview_sessions.transcript, pageWidth - 45);
    const truncatedCode = wrappedCode.slice(0, 45);
    pdf.text(truncatedCode, 25, yPosition);

    if (wrappedCode.length > 45) {
      yPosition += truncatedCode.length * 3.5 + 4;
      pdf.setFontSize(8);
      pdf.setFont('helvetica', 'italic');
      pdf.setTextColor(140, 140, 150);
      pdf.text('[Code solution truncated for PDF summary - view full code in web portal]', 25, yPosition);
    }
  }

  // Footer
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(150, 150, 150);
  pdf.text(
    `RehearseAI Assessment • Generated on ${new Date().toLocaleString()}`,
    pageWidth / 2,
    pageHeight - 10,
    { align: 'center' }
  );

  return pdf;
}
