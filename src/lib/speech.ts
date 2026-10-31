import { jaccardSimilarity, tokenOverlapRatio } from './normalize';

export interface SpeechComparison {
  score: number;
  verdict: 'close' | 'almost' | 'needs_practice';
  missingWords: string[];
  extraWords: string[];
  note: string;
}

/**
 * Compares the recognizer's transcript with the target sentence.
 * This is a word-match check only. It cannot assess pronunciation, accent, or fluency.
 */
export function compareSpeechTranscript(recognized: string, expected: string): SpeechComparison {
  if (!recognized.trim()) {
    return {
      score: 0,
      verdict: 'needs_practice',
      missingWords: tokenOverlapRatio('', expected).missing,
      extraWords: [],
      note: 'No speech was recognized.',
    };
  }
  const score = Math.round(jaccardSimilarity(recognized, expected) * 100);
  const overlap = tokenOverlapRatio(recognized, expected);
  return {
    score,
    verdict: score >= 80 ? 'close' : score >= 55 ? 'almost' : 'needs_practice',
    missingWords: overlap.missing.slice(0, 12),
    extraWords: overlap.extra.slice(0, 12),
    note: 'This compares recognized words with the target sentence. It does not measure pronunciation quality.',
  };
}
