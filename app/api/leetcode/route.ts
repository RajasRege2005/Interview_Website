import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import { CURATED_CODING_PROBLEMS, getRandomProblem } from '@/lib/codingTestEngine';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug');
    const random = searchParams.get('random') === 'true';
    const difficulty = searchParams.get('difficulty') || undefined;

    // 1. If random question requested
    if (random) {
      // First try to grab a random row from Supabase
      try {
        let query = supabase.from('coding_questions').select('id, frontend_id, title, title_slug, difficulty');
        if (difficulty && difficulty !== 'All') {
          query = query.eq('difficulty', difficulty);
        }
        const { data: dbQuestions } = await query.limit(50);
        if (dbQuestions && dbQuestions.length > 0) {
          const randomIndex = Math.floor(Math.random() * dbQuestions.length);
          const chosen = dbQuestions[randomIndex];
          return NextResponse.json({
            problem: chosen,
            source: 'supabase_random'
          });
        }
      } catch (err) {
        console.warn('Supabase random fetch fallback:', err);
      }

      // Fallback to dynamic timestamp-based curated problem
      const randomCurated = getRandomProblem(difficulty);
      return NextResponse.json({
        problem: {
          id: randomCurated.id,
          frontend_id: '1',
          title: randomCurated.title,
          title_slug: randomCurated.titleSlug,
          difficulty: randomCurated.difficulty
        },
        source: 'curated_random'
      });
    }

    // 2. If specific problem slug requested
    if (slug) {
      // Check curated first
      const curated = CURATED_CODING_PROBLEMS.find(p => p.titleSlug === slug);
      if (curated) {
        return NextResponse.json({
          problem: curated,
          source: 'curated'
        });
      }

      // Check Supabase cached questions
      try {
        const { data: dbProblem } = await supabase
          .from('coding_questions')
          .select('*')
          .eq('title_slug', slug)
          .single();

        if (dbProblem) {
          return NextResponse.json({
            problem: dbProblem,
            source: 'supabase'
          });
        }
      } catch (e) {
        // continue to live API
      }

      // Fetch live from Leetcode API
      try {
        const res = await fetch(`https://leetcode-api-pied.vercel.app/problem/${slug}`, {
          next: { revalidate: 3600 }
        });
        if (res.ok) {
          const leetcodeData = await res.json();
          return NextResponse.json({
            problem: leetcodeData,
            source: 'leetcode_api'
          });
        }
      } catch (e) {
        console.warn('Failed to reach LeetCode API:', e);
      }
    }

    // Default: Return problem list
    const res = await fetch('https://leetcode-api-pied.vercel.app/problems', {
      next: { revalidate: 86400 }
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json({ problems: data.slice(0, 100) });
    }

    return NextResponse.json({ problems: CURATED_CODING_PROBLEMS });
  } catch (error: any) {
    console.error('LeetCode API route error:', error);
    return NextResponse.json(
      { error: 'Failed to retrieve LeetCode question', fallback: CURATED_CODING_PROBLEMS[0] },
      { status: 500 }
    );
  }
}
