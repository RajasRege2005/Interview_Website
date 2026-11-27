import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const reportId = params.id;

    if (!reportId) {
      return NextResponse.json(
        { error: 'Report ID is required' },
        { status: 400 }
      );
    }

    // Fetch report details
    const { data: report, error } = await supabase
      .from('interview_reports')
      .select(`
        id,
        session_id,
        overall_score,
        speech_score,
        content_score,
        confidence_score,
        feedback,
        created_at,
        interview_sessions (
          id,
          category,
          question,
          transcript,
          recording_url,
          created_at
        ),
        profiles (
          name
        )
      `)
      .eq('id', reportId)
      .single();

    if (error || !report) {
      return NextResponse.json(
        { error: 'Report not found' },
        { status: 404 }
      );
    }

    // Return report data as JSON
    // The client will use jsPDF to generate the PDF
    return NextResponse.json(report);
  } catch (error) {
    console.error('Error fetching report for PDF:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
