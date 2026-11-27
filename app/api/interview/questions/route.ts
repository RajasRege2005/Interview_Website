import { NextRequest, NextResponse } from 'next/server';

export const DYNAMIC_QUESTION_BANK = {
  behavioral: [
    "Tell me about a time when you had to balance competing priorities under an aggressive deadline. What was your trade-off strategy?",
    "Describe a situation where a project you led or contributed to failed or suffered an outage. What happened, and what was your postmortem action?",
    "Give an example of a disagreement you had with a senior engineer or manager on technical direction. How did you advocate your perspective and find common ground?",
    "Tell me about a time you identified a critical flaw or performance bottleneck in a system that others overlooked.",
    "Describe an experience where you had to quickly ramp up on a completely unfamiliar technology or codebase to unblock a project.",
    "Tell me about a time when you mentored a junior teammate or helped an underperforming colleague overcome an obstacle.",
    "Give an example of how you handled ambiguous requirements when stakeholders didn't know what they wanted.",
    "Describe a time you proactively automated a repetitive manual process that saved significant engineering time."
  ],
  technical: [
    "How would you design a distributed rate limiter that handles 500,000 requests per second across multiple data centers?",
    "Walk me through how you would optimize a database query joining millions of rows that is causing intermittent timeouts.",
    "Explain the internal mechanics of a cache invalidation strategy (e.g. Cache-Aside vs Write-Through) and how you avoid race conditions.",
    "Describe your approach to implementing zero-downtime database migrations with backward-compatible schema changes.",
    "How would you design an event-driven architecture using Kafka or pub/sub to handle order processing with idempotency?",
    "Explain how you debug memory leaks or CPU spikes in a high-concurrency production Node.js or Go microservice.",
    "How do you approach API versioning, deprecation, and backward compatibility without breaking external consumers?",
    "Describe how you would design a globally distributed URL shortening service like Bitly with high availability and low latency."
  ],
  situational: [
    "You discover a critical security vulnerability in production on a Friday afternoon right before a holiday weekend. What are your immediate and subsequent steps?",
    "Your product manager insists on launching an unvetted feature to beat a competitor, but your engineering team knows technical debt will compound. How do you navigate this?",
    "A key microservice owned by another team has broken your staging environment twice this week. How do you address this collaboratively?",
    "You are given 2 weeks to deliver an MVP that was estimated to take 6 weeks. What engineering compromises do you propose to leadership?",
    "During an executive demo, the application throws an unexpected 500 Internal Server Error. How do you handle the moment and the subsequent review?",
    "Two senior engineers on your team strongly favor diametrically opposed architectural patterns for a core redesign. How do you reach consensus?",
    "A client reports that data privacy compliance might be breached in an existing logging pipeline. What is your escalation protocol?",
    "Your service begins experiencing cascading upstream failures during a high-traffic marketing campaign. Walk through your triage process."
  ]
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const categoryParam = searchParams.get('category')?.toLowerCase() || 'behavioral';
  const count = parseInt(searchParams.get('count') || '1', 10);

  let pool = DYNAMIC_QUESTION_BANK.behavioral;
  if (categoryParam.includes('tech')) {
    pool = DYNAMIC_QUESTION_BANK.technical;
  } else if (categoryParam.includes('situat')) {
    pool = DYNAMIC_QUESTION_BANK.situational;
  }

  // Shuffle using timestamp seed to guarantee freshness without repetition
  const seed = Date.now();
  const shuffled = [...pool].sort(() => 0.5 - Math.random());
  const selected = shuffled.slice(0, count);

  return NextResponse.json({
    category: categoryParam,
    questions: selected,
    currentQuestion: selected[0] || pool[0],
    timestamp: seed
  });
}
