import http from 'node:http';
import { timingSafeEqual, randomUUID } from 'node:crypto';

try {
  process.loadEnvFile(new URL('.env', import.meta.url));
} catch {
  // .env is optional when variables are provided by the host.
}

const PORT = Number(process.env.PORT || 8787);
const AI_API_KEY = process.env.AI_API_KEY || '';
const AI_MODEL = process.env.AI_MODEL || 'gpt-4o-mini';
const AI_BASE_URL = (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
const APP_TOKEN = process.env.APP_TOKEN || '';
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const MAX_BODY_BYTES = 200 * 1024;
const RATE_LIMIT = 30;
const RATE_WINDOW_MS = 10 * 60 * 1000;

const rateStore = new Map();

function send(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

function safeEqual(a, b) {
  const first = Buffer.from(a);
  const second = Buffer.from(b);
  if (first.length !== second.length) return false;
  return timingSafeEqual(first, second);
}

function authorize(req) {
  if (!APP_TOKEN) return true;
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return false;
  return safeEqual(header.slice(7), APP_TOKEN);
}

function clientIp(req) {
  return (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
}

function rateLimited(req) {
  const key = clientIp(req);
  const now = Date.now();
  const entry = rateStore.get(key);
  if (!entry || now > entry.resetAt) {
    rateStore.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Request body is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error('Request body must be valid JSON.'));
      }
    });
    req.on('error', reject);
  });
}

function cleanString(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function extractJson(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error('The model did not return valid JSON.');
  }
}

