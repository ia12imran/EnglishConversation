/**
 * Used for duplicate detection. Hyphens and spacing differences are treated as the
 * same word ("follow up" === "follow-up"), while display text is preserved separately.
 */
export function normalizeWord(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9\u0900-\u097F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeForComparison(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bi'm\b/g, 'i am'],
  [/\bcan't\b/g, 'cannot'],
  [/\bwon't\b/g, 'will not'],
  [/\bdon't\b/g, 'do not'],
  [/\bdoesn't\b/g, 'does not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'],
  [/\bwasn't\b/g, 'was not'],
  [/\bweren't\b/g, 'were not'],
  [/\bwe'll\b/g, 'we will'],
  [/\bi'll\b/g, 'i will'],
  [/\bwe're\b/g, 'we are'],
  [/\bthey're\b/g, 'they are'],
  [/\bwe've\b/g, 'we have'],
  [/\bi've\b/g, 'i have'],
  [/\bhasn't\b/g, 'has not'],
  [/\bhaven't\b/g, 'have not'],
];

export function expandContractions(value: string): string {
  let text = value.toLowerCase();
  for (const [pattern, replacement] of CONTRACTIONS) {
    text = text.replace(pattern, replacement);
  }
  return text;
}

export function tokens(value: string): string[] {
  return normalizeForComparison(expandContractions(value)).split(' ').filter(Boolean);
}

export function jaccardSimilarity(a: string, b: string): number {
  const first = new Set(tokens(a));
  const second = new Set(tokens(b));
  if (first.size === 0 && second.size === 0) return 1;
  if (first.size === 0 || second.size === 0) return 0;
  let intersection = 0;
  for (const item of first) {
    if (second.has(item)) intersection += 1;
  }
  const union = first.size + second.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * True when the target word, a simple inflection, or a phrase containing it appears.
 * This is deliberately conservative; it is a learning check, not a grammar parser.
 */
export function containsTargetWord(sentence: string, target: string): boolean {
  const normalizedSentence = ` ${normalizeWord(sentence)} `;
  const normalizedTarget = normalizeWord(target);
  if (!normalizedTarget) return false;
  if (normalizedSentence.includes(` ${normalizedTarget} `)) return true;

  const parts = normalizedTarget.split(' ');
  if (parts.length > 1) {
    return parts.every((part) => normalizedSentence.includes(` ${part} `) || normalizedSentence.includes(`${part}`));
  }

  const stem = normalizedTarget.replace(/(e|y)$/, '');
  if (stem.length >= 3) {
    return normalizedSentence
      .split(' ')
      .some((token) => token.startsWith(stem) && token.length <= stem.length + 4);
  }
  return false;
}

export function tokenOverlapRatio(user: string, expected: string): { ratio: number; missing: string[]; extra: string[] } {
  const expectedTokens = Array.from(new Set(tokens(expected)));
  const userTokens = new Set(tokens(user));
  const missing = expectedTokens.filter((token) => !userTokens.has(token));
  const userOnly = Array.from(userTokens).filter((token) => !expectedTokens.includes(token));
  const matched = expectedTokens.length - missing.length;
  return {
    ratio: expectedTokens.length === 0 ? 0 : matched / expectedTokens.length,
    missing,
    extra: userOnly,
  };
}
