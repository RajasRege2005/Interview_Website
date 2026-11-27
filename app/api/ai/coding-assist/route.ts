import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';
import { stripPreamble } from '@/lib/aiUtils';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const {
      action = 'debug_error',
      problemTitle = 'Algorithmic Challenge',
      problemDescription = '',
      code = '',
      language = 'javascript',
      errorMessage,
      testCase
    } = body || {};

    // Number candidate's code line-by-line so LLM can cite exact line numbers
    const lines = code.split('\n');
    const numberedCode = lines
      .map((line: string, idx: number) => `${idx + 1} | ${line}`)
      .join('\n');

    const groqKey = process.env.GROQ_API_KEY;
    const grokKey = process.env.GROK_API_KEY || process.env.XAI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    let aiResponse = '';
    let activeProvider = 'Built-in Code Inspector';
    let apiError: string | null = null;

    const prompt = buildGrokPrompt(action, {
      problemTitle,
      problemDescription,
      code,
      numberedCode,
      language,
      errorMessage,
      testCase
    });

    // 1. Try Groq Cloud (Ultra-fast LPU inference)
    if (groqKey && groqKey.trim() && !aiResponse) {
      try {
        const groqClient = new OpenAI({
          apiKey: groqKey.trim(),
          baseURL: 'https://api.groq.com/openai/v1'
        });

        const completion = await groqClient.chat.completions.create({
          model: 'llama-3.3-70b-versatile',
          messages: [
            {
              role: 'system',
              content:
                'You are an expert technical interview mentor reviewing a candidate\'s live code for a coding test. ' +
                'Your feedback MUST be specifically grounded in the candidate\'s code lines and the specific problem at hand. ' +
                'Always reference exact line numbers (e.g. "**Line 4:** ...") when pointing out logic flaws, bugs, or optimizations. ' +
                'Do not dump full solution code; guide them with clear, targeted pointers.'
            },
            { role: 'user', content: prompt }
          ],
          temperature: 0.2,
          max_tokens: 800
        });

        aiResponse = completion.choices[0]?.message?.content || '';
        if (aiResponse) {
          activeProvider = 'Groq (Llama 3.3 70B)';
        }
      } catch (err: any) {
        console.warn('Groq primary model failed:', err.message);
        apiError = `Groq Error: ${err.message}`;
        try {
          const groqClient = new OpenAI({
            apiKey: groqKey.trim(),
            baseURL: 'https://api.groq.com/openai/v1'
          });
          const retryCompletion = await groqClient.chat.completions.create({
            model: 'llama-3.1-8b-instant',
            messages: [
              {
                role: 'system',
                content: 'You are an expert technical interview mentor. Reference exact line numbers from candidate code.'
              },
              { role: 'user', content: prompt }
            ],
            temperature: 0.2,
            max_tokens: 700
          });
          aiResponse = retryCompletion.choices[0]?.message?.content || '';
          if (aiResponse) {
            activeProvider = 'Groq (Llama 3.1 8B)';
            apiError = null;
          }
        } catch (e2: any) {
          console.warn('Groq fallback model failed:', e2.message);
        }
      }
    }

    // 2. Try xAI Grok
    if (grokKey && grokKey.trim() && !aiResponse) {
      try {
        const grokClient = new OpenAI({
          apiKey: grokKey.trim(),
          baseURL: 'https://api.x.ai/v1'
        });

        const completion = await grokClient.chat.completions.create({
          model: 'grok-beta',
          messages: [
            {
              role: 'system',
              content:
                'You are Grok, an expert technical interview mentor. Review candidate code with line-numbered precision. ' +
                'Reference specific line numbers (e.g. "**Line 3:** ...") and guide the candidate to fix the issue without outputting full solution code.'
            },
            { role: 'user', content: prompt }
          ],
          temperature: 0.2,
          max_tokens: 800
        });

        aiResponse = completion.choices[0]?.message?.content || '';
        if (aiResponse) {
          activeProvider = 'Grok (xAI)';
          apiError = null;
        }
      } catch (e: any) {
        console.warn('Grok API call failed:', e.message);
        apiError = `Grok Error: ${e.message}`;
      }
    }

    // 3. Try OpenAI
    if (openaiKey && openaiKey.trim() && !aiResponse) {
      try {
        const openaiClient = new OpenAI({ apiKey: openaiKey.trim() });
        const completion = await openaiClient.chat.completions.create({
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content:
                'You are an expert technical interview mentor. Reference candidate code lines directly (e.g. "**Line 4:** ...").'
            },
            { role: 'user', content: prompt }
          ],
          temperature: 0.2,
          max_tokens: 800
        });

        aiResponse = completion.choices[0]?.message?.content || '';
        if (aiResponse) {
          activeProvider = 'OpenAI (GPT-4o-mini)';
          apiError = null;
        }
      } catch (e: any) {
        console.warn('OpenAI fallback failed:', e.message);
        apiError = `OpenAI Error: ${e.message}`;
      }
    }

    // 4. Intelligent, live line-grounded code analyzer fallback
    if (!aiResponse) {
      aiResponse = analyzeCodeWithLineNumbers(action, {
        problemTitle,
        language,
        errorMessage,
        code,
        lines
      });
      activeProvider = 'Built-in Code Inspector';
    }

    const cleanedResponse = stripPreamble(aiResponse);

    return NextResponse.json({
      success: true,
      provider: activeProvider,
      response: cleanedResponse,
      apiNotice: apiError ? `(Fallback notice: ${apiError})` : undefined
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
    return `The candidate is attempting the challenge "${data.problemTitle}" using ${data.language}.

Here is the candidate's current code with LINE NUMBERS:
\`\`\`${data.language}
${data.numberedCode}
\`\`\`

Problem Description:
${data.problemDescription?.slice(0, 800)}

Please provide a user-friendly, structured breakdown:
1. **Core Goal & Variables:** Refer directly to the function parameters and variables defined on their code lines.
2. **Mental Walkthrough:** Trace an intuitive example step-by-step showing how data transforms.
3. **Key Edge Cases:** What boundary conditions they must handle in their implementation for "${data.problemTitle}".
Format in clear, readable Markdown with bullet points.`;
  }

  if (action === 'debug_error') {
    return `The candidate is debugging their code for "${data.problemTitle}" in ${data.language}.

Reported Test Error / Issue:
${data.errorMessage || 'Wrong Answer / Failed Assertion'}

Candidate's current code with EXACT LINE NUMBERS:
\`\`\`${data.language}
${data.numberedCode}
\`\`\`

CRITICAL INSTRUCTIONS:
1. **🚨 Pinpoint Line Number(s):** Quote the exact line numbers (e.g. "**Line 4:** \`...\`") where the flaw, incorrect assumption, or premature exit occurs.
2. **🔍 What Went Wrong:** Explain clearly why that line fails the test case or violates the requirements of "${data.problemTitle}".
3. **🎯 Targeted Fix Direction:** Give a clear algorithmic recommendation on how to adjust that specific line or block without writing the full solution code.`;
  }

  return `The candidate is requesting an algorithmic hint for "${data.problemTitle}" in ${data.language}.

Candidate's current code with EXACT LINE NUMBERS:
\`\`\`${data.language}
${data.numberedCode}
\`\`\`

Please provide:
1. **Current Code Assessment:** What they have done well so far in their code for "${data.problemTitle}" (citing line numbers).
2. **Next Step Hint:** Point to the exact block or line that needs improvement or data structure change.
3. **Target Complexity:** Optimal Big-O time and space to aim for (e.g. O(N) or O(N log N)).`;
}