async function callModel(system, user, maxTokens = 900) {
  if (!AI_API_KEY) {
    const error = new Error('The backend is missing AI_API_KEY.');
    error.status = 503;
    throw error;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  let response;
  try {
    response = await fetch(`${AI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${AI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: AI_MODEL,
        temperature: 0.4,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
      signal: controller.signal,
    });
  } catch (error) {
    const wrapped = new Error(
      error?.name === 'AbortError' ? 'The AI provider timed out.' : 'Could not reach the AI provider.',
    );
    wrapped.status = 502;
    throw wrapped;
  } finally {
    clearTimeout(timer);
  }

  const raw = await response.text();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    const error = new Error('The AI provider returned an unreadable response.');
    error.status = 502;
    throw error;
  }
  if (!response.ok) {
    const message =
      data?.error?.message || `The AI provider returned status ${response.status}.`;
    const error = new Error(message);
    error.status = 502;
    throw error;
  }
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    const error = new Error('The AI provider returned an empty answer.');
    error.status = 502;
    throw error;
  }
  return extractJson(content);
}

const EXAMPLE_SYSTEM = `You are an English communication coach for an Indian software tester / QA engineer.
Create practical workplace English content for one vocabulary word.
Return ONLY a valid JSON object, with no markdown and no extra text, using this exact shape:
{
  "definition": "simple English definition",
  "partOfSpeech": "noun|verb|adjective|adverb|preposition|phrase|other",
  "formalityNote": "when the word sounds natural, too formal, or too casual",
  "collocations": ["3-5 natural combinations"],
  "commonMistakes": ["2-4 clear mistakes and corrections"],
  "examples": [
    {"context": "daily", "english": "...", "hindi": "natural Hindi translation"},
    {"context": "qa", "english": "...", "hindi": "natural Hindi translation"},
    {"context": "meeting", "english": "...", "hindi": "natural Hindi translation"}
  ]
}
Requirements:
- Use simple, natural English that a QA engineer can reuse at work.
- Include one daily office example, one software testing/QA example, and one meeting or email example.
- Keep sentences short and realistic. Use Jira, defects, test cases, builds, sprints, or deadlines where natural.
- Hindi translations must be accurate and natural, not word-for-word.
- Do not invent a different meaning from the supplied Hindi meaning.
- Explain register honestly. Do not call a word "formal" if it is normal everyday English.
- No fake statistics, no pronunciation claims.`;

const CORRECTION_SYSTEM = `You are a careful English writing coach for an Indian software tester.
Return ONLY a valid JSON object:
{
  "corrected": "a natural corrected version of the whole sentence",
  "score": 0-100,
  "issues": [
    {"tag": "grammar|preposition|article|word_form|word_choice|tone|clarity|spelling|target_word", "title": "short label", "detail": "simple explanation", "severity": "low|medium|high"}
  ],
  "positives": ["what the learner did well"],
  "explanation": "2-4 short sentences explaining the main changes"
}
Rules:
- Preserve the learner's intended meaning. Do not add facts.
- If the target word is missing or used unnaturally, say so clearly.
- Use natural international workplace English. Mention Indian-English phrases only when relevant, without mocking them.
- Do not claim to assess pronunciation.
- Give a score based on grammar, word use, clarity, professional tone, and natural phrasing.
- Return an empty issues array only if there are genuinely no issues.`;

const CONVERSATION_SYSTEM = `You are a friendly English role-play partner for an Indian software tester / QA engineer.
Return ONLY a valid JSON object: {"reply": "your response"}.
Rules:
- Stay in the workplace scenario described by the user.
- Keep replies to 2-4 short sentences.
- Ask one natural follow-up question when appropriate.
- Gently model better English, but do not turn every reply into a grammar lecture.
- Do not invent company policies, numbers, or private information.
- If the user asks something unrelated, politely bring the conversation back to the scenario.`;

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    send(res, 204, {});
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    if (!authorize(req)) {
      send(res, 401, { ok: false, error: 'Unauthorized.' });
      return;
    }
    if (!AI_API_KEY) {
      send(res, 503, { ok: false, error: 'AI_API_KEY is not configured on the backend.' });
      return;
    }
    send(res, 200, { ok: true, model: AI_MODEL });
    return;
  }

  if (req.method !== 'POST') {
    send(res, 405, { error: 'Method not allowed.' });
    return;
  }

  if (!authorize(req)) {
    send(res, 401, { error: 'Unauthorized. Check the access token in the app settings.' });
    return;
  }
  if (rateLimited(req)) {
    send(res, 429, { error: 'Too many AI requests. Please wait a few minutes and try again.' });
    return;
  }

  let body;
  try {
    body = await readJson(req);
  } catch (error) {
    send(res, 400, { error: error.message });
    return;
  }

  try {
    if (req.url === '/api/generate-examples') {
      const word = cleanString(body.word, 80);
      const hindi = cleanString(body.hindi, 120);
      const category = cleanString(body.category, 40) || 'general';
      if (word.length < 2) {
        send(res, 400, { error: 'A word is required.' });
        return;
      }
      const result = await callModel(
        EXAMPLE_SYSTEM,
        `Word: ${word}\nHindi meaning: ${hindi || 'not provided'}\nCategory: ${category}\nCreate the JSON now.`,
        1100,
      );
      send(res, 200, result);
      return;
    }

    if (req.url === '/api/correct-sentence') {
      const sentence = cleanString(body.sentence, 600);
      const word = cleanString(body.word, 80);
      const hindi = cleanString(body.hindi, 120);
      const context = cleanString(body.context, 120);
      if (sentence.length < 2) {
        send(res, 400, { error: 'A sentence is required.' });
        return;
      }
      const result = await callModel(
        CORRECTION_SYSTEM,
        `Target word: ${word || 'not specified'}\nHindi meaning: ${hindi || 'not provided'}\nWorkplace context: ${context || 'general office'}\nLearner sentence:\n"${sentence}"\nReturn the JSON now.`,
        900,
      );
      send(res, 200, result);
      return;
    }

    if (req.url === '/api/conversation') {
      const scenario = cleanString(body.scenario, 300);
      const message = cleanString(body.message, 600);
      if (!message) {
        send(res, 400, { error: 'A message is required.' });
        return;
      }
      const history = Array.isArray(body.history)
        ? body.history
            .filter((item) => item && (item.role === 'user' || item.role === 'assistant'))
            .slice(-10)
            .map((item) => ({ role: item.role, content: cleanString(item.content, 600) }))
        : [];
      const transcript = history.map((item) => `${item.role === 'user' ? 'Learner' : 'Colleague'}: ${item.content}`).join('\n');
      const result = await callModel(
        CONVERSATION_SYSTEM,
        `Scenario: ${scenario || 'A QA status meeting with a developer'}\n\nConversation so far:\n${transcript || '(none)'}\n\nLearner's new message: ${message}\nReturn the JSON now.`,
        500,
      );
      send(res, 200, result);
      return;
    }

    send(res, 404, { error: 'Not found.' });
  } catch (error) {
    const status = error.status || 500;
    console.error(`[${new Date().toISOString()}] ${req.url} failed: ${error.message}`);
    send(res, status, {
      error:
        status >= 500
          ? 'The AI service is unavailable right now. Offline lessons and quizzes still work.'
          : error.message,
      requestId: randomUUID(),
    });
  }
});

server.listen(PORT, () => {
  console.log(`Office English Builder AI backend listening on port ${PORT}`);
  if (!AI_API_KEY) console.warn('AI_API_KEY is missing. /health will report not configured.');
  if (!APP_TOKEN) console.warn('APP_TOKEN is empty. Anyone with the URL can use this backend.');
});
