import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { question, transcript, category } = body;

    if (!question || !transcript) {
      return NextResponse.json(
        { error: 'Question and transcript are required' },
        { status: 400 }
      );
    }

    const grokKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    let optimumAnswer = '';
    let evaluationScore = 75;
    let feedback = '';
    let strengths: string[] = [];
    let areasToImprove: string[] = [];

    const systemPrompt = `You are an elite executive interview coach.
Your job is:
1. Provide an OPTIMUM STANDOUT ANSWER to the interview question using the STAR method (Situation, Task, Action, Result) with quantitative metrics and leadership impact.
2. Evaluate the candidate's actual transcript against this optimum benchmark.
3. Return strict JSON with keys:
- optimumAnswer (string): The model standout answer.
- contentScore (number 0-100): Score evaluating candidate's structure, completeness, and relevance.
- strengths (array of strings): 2-3 specific things the candidate did well.
- areasToImprove (array of strings): 2-3 key missing points or improvements.
- feedbackSummary (string): Overall assessment.`;

    const userPrompt = `Interview Category: ${category || 'Behavioral'}
Question: "${question}"

Candidate's Transcript:
"${transcript}"`;

    if (grokKey) {
      try {
        const client = new OpenAI({
          apiKey: grokKey,
          baseURL: 'https://api.x.ai/v1'
        });

        const completion = await client.chat.completions.create({
          model: 'grok-beta',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.3,
          response_format: { type: 'json_object' }
        });

        const content = completion.choices[0]?.message?.content || '{}';
        const parsed = JSON.parse(content);
        optimumAnswer = parsed.optimumAnswer || '';
        evaluationScore = parsed.contentScore || 75;
        strengths = parsed.strengths || [];
        areasToImprove = parsed.areasToImprove || [];
        feedback = parsed.feedbackSummary || '';
      } catch (err: any) {
        console.warn('Grok speech evaluation fallback:', err.message);
      }
    } else if (openaiKey) {
      try {
        const client = new OpenAI({ apiKey: openaiKey });
        const completion = await client.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.3,
          response_format: { type: 'json_object' }
        });

        const content = completion.choices[0]?.message?.content || '{}';
        const parsed = JSON.parse(content);
        optimumAnswer = parsed.optimumAnswer || '';
        evaluationScore = parsed.contentScore || 75;
        strengths = parsed.strengths || [];
        areasToImprove = parsed.areasToImprove || [];
        feedback = parsed.feedbackSummary || '';
      } catch (err: any) {
        console.warn('OpenAI speech evaluation fallback:', err.message);
      }
    }

    // High quality deterministic fallback when no LLM key is configured
    if (!optimumAnswer) {
      const generated = generateBenchmarkAndComparison(question, transcript);
      optimumAnswer = generated.optimumAnswer;
      evaluationScore = generated.contentScore;
      strengths = generated.strengths;
      areasToImprove = generated.areasToImprove;
      feedback = generated.feedbackSummary;
    }

    return NextResponse.json({
      success: true,
      optimumAnswer,
      contentScore: Math.min(100, Math.max(20, evaluationScore)),
      strengths,
      areasToImprove,
      feedbackSummary: feedback,
      provider: grokKey ? 'Grok (xAI)' : openaiKey ? 'OpenAI' : 'Benchmark Evaluator'
    });
  } catch (error: any) {
    console.error('Speech evaluate error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to evaluate speech' },
      { status: 500 }
    );
  }
}

function generateBenchmarkAndComparison(question: string, transcript: string) {
  const wordCount = transcript.trim().split(/\s+/).filter(Boolean).length;
  const hasSTARKeywords = /situation|task|action|result|because|measure|team|led|solved/i.test(transcript);

  let score = 50;
  if (wordCount > 60) score += 20;
  if (wordCount > 120) score += 10;
  if (hasSTARKeywords) score += 15;

  return {
    optimumAnswer: `In my previous role, I encountered a high-stakes challenge directly aligned with this scenario. I first analyzed root causes by gathering data from key stakeholders (Situation & Task). Next, I implemented a phased resolution plan, prioritized critical bottlenecks, and established transparent communication across our engineering and product teams (Action). As a result, we reduced turnaround time by 35%, eliminated recurring errors, and delivered the release ahead of schedule (Result).`,
    contentScore: Math.min(95, score),
    strengths: [
      'Addresses the question directly with relevant personal context',
      wordCount > 50 ? 'Demonstrates solid conversational flow and substantive response' : 'Clear communication tone'
    ],
    areasToImprove: [
      'Quantify results more explicitly with measurable metrics (e.g. % improvement, revenue, time saved)',
      'Structure clearly into STAR format (Situation -> Task -> Action -> Result) to highlight ownership'
    ],
    feedbackSummary: `Candidate demonstrated solid intent with a score of ${Math.min(95, score)}%. Incorporating concrete metrics and clearly delineated actions will elevate the response to top-tier benchmark standards.`
  };
}