/**
 * Returns specific algorithmic domain guidance for the current challenge
 */
function getProblemDomainGuidance(title: string): {
  approach: string;
  edgeCases: string;
  dataStructures: string;
} {
  const lower = title.toLowerCase();

  if (lower.includes('merge') || lower.includes('interval')) {
    return {
      approach: "1. Sort the intervals by their starting times.\n2. Iterate through each interval: if the current interval begins before (or when) the previous interval ends, merge them by setting the end to max(prevEnd, currEnd).\n3. Otherwise, push the current interval as a distinct non-overlapping interval.",
      edgeCases: "Single interval, intervals that completely encompass others (e.g. [1, 5] and [2, 3]), already sorted vs unsorted inputs.",
      dataStructures: "Sorting (O(N log N)) followed by a single-pass vector/array accumulation (O(N))."
    };
  }

  if (lower.includes('two sum') || lower.includes('2 sum')) {
    return {
      approach: "1. Maintain a Hash Map mapping visited numbers to their indices.\n2. For each number x at index i, check if (target - x) exists in the map.\n3. If found, return [map[target - x], i]. Otherwise, record map[x] = i.",
      edgeCases: "Array with duplicate numbers (e.g. [3, 3] with target 6), negative integers, and ensuring the same index is not used twice.",
      dataStructures: "Hash Map / unordered_map / dict for O(N) time and O(N) space."
    };
  }

  if (lower.includes('parenthes') || lower.includes('bracket') || lower.includes('valid-parentheses')) {
    return {
      approach: "1. Use a Stack data structure.\n2. When encountering an opening bracket '(', '{', '[', push it onto the stack.\n3. When encountering a closing bracket, verify that the stack is not empty and that the top item is the matching opener. Pop it.\n4. At the end, return true only if the stack is completely empty.",
      edgeCases: "String starting with a closing bracket, odd-length strings, or remaining unclosed openers at the end.",
      dataStructures: "Stack (LIFO) for O(N) time and O(N) space."
    };
  }

  if (lower.includes('longest substring') || lower.includes('repeating')) {
    return {
      approach: "1. Use a Sliding Window with two pointers: left and right.\n2. Advance right to inspect each character. Keep a set or map of character positions within the current window.\n3. If a duplicate is encountered, advance left until the duplicate is evicted.\n4. Update maxLength = max(maxLength, right - left + 1) at each step.",
      edgeCases: "Empty string (length 0), string of identical characters (e.g. 'bbbbb'), string with spaces and special symbols.",
      dataStructures: "Sliding window with Hash Set or lookup array for O(N) time."
    };
  }

  if (lower.includes('stock') || lower.includes('buy')) {
    return {
      approach: "1. Track the minimum price seen so far (minPrice initialized to infinity or prices[0]).\n2. For each price, compute the profit if sold today: profit = price - minPrice.\n3. Update maxProfit if profit is higher, and update minPrice if current price is lower.",
      edgeCases: "Prices strictly decreasing (return 0 profit, never negative), single day price list.",
      dataStructures: "Single pass greedy tracking for O(N) time and O(1) space."
    };
  }

  return {
    approach: "Break down the inputs into an iteration loop or window. Identify the core condition that must hold on every step.",
    edgeCases: "Empty inputs, single elements, boundary values, and duplicate elements.",
    dataStructures: "Consider if sorting or a hash map / two-pointer window provides optimal linear runtime."
  };
}

