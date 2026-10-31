import type {
  AiExampleDraft,
  AppSettings,
  ExampleContext,
  SentenceFeedback,
  SentenceIssue,
} from '../types';
import { getSettings } from '../db/settingsRepo';
import { getAiCache, setAiCache } from '../db/contentRepo';
import { getAiToken } from './secrets';
import { clamp } from '../lib/utils';

export class AiUnavailableError extends Error {
  code: 'not_configured' | 'network' | 'server' | 'invalid_response';
  constructor(code: AiUnavailableError['code'], message: string) {
    super(message);
    this.name = 'AiUnavailableError';
    this.code = code;
  }
}

export interface AiStatus {
  configured: boolean;
  baseUrl: string;
}

export async function getAiStatus(settings?: AppSettings): Promise<AiStatus> {
  const current = settings ?? (await getSettings());
  return {
    configured: current.aiEnabled && Boolean(current.aiBackendUrl.trim()),
    baseUrl: current.aiBackendUrl.trim(),
  };
}

function normalizeBaseUrl(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) {
    throw new AiUnavailableError('not_configured', 'Add your AI backend URL in Settings first.');
  }
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new AiUnavailableError('not_configured', 'The AI backend URL is not a valid URL.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new AiUnavailableError('not_configured', 'The AI backend URL must start with https:// or http://.');
  }
  return trimmed;
}

function hashKey(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

async function request<T>(
  path: string,
  body: Record<string, unknown>,
  cacheKey: string,
  timeoutMs = 35_000,
): Promise<T> {
  const settings = await getSettings();
  if (!settings.aiEnabled) {
    throw new AiUnavailableError('not_configured', 'AI is turned off. Enable it in Settings to use this feature.');
  }
  const baseUrl = normalizeBaseUrl(settings.aiBackendUrl);

  const cached = await getAiCache(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached) as T;
    } catch {
      // Ignore a malformed cache entry and make a fresh request.
    }
  }

  const token = await getAiToken();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timeout);
    const message =
      error instanceof Error && error.name === 'AbortError'
        ? 'The AI request timed out. Check your connection and try again.'
        : 'Could not reach the AI backend. Offline features still work.';
    throw new AiUnavailableError('network', message);
  }
  clearTimeout(timeout);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new AiUnavailableError('server', 'The AI backend returned an unreadable response.');
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload && typeof payload.error === 'string'
        ? payload.error
        : `The AI backend returned an error (${response.status}).`;
    throw new AiUnavailableError('server', message);
  }

  await setAiCache(cacheKey, JSON.stringify(payload));
  return payload as T;
}

export async function testAiConnection(): Promise<string> {
  const settings = await getSettings();
  const baseUrl = normalizeBaseUrl(settings.aiBackendUrl);
  const token = await getAiToken();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`${baseUrl}/health`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new AiUnavailableError('server', `Health check failed with status ${response.status}.`);
    }
    const data = (await response.json()) as { ok?: boolean; model?: string };
    if (!data.ok) throw new AiUnavailableError('server', 'The backend is running but not healthy.');
    return data.model ? `Connected. Model: ${data.model}` : 'Connected to the AI backend.';
  } catch (error) {
    if (error instanceof AiUnavailableError) throw error;
    throw new AiUnavailableError(
      'network',
      error instanceof Error && error.name === 'AbortError'
        ? 'The health check timed out.'
        : 'Could not reach the AI backend.',
    );
  } finally {
    clearTimeout(timeout);
  }
}

const VALID_CONTEXTS: ExampleContext[] = ['daily', 'qa', 'meeting', 'email'];

function asStringArray(value: unknown, limit = 10): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).slice(0, limit);
}

