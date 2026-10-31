import type { SentenceFeedback, SentenceIssue } from '../types';
import { containsTargetWord, normalizeWord } from './normalize';
import { clamp } from './utils';

interface CorrectionRule {
  pattern: RegExp;
  replacement: string;
  tag: string;
  title: string;
  detail: string;
  severity: 'low' | 'medium' | 'high';
}

const RULES: CorrectionRule[] = [
  {
    pattern: /\bdiscuss about\b/gi,
    replacement: 'discuss',
    tag: 'preposition',
    title: '“Discuss” does not need “about”',
    detail: 'Use “discuss the issue”, not “discuss about the issue”.',
    severity: 'medium',
  },
  {
    pattern: /\brevert back\b/gi,
    replacement: 'reply',
    tag: 'word_choice',
    title: '“Revert back” is ambiguous',
    detail: 'In international English, “revert” means to return to a previous state. Use “reply” or “get back to you”.',
    severity: 'medium',
  },
  {
    pattern: /\bdo the needful\b/gi,
    replacement: 'please take the necessary action',
    tag: 'tone',
    title: '“Do the needful” sounds dated',
    detail: 'It is common in Indian office English, but “please take the necessary action” is clearer internationally.',
    severity: 'low',
  },
  {
    pattern: /\bprepone\b/gi,
    replacement: 'move earlier',
    tag: 'word_choice',
    title: '“Prepone” is not standard international English',
    detail: 'Use “move the meeting earlier” or “reschedule to an earlier time”.',
    severity: 'medium',
  },
  {
    pattern: /\b(I|we|they|you)\s+am\s+agree\b/gi,
    replacement: '$1 agree',
    tag: 'grammar',
    title: 'Use “agree” as a verb',
    detail: 'Say “I agree”, not “I am agree”.',
    severity: 'high',
  },
  {
    pattern: /\b(he|she|it)\s+don't\b/gi,
    replacement: '$1 doesn’t',
    tag: 'grammar',
    title: 'Third-person singular needs “doesn’t”',
    detail: 'Use “he doesn’t”, “she doesn’t”, or “it doesn’t”.',
    severity: 'high',
  },
  {
    pattern: /\b(I|we|they|you)\s+has\b/gi,
    replacement: '$1 have',
    tag: 'grammar',
    title: 'Subject–verb agreement',
    detail: 'Use “have” with I, we, they, and you.',
    severity: 'high',
  },
  {
    pattern: /\b(doesn't|does not)\s+has\b/gi,
    replacement: '$1 have',
    tag: 'grammar',
    title: 'Use the base verb after “does not”',
    detail: 'Say “does not have”, not “does not has”.',
    severity: 'high',
  },
  {
    pattern: /\bcan\s+able\s+to\b/gi,
    replacement: 'can',
    tag: 'grammar',
    title: 'Use “can” or “be able to”',
    detail: '“Can able to” combines two forms. Use “can” or “am able to”.',
    severity: 'high',
  },
  {
    pattern: /\bcope\s+up\s+with\b/gi,
    replacement: 'cope with',
    tag: 'preposition',
    title: '“Cope” is followed by “with”',
    detail: 'Say “cope with the pressure”, not “cope up with”.',
    severity: 'medium',
  },
  {
    pattern: /\bsince\s+(\d+)\s+years?\b/gi,
    replacement: 'for $1 years',
    tag: 'preposition',
    title: 'Use “for” with a length of time',
    detail: 'Use “for three years”. Use “since 2022” for a starting point.',
    severity: 'high',
  },
  {
    pattern: /\b(am|is|are|was|were)\s+having\s+(\d+)\s+years?\s+(of\s+)?experience\b/gi,
    replacement: 'have $2 years of experience',
    tag: 'grammar',
    title: 'Use “have experience”',
    detail: 'Say “I have five years of experience”, not “I am having five years experience”.',
    severity: 'high',
  },
  {
    pattern: /\binformations\b/gi,
    replacement: 'information',
    tag: 'word_form',
    title: '“Information” is uncountable',
    detail: 'Do not add “s”. Say “some information” or “two pieces of information”.',
    severity: 'medium',
  },
  {
    pattern: /\badvices\b/gi,
    replacement: 'advice',
    tag: 'word_form',
    title: '“Advice” is uncountable',
    detail: 'Say “some advice” or “a piece of advice”.',
    severity: 'medium',
  },
  {
    pattern: /\bfeedbacks\b/gi,
    replacement: 'feedback',
    tag: 'word_form',
    title: '“Feedback” is uncountable',
    detail: 'Say “some feedback” or “a piece of feedback”.',
    severity: 'medium',
  },
  {
    pattern: /\bequipments\b/gi,
    replacement: 'equipment',
    tag: 'word_form',
    title: '“Equipment” is uncountable',
    detail: 'Do not add “s” to “equipment”.',
    severity: 'medium',
  },
  {
    pattern: /\bstaffs\b/gi,
    replacement: 'staff',
    tag: 'word_form',
    title: '“Staff” is usually uncountable',
    detail: 'Say “the staff” or “team members”, not “staffs”.',
    severity: 'medium',
  },
  {
    pattern: /\bmore\s+better\b/gi,
    replacement: 'better',
    tag: 'grammar',
    title: 'Do not double the comparative',
    detail: '“Better” is already comparative. Say “better”, not “more better”.',
    severity: 'high',
  },
  {
    pattern: /\bmost\s+best\b/gi,
    replacement: 'best',
    tag: 'grammar',
    title: 'Do not double the superlative',
    detail: 'Say “best”, not “most best”.',
    severity: 'high',
  },
  {
    pattern: /\bdidn't\s+found\b/gi,
    replacement: 'didn’t find',
    tag: 'grammar',
    title: 'Use the base verb after “didn’t”',
    detail: 'Say “didn’t find”, not “didn’t found”.',
    severity: 'high',
  },
  {
    pattern: /\bdid\s+not\s+went\b/gi,
    replacement: 'did not go',
    tag: 'grammar',
    title: 'Use the base verb after “did not”',
    detail: 'Say “did not go”, not “did not went”.',
    severity: 'high',
  },
  {
    pattern: /\b(I|we|they|you)\s+have\s+did\b/gi,
    replacement: '$1 have done',
    tag: 'grammar',
    title: 'Use the past participle after “have”',
    detail: 'Say “have done”, not “have did”.',
    severity: 'high',
  },
  {
    pattern: /\b(he|she|it)\s+have\b/gi,
    replacement: '$1 has',
    tag: 'grammar',
    title: 'Subject–verb agreement',
    detail: 'Use “has” with he, she, and it.',
    severity: 'high',
  },
  {
    pattern: /\bdifferent\s+than\b/gi,
    replacement: 'different from',
    tag: 'preposition',
    title: 'Use “different from” in careful writing',
    detail: '“Different from” is the safest choice in professional writing.',
    severity: 'low',
  },
  {
    pattern: /\binform\s+to\s+(the|my|our|your)\b/gi,
    replacement: 'inform $1',
    tag: 'preposition',
    title: '“Inform” does not take “to”',
    detail: 'Say “inform the manager”, not “inform to the manager”.',
    severity: 'medium',
  },
  {
    pattern: /\bprovide\s+me\s+the\b/gi,
    replacement: 'provide me with the',
    tag: 'preposition',
    title: 'Use “provide me with”',
    detail: 'Say “provide me with the report” in careful professional English.',
    severity: 'low',
  },
  {
    pattern: /\bI\s+am\s+(a\s+)?tester\b/gi,
    replacement: 'I am a tester',
    tag: 'article',
    title: 'A singular job needs an article',
    detail: 'Say “I am a tester” or “I work as a tester”.',
    severity: 'medium',
  },
  {
    pattern: /\bin\s+last\s+meeting\b/gi,
    replacement: 'in the last meeting',
    tag: 'article',
    title: 'Add “the” before a specific meeting',
    detail: 'Use “in the last meeting” when both people know which meeting you mean.',
    severity: 'low',
  },
  {
    pattern: /\bwhat\s+is\s+your\s+good\s+name\b/gi,
    replacement: 'what is your name',
    tag: 'word_choice',
    title: '“Good name” is not natural here',
    detail: 'Say “May I know your name?” or “What is your name?”',
    severity: 'medium',
  },
  {
    pattern: /\bmyself\s+([A-Z][a-z]+)\b/g,
    replacement: 'I am $1',
    tag: 'word_choice',
    title: 'Introduce yourself with “I am”',
    detail: 'Say “I am Priya”, not “Myself Priya”, in international English.',
    severity: 'medium',
  },
];

const INFORMAL_WORDS: Record<string, string> = {
  gonna: 'going to',
  wanna: 'want to',
  gotta: 'need to',
  kinda: 'kind of',
  plz: 'please',
  thx: 'thanks',
};

function applyCorrections(input: string): { corrected: string; issues: SentenceIssue[] } {
  let corrected = input.trim().replace(/\s+/g, ' ');
  const issues: SentenceIssue[] = [];

  for (const rule of RULES) {
    if (rule.pattern.test(corrected)) {
      corrected = corrected.replace(rule.pattern, rule.replacement);
      if (!issues.some((issue) => issue.tag === rule.tag && issue.title === rule.title)) {
        issues.push({
          tag: rule.tag,
          title: rule.title,
          detail: rule.detail,
          severity: rule.severity,
        });
      }
    }
    rule.pattern.lastIndex = 0;
  }

  for (const [informal, formal] of Object.entries(INFORMAL_WORDS)) {
    const pattern = new RegExp(`\\b${informal}\\b`, 'gi');
    if (pattern.test(corrected)) {
      corrected = corrected.replace(pattern, formal);
      if (!issues.some((issue) => issue.tag === 'tone')) {
        issues.push({
          tag: 'tone',
          title: 'Use full professional forms',
          detail: 'Replace chat-style short forms with full words in workplace communication.',
          severity: 'medium',
        });
      }
    }
  }

  corrected = corrected.replace(/\s+([,.!?;:])/g, '$1').replace(/\s{2,}/g, ' ').trim();
  return { corrected, issues };
}

export interface OfflineFeedbackOptions {
  targetWord: string;
  collocations?: string[];
  register?: 'casual' | 'professional';
}

/**
 * Rule-based feedback that runs fully offline.
 * It checks a small set of high-frequency issues. It is NOT a full grammar engine,
 * and the UI must label it as automated, limited feedback.
 */
export function analyzeSentence(input: string, options: OfflineFeedbackOptions): SentenceFeedback {
  const original = input.trim();
  const { corrected: cleaned, issues } = applyCorrections(original);
  const positives: string[] = [];

  if (!original) {
    return {
      original,
      corrected: '',
      score: 0,
      issues: [
        {
          tag: 'clarity',
          title: 'Write a sentence first',
          detail: 'A useful practice sentence needs at least five words and the target vocabulary word.',
          severity: 'high',
        },
      ],
      positives: [],
      source: 'offline',
      disclaimer: 'This is a limited offline check, not a full grammar evaluation.',
    };
  }

  let corrected = cleaned;
  if (corrected.length > 0) {
    corrected = corrected.charAt(0).toUpperCase() + corrected.slice(1);
  }
  if (corrected && !/[.!?]$/.test(corrected)) {
    corrected = `${corrected}.`;
    if (!issues.some((issue) => issue.tag === 'punctuation')) {
      issues.push({
        tag: 'punctuation',
        title: 'Finish with punctuation',
        detail: 'End a sentence with a full stop, question mark, or exclamation mark.',
        severity: 'low',
      });
    }
  }

  const wordCount = original.split(/\s+/).filter(Boolean).length;
  if (wordCount < 5) {
    issues.push({
      tag: 'clarity',
      title: 'Add more detail',
      detail: 'Write at least five words so the sentence explains a real workplace situation.',
      severity: 'medium',
    });
  } else {
    positives.push('The sentence has enough detail to practise a real situation.');
  }

  if (!containsTargetWord(original, options.targetWord)) {
    issues.push({
      tag: 'target_word',
      title: `Use the word “${options.targetWord}”`,
      detail: 'The target word or a simple form of it was not found in your sentence.',
      severity: 'high',
    });
  } else {
    positives.push(`You used “${options.targetWord}” in your sentence.`);
  }

  if (options.collocations && options.collocations.length > 0) {
    const used = options.collocations.find((phrase) =>
      normalizeWord(original).includes(normalizeWord(phrase)),
    );
    if (used) {
      positives.push(`Natural combination used: “${used}”.`);
    }
  }

  const words = original.split(/\s+/).filter(Boolean);
  for (let i = 1; i < words.length; i += 1) {
    if (
      words[i].toLowerCase() === words[i - 1].toLowerCase() &&
      !['that', 'had'].includes(words[i].toLowerCase())
    ) {
      issues.push({
        tag: 'clarity',
        title: 'Remove the repeated word',
        detail: `“${words[i]}” appears twice in a row.`,
        severity: 'low',
      });
      break;
    }
  }

  if (/\basap\b/i.test(original)) {
    issues.push({
      tag: 'tone',
      title: '“ASAP” can sound demanding',
      detail: 'Use “as soon as possible” or give a specific time when you need something urgently.',
      severity: 'low',
    });
  }

  if (/\b(stuff|things)\b/i.test(original)) {
    issues.push({
      tag: 'tone',
      title: 'Be specific instead of “stuff” or “things”',
      detail: 'Name the report, defect, test case, or document. Specific language sounds more professional.',
      severity: 'low',
    });
  }

  const seen = new Set<string>();
  const uniqueIssues = issues.filter((issue) => {
    const key = `${issue.tag}:${issue.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  let score = 100;
  for (const issue of uniqueIssues) {
    if (issue.severity === 'high') score -= 16;
    else if (issue.severity === 'medium') score -= 8;
    else score -= 3;
  }
  score = clamp(score, 0, 100);

  if (uniqueIssues.length === 0) {
    positives.push('No issues found by the offline checks.');
  }

  return {
    original,
    corrected,
    score,
    issues: uniqueIssues,
    positives,
    source: 'offline',
    disclaimer:
      'Limited automated offline check: it covers common patterns and tone hints, but it cannot fully assess grammar or meaning. Use AI feedback when configured for a deeper review.',
  };
}