/**
 * Real, live syntactic and algorithmic heuristic code analyzer that inspects the candidate's actual lines.
 */
function analyzeCodeWithLineNumbers(action: string, data: {
  problemTitle: string;
  language: string;
  errorMessage?: string;
  code: string;
  lines: string[];
}): string {
  const { problemTitle, language, errorMessage, lines } = data;
  const domain = getProblemDomainGuidance(problemTitle);

  // 1. Scan lines for structural clues
  let functionLine = -1;
  let functionSignature = '';
  const loopLines: number[] = [];
  const returnLines: number[] = [];
  const placeholderReturnLines: { line: number; text: string }[] = [];
  const offByOneLines: number[] = [];
  let mapOrSetFound = false;
  let realLogicLinesCount = 0;

  let openBraces = 0;
  let openParens = 0;
  let openBrackets = 0;
  let firstUnmatchedBraceLine = -1;

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const line = rawLine.trim();

    // Check function declaration across JS, TS, Python, C++, Java
    const isFuncHeader =
      line.includes('(') &&
      (
        line.startsWith('function ') ||
        line.startsWith('def ') ||
        line.startsWith('const ') ||
        line.startsWith('let ') ||
        line.includes('twoSum') ||
        line.includes('isValid') ||
        line.includes('lengthOfLongestSubstring') ||
        line.includes('maxProfit') ||
        line.includes('merge') ||
        line.includes('solution') ||
        /\b(int|void|vector|boolean|bool|String|auto|double|long)\b.*\(.*\)/.test(line)
      ) &&
      !line.startsWith('//') &&
      !line.startsWith('/*');

    if (isFuncHeader && functionLine === -1) {
      functionLine = lineNum;
      functionSignature = line;
    }

    // Bracket tracking
    for (const ch of line) {
      if (ch === '{') openBraces++;
      if (ch === '}') {
        openBraces--;
        if (openBraces < 0 && firstUnmatchedBraceLine === -1) firstUnmatchedBraceLine = lineNum;
      }
      if (ch === '(') openParens++;
      if (ch === ')') openParens--;
      if (ch === '[') openBrackets++;
      if (ch === ']') openBrackets--;
    }

    // Loops
    if (line.startsWith('for ') || line.startsWith('for(') || line.startsWith('while ') || line.startsWith('while(')) {
      loopLines.push(lineNum);
      if (line.includes('<=') && (line.includes('.length') || line.includes('.size()') || line.includes('len('))) {
        offByOneLines.push(lineNum);
      }
    }

    // Returns
    if (line.startsWith('return ') || line === 'return;' || line === 'pass') {
      returnLines.push(lineNum);
      // Check placeholder returns
      const isPlaceholder =
        line === 'return 0;' ||
        line === 'return 0' ||
        line === 'return [];' ||
        line === 'return []' ||
        line === 'return {};' ||
        line === 'return {};' ||
        line === 'return null;' ||
        line === 'return "";' ||
        line === 'return false;' ||
        line === 'pass' ||
        line.includes('return new int[0]') ||
        line.includes('return input_val') ||
        line === 'return {};';

      if (isPlaceholder) {
        placeholderReturnLines.push({ line: lineNum, text: line });
      }
    }

    // Hash maps / Sets
    if (
      line.includes('new Map') ||
      line.includes('new Set') ||
      line.includes('unordered_map') ||
      line.includes('unordered_set') ||
      line.includes('HashMap') ||
      line.includes('HashSet') ||
      line.includes('dict()') ||
      line.includes('stack<') ||
      line.includes('std::stack')
    ) {
      mapOrSetFound = true;
    }

    // Exclude boilerplate statements from "real logic"
    const isBoilerplate =
      !line ||
      line.startsWith('//') ||
      line.startsWith('/*') ||
      line.startsWith('*') ||
      line.startsWith('#') ||
      line.startsWith('using namespace') ||
      line.startsWith('import ') ||
      line.startsWith('class ') ||
      line === 'public:' ||
      line === 'private:' ||
      line === '{' ||
      line === '}' ||
      line === '};' ||
      isFuncHeader;

    if (!isBoilerplate) {
      realLogicLinesCount++;
    }
  });

  const hasRealLogic = realLogicLinesCount > 1; // More than just a single placeholder return
  const fnDisplay = functionLine !== -1 ? `**Line ${functionLine}:** \`${functionSignature}\`` : `Main Function in ${language}`;

  // Case 1: USER IS STILL ON STARTER CODE (hasn't written logic yet)
  if (!hasRealLogic && placeholderReturnLines.length > 0) {
    const ph = placeholderReturnLines[0];
    return `### 💡 Getting Started on "${problemTitle}"

- **Current Status:** You are currently on the starter boilerplate. No algorithmic logic has been implemented yet!
- **Function Entry:** ${fnDisplay}
- **Current Exit:** **Line ${ph.line}:** \`${ph.text}\` *(returns default empty placeholder)*

**Recommended Step-by-Step Approach:**
${domain.approach}

---
**Key Edge Cases to Keep in Mind:**
${domain.edgeCases}

**Optimal Data Structure:** ${domain.dataStructures}`;
  }

  // Action: EXPLAIN PROBLEM
  if (action === 'explain_problem') {
    return `### 💡 Problem Walkthrough for "${problemTitle}"

- **Function Entry Point:** ${fnDisplay}
- **Current Code State:** ${hasRealLogic ? `Active implementation (${lines.length} lines total, with loops detected on ${loopLines.length > 0 ? `Line(s) ${loopLines.join(', ')}` : 'no loops yet'}).` : 'Starter boilerplate.'}

**Target Algorithm Strategy:**
${domain.approach}

---
**Watch Out For Edge Cases:**
${domain.edgeCases}

**Target Complexity:** ${domain.dataStructures}`;
  }

  // Action: DEBUG ERROR
  if (action === 'debug_error') {
    let debugNotes: string[] = [];

    // 1. Bracket syntax error
    if (openBraces !== 0 || openParens !== 0 || openBrackets !== 0) {
      debugNotes.push(
        `🚨 **Syntax Warning (Unclosed Delimiters):**\n` +
        `- Detected unmatched delimiters: \`{\` delta: ${openBraces}, \`(\` delta: ${openParens}, \`[\` delta: ${openBrackets}.\n` +
        `- Check around **Line ${firstUnmatchedBraceLine !== -1 ? firstUnmatchedBraceLine : lines.length}** to ensure every opening brace has its matching closing partner.`
      );
    }

    // 2. Off-by-one errors
    if (offByOneLines.length > 0) {
      debugNotes.push(
        `🚨 **Off-by-One Loop Bound Detected:**\n` +
        `- At **Line ${offByOneLines.join(', ')}:** \`${lines[offByOneLines[0] - 1]?.trim()}\`\n` +
        `- In ${language}, indexing starts at 0. Using \`<=\` on size/length accesses out-of-bounds on the final step. Change to \`<\`.`
      );
    }

    // 3. Premature return inside loop
    if (loopLines.length > 0 && returnLines.length > 0) {
      const returnInsideLoop = returnLines.find(r => r > loopLines[0]);
      if (returnInsideLoop && lines[returnInsideLoop - 1]?.includes('return') && !lines[returnInsideLoop - 1]?.includes('if')) {
        debugNotes.push(
          `⚠️ **Premature Return in Loop Body:**\n` +
          `- At **Line ${returnInsideLoop}:** \`${lines[returnInsideLoop - 1]?.trim()}\`\n` +
          `- Ensure this return statement is guarded by a conditional \`if\` check; otherwise, your loop will terminate immediately on the very first iteration!`
        );
      }
    }

    // 4. Missing return statement
    if (returnLines.length === 0 && language !== 'python') {
      debugNotes.push(
        `🚨 **Missing Return Statement:**\n` +
        `- Your function does not return any computed result. The test runner receives \`undefined\` or garbage output.`
      );
    }

    // 5. Nested quadratic loops
    if (loopLines.length >= 2) {
      debugNotes.push(
        `⚠️ **Quadratic Complexity Warning ($O(N^2)$):**\n` +
        `- Nested loops detected on **Line ${loopLines[0]}** and **Line ${loopLines[1]}**.\n` +
        `- If input size $N$ reaches $10^4$ or $10^5$, this will exceed the interview time limit. Consider using ${domain.dataStructures}.`
      );
    }

    if (debugNotes.length > 0) {
      return `### 🛠️ Live Code Diagnostic for "${problemTitle}"

${debugNotes.join('\n\n')}

---
**Reported Test Failure:** \`${errorMessage || 'Assertion mismatch on test suite'}\`
**Fix Checklist for "${problemTitle}":**
${domain.approach}`;
    }

    // General targeted feedback when syntax is clean but logic assertion failed
    const lastReturn = returnLines[returnLines.length - 1];
    return `### 🛠️ Line-by-Line Logic Diagnostic for "${problemTitle}"

- **Entry Point:** ${fnDisplay}
- **Exit Point:** ${lastReturn ? `**Line ${lastReturn}:** \`${lines[lastReturn - 1]?.trim()}\`` : 'No explicit return line'}
- **Test Feedback:** \`${errorMessage || 'Failed assertion on test case'}\`

**Recommended Checklist for "${problemTitle}":**
${domain.approach}

---
**Edge Cases to Verify:**
${domain.edgeCases}`;
  }

  // Action: HINT
  if (loopLines.length >= 2 && !mapOrSetFound) {
    return `### 🚀 Algorithmic Optimization Hint for "${problemTitle}"

1. **Current Code Structure:** You are currently using nested iterations on **Line ${loopLines[0]}** and **Line ${loopLines[1]}** ($O(N^2)$ time).
2. **Key Insight:** ${domain.approach}
3. **Target Complexity:** ${domain.dataStructures}`;
  }

  return `### 🚀 Progressive Algorithmic Hint for "${problemTitle}"

1. **Focus Area:** ${loopLines.length > 0 ? `Inspect loop logic around **Line ${loopLines[0]}**` : 'Inside your main function body'}.
2. **Recommended Algorithm:**
${domain.approach}

3. **Optimal Big-O Target:** ${domain.dataStructures}`;
}
