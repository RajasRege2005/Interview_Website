import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      action, // 'explain_problem' | 'debug_error' | 'hint'
      problemTitle,
      problemDescription,
      code,
      language,
      errorMessage,
      testCase
    } = body;

    // Check for Grok / xAI key or OpenAI key
    const grokKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    let aiResponse = '';

    if (grokKey) {
      try {
        const client = new OpenAI({
          apiKey: grokKey,
          baseURL: 'https://api.x.ai/v1'
        });

        const prompt = buildGrokPrompt(action, {
          problemTitle,
          problemDescription,
          code,
          language,
          errorMessage,
          testCase
        });

        const completion = await client.chat.completions.create({
          model: 'grok-beta',
          messages: [
            {
              role: 'system',
              content:
                'You are Grok, an expert technical interview mentor. Provide clear, concise, actionable advice. Do not write the full solution directly; guide the candidate to understand and fix it themselves.'
            },
            { role: 'user', content: prompt }
          ],
          temperature: 0.3,
          max_tokens: 600
        });

        aiResponse = completion.choices[0]?.message?.content || '';
      } catch (e: any) {
        console.warn('Grok API call failed, falling back:', e.message);
      }
    } else if (openaiKey) {
      try {
        const client = new OpenAI({ apiKey: openaiKey });
        const prompt = buildGrokPrompt(action, {
          problemTitle,
          problemDescription,
          code,
          language,
          errorMessage,
          testCase
        });

        const completion = await client.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are an expert technical interview mentor. Guide the candidate constructively without handing over full solutions.'
            },
            { role: 'user', content: prompt }
          ],
          temperature: 0.3,
          max_tokens: 600
        });

        aiResponse = completion.choices[0]?.message?.content || '';
      } catch (e: any) {
        console.warn('OpenAI fallback failed:', e.message);
      }
    }

    // Intelligent local fallback if no remote key or network call fails
    if (!aiResponse) {
      aiResponse = generateLocalMentorGuidance(action, {
        problemTitle,
        language,
        errorMessage,
        code
      });
    }

    return NextResponse.json({
      success: true,
      provider: grokKey ? 'Grok (xAI)' : openaiKey ? 'OpenAI' : 'Assistant Engine',
      response: aiResponse
    });
  } catch (error: any) {
    console.error('Coding assist error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to generate assistance' },
      { status: 500 }
    );
  }
}

function buildGrokPrompt(action: string, data: any): string {
  if (action === 'explain_problem') {
    return `Explain the problem "${data.problemTitle}" clearly and intuitively.
Problem description:
${data.problemDescription?.slice(0, 800)}

Please provide:
1. Core objective in 1-2 simple sentences.
2. An intuitive analogy or simple walk-through.
3. Key edge cases to watch out for.`;
  }

  if (action === 'debug_error') {
    return `The candidate is attempting "${data.problemTitle}" in ${data.language}.
Error / Issue:
${data.errorMessage || 'Test case failed'}

Candidate code:
\`\`\`${data.language}
${data.code}
\`\`\`

Explain:
1. What the error or logic flaw means.
2. The specific line or logic where the assumption breaks.
3. Suggest a conceptual fix without outputting complete full solution code.`;
  }

  return `Give a progressive algorithmic hint for "${data.problemTitle}".
Candidate is using ${data.language}.
Suggest optimal time and space complexity and what data structure (e.g. hash map, two pointers, sliding window) they should consider.`;
}

function generateLocalMentorGuidance(action: string, data: any): string {
  if (action === 'explain_problem') {
    return `### 💡 Understanding "${data.problemTitle || 'Challenge'}"
- **Objective:** You need to process the input structure and return the expected output while satisfying the problem constraints.
- **Key Edge Cases:** Consider empty inputs, duplicate elements, negative numbers, and boundary limits.
- **Mental Model:** Trace what values change on each step before writing code.`;
  }

  if (action === 'debug_error') {
    return `### 🛠️ Debug Analysis
- **Detected Issue:** \`${data.errorMessage || 'Failed assertion on test case'}\`
- **Common Causes in ${data.language || 'code'}:**
  1. Off-by-one errors in loop boundaries or slice indices.
  2. Returning undefined/null instead of the expected data structure.
  3. Not handling edge cases like duplicate elements or empty arrays.
- **Next Step:** Print values inside your loop using \`console.log\` or \`print\` to verify the state on each iteration.`;
  }

  return `### 🚀 Algorithmic Strategy
- **Time Complexity Target:** Strive for O(n) or O(n log n). Avoid O(n²) nested iterations if inputs reach 10⁴.
- **Recommended Data Structure:** Consider using a Hash Map or Two Pointers to trade minimal extra space for linear time complexity.`;
}
