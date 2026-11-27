import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { error: 'User ID is required' },
        { status: 400 }
      );
    }

    // Fetch reports for the user
    const { data: reports, error } = await supabase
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
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Database error:', error);
      return NextResponse.json(
        { error: 'Failed to fetch reports' },
        { status: 500 }
      );
    }

    return NextResponse.json(reports);
  } catch (error) {
    console.error('Error fetching reports:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      session_id,
      user_id,
      overall_score,
      speech_score,
      content_score,
      confidence_score,
      feedback,
    } = body;

    if (!session_id || !user_id) {
      return NextResponse.json(
        { error: 'Session ID and User ID are required' },
        { status: 400 }
      );
    }

    // Insert report into database
    const { data: report, error } = await supabase
      .from('interview_reports')
      .insert([
        {
          session_id,
          user_id,
          overall_score,
          speech_score,
          content_score,
          confidence_score,
          feedback,
        },
      ])
      .select();

    if (error) {
      console.error('Database error:', error);
      return NextResponse.json(
        { error: 'Failed to save report' },
        { status: 500 }
      );
    }

    return NextResponse.json(report[0], { status: 201 });
  } catch (error) {
    console.error('Error saving report:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