export function validateAiExampleDraft(payload: unknown): AiExampleDraft {
  if (!payload || typeof payload !== 'object') {
    throw new AiUnavailableError('invalid_response', 'The AI response was not a JSON object.');
  }
  const data = payload as Record<string, unknown>;
  const examples = Array.isArray(data.examples)
    ? data.examples
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const example = item as Record<string, unknown>;
          const context = VALID_CONTEXTS.includes(example.context as ExampleContext)
            ? (example.context as ExampleContext)
            : 'daily';
          if (typeof example.english !== 'string' || !example.english.trim()) return null;
          return {
            context,
            english: example.english.trim(),
            hindi: typeof example.hindi === 'string' ? example.hindi.trim() : '',
          };
        })
        .filter((item): item is { context: ExampleContext; english: string; hindi: string } => Boolean(item))
        .slice(0, 6)
    : [];

  if (examples.length === 0) {
    throw new AiUnavailableError('invalid_response', 'The AI response did not include usable examples.');
  }

  return {
    definition: typeof data.definition === 'string' ? data.definition.trim() : '',
    partOfSpeech: typeof data.partOfSpeech === 'string' ? data.partOfSpeech.trim() : '',
    formalityNote: typeof data.formalityNote === 'string' ? data.formalityNote.trim() : '',
    collocations: asStringArray(data.collocations),
    commonMistakes: asStringArray(data.commonMistakes),
    examples,
  };
}

export interface GenerateExamplesInput {
  wordId: number;
  word: string;
  hindi: string;
  category: string;
}

export async function generateExamples(input: GenerateExamplesInput): Promise<AiExampleDraft> {
  const key = `ai-examples-${hashKey(`${input.wordId}:${input.word}:${input.hindi}:${input.category}`)}`;
  const payload = await request<unknown>(
    '/api/generate-examples',
    {
      word: input.word,
      hindi: input.hindi,
      category: input.category,
    },
    key,
  );
  return validateAiExampleDraft(payload);
}

export interface AiCorrectionResult extends SentenceFeedback {
  explanation: string;
}

export function validateAiCorrection(payload: unknown, original: string): AiCorrectionResult {
  if (!payload || typeof payload !== 'object') {
    throw new AiUnavailableError('invalid_response', 'The AI correction was not a JSON object.');
  }
  const data = payload as Record<string, unknown>;
  const corrected = typeof data.corrected === 'string' ? data.corrected.trim() : '';
  if (!corrected) {
    throw new AiUnavailableError('invalid_response', 'The AI response did not include a corrected sentence.');
  }
  const rawIssues = Array.isArray(data.issues) ? data.issues : [];
  const issues: SentenceIssue[] = rawIssues
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const issue = item as Record<string, unknown>;
      const severity =
        issue.severity === 'high' || issue.severity === 'medium' || issue.severity === 'low'
          ? issue.severity
          : 'medium';
      return {
        tag: typeof issue.tag === 'string' ? issue.tag : 'clarity',
        title: typeof issue.title === 'string' ? issue.title : 'Improvement',
        detail: typeof issue.detail === 'string' ? issue.detail : '',
        severity,
      };
    })
    .filter((issue): issue is SentenceIssue => Boolean(issue))
    .slice(0, 10);

  return {
    original,
    corrected,
    score: clamp(typeof data.score === 'number' ? data.score : 60, 0, 100),
    issues,
    positives: asStringArray(data.positives, 6),
    source: 'ai',
    disclaimer:
      'AI-generated feedback. It can be wrong; review the explanation and your original sentence before saving or learning from it.',
    explanation: typeof data.explanation === 'string' ? data.explanation : '',
  };
}

export async function correctSentenceWithAi(input: {
  sentence: string;
  word: string;
  hindi: string;
  context: string;
}): Promise<AiCorrectionResult> {
  const key = `ai-correction-${hashKey(`${input.word}:${input.sentence}:${input.context}`)}`;
  const payload = await request<unknown>(
    '/api/correct-sentence',
    {
      sentence: input.sentence,
      word: input.word,
      hindi: input.hindi,
      context: input.context,
    },
    key,
  );
  return validateAiCorrection(payload, input.sentence);
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export async function sendRoleplayMessage(input: {
  scenario: string;
  history: ChatMessage[];
  message: string;
}): Promise<string> {
  const key = `ai-chat-${hashKey(`${input.scenario}:${input.history.length}:${input.message}`)}`;
  const payload = await request<unknown>(
    '/api/conversation',
    {
      scenario: input.scenario,
      history: input.history,
      message: input.message,
    },
    key,
  );
  if (!payload || typeof payload !== 'object' || typeof (payload as { reply?: unknown }).reply !== 'string') {
    throw new AiUnavailableError('invalid_response', 'The AI response did not include a reply.');
  }
  return (payload as { reply: string }).reply.trim();
}
