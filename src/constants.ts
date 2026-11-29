import type { AppSettings } from './types';

export const DAILY_TARGET_OPTIONS = [5, 10, 15, 20] as const;

export const TTS_RATE_OPTIONS = [
  { label: 'Slow', value: 0.7 },
  { label: 'Normal', value: 0.88 },
  { label: 'Fast', value: 1.05 },
] as const;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  showHindi: true,
  dailyTarget: 10,
  ttsRate: 0.88,
  aiEnabled: false,
  aiBackendUrl: '',
};

export const STARTER_CATEGORIES = [
  'qa',
  'meetings',
  'emails',
  'communication',
  'deadlines',
  'teamwork',
  'general',
  'hr',
  'finance',
  'indian-english',
] as const;

export const CATEGORY_LABELS: Record<string, string> = {
  qa: 'QA & Testing',
  meetings: 'Meetings',
  emails: 'Emails',
  communication: 'Communication',
  deadlines: 'Deadlines',
  teamwork: 'Teamwork',
  general: 'General Office',
  hr: 'HR & Workplace',
  finance: 'Finance & Admin',
  'indian-english': 'Indian English Fixes',
};

export const CONTEXT_LABELS: Record<string, string> = {
  daily: 'Daily office',
  qa: 'QA / testing',
  meeting: 'Meeting',
  email: 'Email',
};

export const PART_OF_SPEECH_OPTIONS = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'preposition',
  'phrase',
  'other',
];

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
