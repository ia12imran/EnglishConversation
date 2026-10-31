import { jaccardSimilarity, tokenOverlapRatio } from './normalize';

export interface TranslationComparison {
  score: number;
  verdict: 'strong' | 'partial' | 'needs_work';
  missingWords: string[];
  extraWords: string[];
  note: string;
}

/**
 * A transparent, deterministic comparison. It compares word overlap, not meaning.
 * The UI must show the model answer before using this score for progress.
 */
export function compareTranslation(user: string, expected: string): TranslationComparison {
  if (!user.trim()) {
    return {
      score: 0,
      verdict: 'needs_work',
      missingWords: tokenOverlapRatio('', expected).missing,
      extraWords: [],
      note: 'No answer was entered.',
    };
  }

  const ratio = jaccardSimilarity(user, expected);
  const overlap = tokenOverlapRatio(user, expected);
  const score = Math.round(ratio * 100);

  return {
    score,
    verdict: score >= 65 ? 'strong' : score >= 40 ? 'partial' : 'needs_work',
    missingWords: overlap.missing.slice(0, 10),
    extraWords: overlap.extra.slice(0, 10),
    note:
      'This score compares word overlap. It cannot understand every valid paraphrase, so read the model answer and judge your meaning too.',
  };
}

export function isTranslationAccepted(comparison: TranslationComparison): boolean {
  return comparison.verdict === 'strong';
}
