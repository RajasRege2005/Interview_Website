/**
 * Shared AI mentor utilities for prompt sanitization, preamble removal, and response formatting.
 */

/**
 * Strips conversational filler, chatty preambles, and closing pleasantries.
 */
export function stripPreamble(raw: string): string {
  if (!raw) return '';

  let text = raw.trim();

  // 1. Remove common conversational greeting/filler preambles
  const preamblePatterns = [
    /^(?:Sure|Certainly|Of course|Hello|Hi|Hey|Okay|Alright|Great question)[,!\s\S]*?(?:Here(?:'s| is) (?:a |the |my )?(?:breakdown|analysis|feedback|walkthrough|guide|explanation|hint|look)[^:\n]*:?\s*)/i,
    /^(?:Here(?:'s| is) (?:a |the |my )?(?:breakdown|analysis|feedback|walkthrough|guide|explanation|hint|evaluation|diagnostic)[^:\n]*:?\s*)/i,
    /^(?:Based on your code(?: and problem statement)?[^:\n]*:?\s*)/i,
    /^(?:Let(?:'s| us) (?:take a look at|debug|analyze|break down) (?:your code|this problem)[^:\n]*:?\s*)/i,
    /^(?:I(?:'d| would) be happy to help(?: you with that)?[^:\n]*:?\s*)/i,
    /^(?:As an AI interview mentor[,!\s\S]*?:?\s*)/i,
  ];

  for (const pattern of preamblePatterns) {
    text = text.replace(pattern, '').trim();
  }

  // 2. Remove closing pleasantries
  const closingPatterns = [
    /(?:\n\n|\n)?(?:Hope this helps![\s\S]*$)/i,
    /(?:\n\n|\n)?(?:Let me know if you (?:have any questions|need more help)[\s\S]*$)/i,
    /(?:\n\n|\n)?(?:Good luck with (?:your |the )?(?:interview|coding|practice)![\s\S]*$)/i,
    /(?:\n\n|\n)?(?:Feel free to ask if you need further[\s\S]*$)/i,
  ];

  for (const pattern of closingPatterns) {
    text = text.replace(pattern, '').trim();
  }

  return text;
}
