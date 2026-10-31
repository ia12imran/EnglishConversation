import type { GrammarLesson } from '../types';

export const GRAMMAR_LESSONS: GrammarLesson[] = [
  {
    id: 'be-verbs',
    title: 'Is, am, are, was, were',
    subtitle: 'The small verbs that carry a lot of meaning.',
    minutes: 6,
    rules: [
      {
        heading: 'Use am with I, is with he/she/it, are with we/they/you',
        explanation: 'These are present forms of “be”. Use them to describe a state, a role, or a fact.',
        example: 'I am a QA engineer. The build is ready. We are in the meeting.',
        hindi: 'I के साथ am, he/she/it के साथ is, और we/they/you के साथ are आता है।',
      },
      {
        heading: 'Use was/were for the past',
        explanation: 'Use was with I/he/she/it and were with we/they/you.',
        example: 'The test was successful yesterday. The developers were busy.',
        hindi: 'अतीत के लिए was/were का उपयोग करें।',
      },
      {
        heading: 'Do not use “be” with an action verb',
        explanation: 'Use a simple verb for actions: “I test the build”, not “I am test the build”.',
        example: 'I test the login page every morning. She reviews the report.',
        hindi: 'क्रिया के साथ be का गलत प्रयोग न करें।',
      },
    ],
    commonMistakes: [
      { wrong: 'I am agree with you.', right: 'I agree with you.', why: '“Agree” is a verb, so it does not need “am”.' },
      { wrong: 'The tests was completed.', right: 'The tests were completed.', why: '“Tests” is plural, so use “were”.' },
      { wrong: 'I am having a meeting now.', right: 'I have a meeting now.', why: 'Use “have” for a meeting; “having” sounds like eating or experiencing.' },
    ],
    quiz: [
      {
        prompt: 'The test results ___ ready for review.',
        options: ['is', 'are', 'was'],
        correctIndex: 1,
        explanation: '“Results” is plural, so use “are”.',
      },
      {
        prompt: 'Yesterday, the build ___ stable.',
        options: ['is', 'are', 'was'],
        correctIndex: 2,
        explanation: '“Yesterday” is past, and “build” is singular, so use “was”.',
      },
      {
        prompt: 'Choose the correct sentence.',
        options: ['I am test the login page.', 'I test the login page.', 'I am testing the login page every day.'],
        correctIndex: 1,
        explanation: 'For a regular action, use the simple present: “I test the login page.”',
      },
    ],
  },
  {
    id: 'do-does-did',
    title: 'Do, does, and did',
    subtitle: 'Questions, negatives, and emphasis.',
    minutes: 6,
    rules: [
      {
        heading: 'Use do/does in present questions and negatives',
        explanation: 'Use do with I/we/they/you and does with he/she/it. The main verb stays in its base form.',
        example: 'Do you have the test data? Does the app support Android 13?',
        hindi: 'प्रश्न या नकारात्मक वाक्य में do/does का उपयोग करें; मुख्य क्रिया base form में रहती है।',
      },
      {
        heading: 'Use did for the past',
        explanation: 'After did, use the base verb, not the past form.',
        example: 'Did you test the fix? I did not receive the build.',
        hindi: 'did के बाद क्रिया की पहली अवस्था (base form) आती है।',
      },
      {
        heading: 'Use do support for short answers',
        explanation: '“Yes, I do” and “No, I didn’t” are natural short answers.',
        example: 'Do you need help? Yes, I do. Did the test pass? No, it didn’t.',
        hindi: 'छोटे उत्तर में do/does/did दोहराएँ।',
      },
    ],
    commonMistakes: [
      { wrong: 'Did you tested the fix?', right: 'Did you test the fix?', why: 'After “did”, use the base verb.' },
      { wrong: 'He don’t have access.', right: 'He doesn’t have access.', why: 'Use “doesn’t” with he/she/it.' },
      { wrong: 'Does he has the report?', right: 'Does he have the report?', why: 'After “does”, use “have”, not “has”.' },
    ],
    quiz: [
      {
        prompt: '___ the developer fix the defect yesterday?',
        options: ['Do', 'Does', 'Did'],
        correctIndex: 2,
        explanation: '“Yesterday” needs “Did”, followed by the base verb “fix”.',
      },
      {
        prompt: 'She ___ have the test account.',
        options: ['don’t', 'doesn’t', 'didn’t'],
        correctIndex: 1,
        explanation: 'Use “doesn’t” with “she” for a present negative.',
      },
      {
        prompt: 'Choose the correct question.',
        options: ['Does the report includes the logs?', 'Does the report include the logs?', 'Do the report includes the logs?'],
        correctIndex: 1,
        explanation: 'After “Does”, the main verb stays in the base form: “include”.',
      },
    ],
  },
  {
    id: 'have-has-had',
    title: 'Have, has, and had',
    subtitle: 'Possession, experience, and completed actions.',
    minutes: 7,
    rules: [
      {
        heading: 'Have/has for possession and current states',
        explanation: 'Use have with I/we/they/you and has with he/she/it.',
        example: 'I have access to Jira. She has the latest build.',
        hindi: 'वर्तमान अधिकार या स्थिति के लिए have/has।',
      },
      {
        heading: 'Have/has + past participle for present perfect',
        explanation: 'Use this for an action that happened at an unknown time or is still relevant now.',
        example: 'I have completed the regression tests. The bug has been fixed.',
        hindi: 'अभी से जुड़े भूतकाल के लिए have/has + past participle।',
      },
      {
        heading: 'Had for the earlier past',
        explanation: 'Use had for something that happened before another past action.',
        example: 'The build had failed before we found the cause.',
        hindi: 'दो अतीत की घटनाओं में पहले वाली के लिए had।',
      },
    ],
    commonMistakes: [
      { wrong: 'I have did the testing.', right: 'I have done the testing.', why: 'Use the past participle “done” after “have”.' },
      { wrong: 'She have the report.', right: 'She has the report.', why: 'Use “has” with she/he/it.' },
      { wrong: 'I am having five years of experience.', right: 'I have five years of experience.', why: 'Use “have” for experience, not “am having”.' },
    ],
    quiz: [
      {
        prompt: 'I ___ already completed the smoke test.',
        options: ['have', 'has', 'had'],
        correctIndex: 0,
        explanation: 'Use “have” with “I” for the present perfect.',
      },
      {
        prompt: 'She ___ access to the production logs.',
        options: ['have', 'has', 'having'],
        correctIndex: 1,
        explanation: 'Use “has” with she/he/it.',
      },
      {
        prompt: 'The team ___ finished the work before the release started.',
        options: ['have', 'has', 'had'],
        correctIndex: 2,
        explanation: 'The finishing happened before another past action, so use “had”.',
      },
    ],
  },
  {
    id: 'get-and-be',
    title: 'Get and be',
    subtitle: 'Natural actions and passive voice.',
    minutes: 5,
    rules: [
      {
        heading: '“Get” often means receive, obtain, or become',
        explanation: 'It is common in everyday office English.',
        example: 'I got the build at 10 a.m. The app got slower after the update.',
        hindi: 'get का अर्थ मिलना, प्राप्त करना या हो जाना हो सकता है।',
      },
      {
        heading: 'Be + past participle makes the passive voice',
        explanation: 'Use it when the action matters more than the person who did it.',
        example: 'The defect was fixed yesterday. The report is being reviewed.',
        hindi: 'काम करने वाले से अधिक काम महत्वपूर्ण हो तो be + past participle।',
      },
      {
        heading: 'Choose get for conversation, be for formal writing',
        explanation: 'Both can be correct; “get” is more informal.',
        example: 'Informal: I got the approval. Formal: The approval was received.',
        hindi: 'औपचारिक लेखन में be का प्रयोग अधिक उपयुक्त होता है।',
      },
    ],
    commonMistakes: [
      { wrong: 'The build got deployed by the team.', right: 'The build was deployed by the team.', why: 'Use “be” for a neutral formal passive.' },
      { wrong: 'I got agree with the plan.', right: 'I agreed with the plan.', why: '“Get” cannot replace every verb.' },
      { wrong: 'The issue is fixed by yesterday.', right: 'The issue was fixed yesterday.', why: '“Yesterday” needs a past form.' },
    ],
    quiz: [
      {
        prompt: 'The build ___ deployed at 6 p.m. yesterday.',
        options: ['is', 'was', 'gets'],
        correctIndex: 1,
        explanation: 'Use “was” for a completed past passive action.',
      },
      {
        prompt: 'Which sentence is more appropriate in a formal report?',
        options: ['We got the approval.', 'The approval was received.', 'We got approval.'],
        correctIndex: 1,
        explanation: 'The passive “was received” sounds more formal and neutral.',
      },
      {
        prompt: 'The app ___ slower after the last update.',
        options: ['got', 'get', 'be'],
        correctIndex: 0,
        explanation: '“Got slower” is a natural past change. “Became slower” is also possible.',
      },
    ],
  },
  {
    id: 'modal-verbs',
    title: 'Can, could, should, would, must',
    subtitle: 'Ability, advice, requests, and obligation.',
    minutes: 8,
    rules: [
      {
        heading: 'Can/could for ability and possibility',
        explanation: 'Use could for past ability or a more polite possibility.',
        example: 'I can reproduce the bug. We could finish by Friday.',
        hindi: 'क्षमता और संभावना के लिए can/could; could अधिक विनम्र भी होता है।',
      },
      {
        heading: 'Should for advice; must for strong obligation',
        explanation: 'Use must when there is no choice, and “have to” in everyday speech.',
        example: 'You should add the logs. We must fix this before release.',
        hindi: 'सलाह के लिए should, अनिवार्यता के लिए must।',
      },
      {
        heading: 'Would for polite requests and imagined situations',
        explanation: 'After a modal, always use the base verb.',
        example: 'Would you share the report? I would check it if I had access.',
        hindi: 'विनम्र अनुरोध के लिए would; modal के बाद base verb।',
      },
    ],
    commonMistakes: [
      { wrong: 'Can you able to join?', right: 'Can you join?', why: 'Use “can” or “be able to”, not both.' },
      { wrong: 'You should to add a test case.', right: 'You should add a test case.', why: 'Do not use “to” after should/can/must.' },
      { wrong: 'We must to fix it.', right: 'We must fix it.', why: 'A modal is followed by the base verb.' },
    ],
    quiz: [
      {
        prompt: 'You ___ add the expected result to the defect report.',
        options: ['should', 'should to', 'can to'],
        correctIndex: 0,
        explanation: '“Should” is followed directly by the base verb.',
      },
      {
        prompt: '___ you please share the latest build?',
        options: ['Could', 'Must', 'Should'],
        correctIndex: 0,
        explanation: '“Could you please…” is a polite request.',
      },
      {
        prompt: 'We ___ fix this critical defect before the release. There is no other option.',
        options: ['could', 'must', 'would'],
        correctIndex: 1,
        explanation: '“Must” expresses strong obligation.',
      },
    ],
  },
  {
    id: 'present-tenses',
    title: 'Present simple, continuous, and perfect',
    subtitle: 'Habits vs. now vs. progress up to now.',
    minutes: 7,
    rules: [
      {
        heading: 'Present simple for routines and facts',
        explanation: 'Add -s for he/she/it.',
        example: 'I test the login page every day. The app supports two languages.',
        hindi: 'नियमित काम और तथ्य के लिए present simple।',
      },
      {
        heading: 'Present continuous for an action happening now',
        explanation: 'Use am/is/are + verb-ing. It can also describe a temporary situation.',
        example: 'I am testing the payment flow now. We are working from home this week.',
        hindi: 'अभी चल रहे काम के लिए am/is/are + ing।',
      },
      {
        heading: 'Present perfect for progress and experience',
        explanation: 'Use have/has + past participle when the time is not finished or the result matters now.',
        example: 'I have completed 40 test cases so far.',
        hindi: 'अब तक की प्रगति या अनुभव के लिए present perfect।',
      },
    ],
    commonMistakes: [
      { wrong: 'I am testing the login page every day.', right: 'I test the login page every day.', why: 'Use the simple present for a routine.' },
      { wrong: 'I have completed the report yesterday.', right: 'I completed the report yesterday.', why: 'A finished past time (“yesterday”) takes the simple past.' },
      { wrong: 'She test the build.', right: 'She tests the build.', why: 'Add -s with he/she/it in the present simple.' },
    ],
    quiz: [
      {
        prompt: 'I ___ the regression suite at the moment.',
        options: ['run', 'am running', 'have run'],
        correctIndex: 1,
        explanation: '“At the moment” signals the present continuous.',
      },
      {
        prompt: 'She ___ the test report every Friday.',
        options: ['prepare', 'prepares', 'is preparing'],
        correctIndex: 1,
        explanation: 'A weekly routine with “she” needs “prepares”.',
      },
      {
        prompt: 'We ___ 80 test cases so far.',
        options: ['execute', 'are executing', 'have executed'],
        correctIndex: 2,
        explanation: '“So far” connects the past work to now, so use the present perfect.',
      },
    ],
  },
  {
    id: 'past-tenses',
    title: 'Past simple, continuous, and perfect',
    subtitle: 'Put past events in the right order.',
    minutes: 7,
    rules: [
      {
        heading: 'Past simple for finished actions',
        explanation: 'Use it with a finished time: yesterday, last week, at 3 p.m.',
        example: 'I found the defect yesterday. The build failed at 2 p.m.',
        hindi: 'समाप्त हो चुके अतीत के काम के लिए past simple।',
      },
      {
        heading: 'Past continuous for an action in progress',
        explanation: 'Use was/were + verb-ing, often with an interruption.',
        example: 'I was testing the cart when the app crashed.',
        hindi: 'अतीत में चल रहे काम के लिए was/were + ing।',
      },
      {
        heading: 'Past perfect for the earlier past',
        explanation: 'Use had + past participle for something that happened before another past event.',
        example: 'The build had failed before we started the meeting.',
        hindi: 'दो अतीत की घटनाओं में पहले वाली के लिए had + past participle।',
      },
    ],
    commonMistakes: [
      { wrong: 'I didn’t found the bug.', right: 'I didn’t find the bug.', why: 'After “didn’t”, use the base verb.' },
      { wrong: 'I was test the payment flow.', right: 'I was testing the payment flow.', why: 'Past continuous needs -ing.' },
      { wrong: 'When I arrived, the meeting already ended.', right: 'When I arrived, the meeting had already ended.', why: 'The meeting ended before you arrived, so use “had”.' },
    ],
    quiz: [
      {
        prompt: 'I ___ the report when the build arrived.',
        options: ['wrote', 'was writing', 'had written'],
        correctIndex: 1,
        explanation: 'The writing was in progress when the build arrived.',
      },
      {
        prompt: 'We ___ the defect before the release started.',
        options: ['fixed', 'were fixing', 'had fixed'],
        correctIndex: 2,
        explanation: 'The fix happened before the release started, so use the past perfect.',
      },
      {
        prompt: 'She ___ the test data yesterday.',
        options: ['downloads', 'downloaded', 'has downloaded'],
        correctIndex: 1,
        explanation: '“Yesterday” is a finished past time, so use the simple past.',
      },
    ],
  },
  {
    id: 'future-forms',
    title: 'Future forms',
    subtitle: 'Will, going to, and present continuous.',
    minutes: 7,
    rules: [
      {
        heading: 'Will for decisions, offers, and predictions',
        explanation: 'Use will when you decide at the moment of speaking or make a promise.',
        example: 'I will check the logs now. I’ll send the report by 5 p.m.',
        hindi: 'तुरंत निर्णय, वादा या भविष्यवाणी के लिए will।',
      },
      {
        heading: 'Going to for plans and evidence-based predictions',
        explanation: 'Use “am/is/are going to” for an intention or when you can see the result coming.',
        example: 'We are going to run regression tests tomorrow. The build is going to miss the deadline.',
        hindi: 'पहले से तय योजना या स्पष्ट संकेत के लिए going to।',
      },
      {
        heading: 'Present continuous for fixed arrangements',
        explanation: 'Use it for a future event that is already arranged.',
        example: 'I am meeting the product owner at 3 p.m. tomorrow.',
        hindi: 'तय कार्यक्रम के लिए present continuous का भविष्य में प्रयोग।',
      },
    ],
    commonMistakes: [
      { wrong: 'I will call you tomorrow morning, I promise. (as a fixed plan)', right: 'I am meeting you tomorrow morning.', why: 'Use the arrangement form when the plan is already fixed.' },
      { wrong: 'We will going to test it.', right: 'We are going to test it.', why: 'Do not combine “will” and “going to”.' },
      { wrong: 'The meeting will at 3 p.m.', right: 'The meeting will start at 3 p.m.', why: '“Will” needs a main verb.' },
    ],
    quiz: [
      {
        prompt: 'The build looks unstable. It ___ fail.',
        options: ['is going to', 'will be', 'is'],
        correctIndex: 0,
        explanation: 'There is evidence now, so “is going to” fits.',
      },
      {
        prompt: 'I ___ the test lead at 4 p.m. tomorrow. It is already scheduled.',
        options: ['meet', 'am meeting', 'will have met'],
        correctIndex: 1,
        explanation: 'A fixed arrangement uses the present continuous.',
      },
      {
        prompt: 'The report is late. I ___ send it today.',
        options: ['am', 'will', 'going'],
        correctIndex: 1,
        explanation: '“Will” works for a promise or decision made now.',
      },
    ],
  },
  {
    id: 'articles',
    title: 'Articles: a, an, and the',
    subtitle: 'When to be specific and when not to be.',
    minutes: 6,
    rules: [
      {
        heading: 'Use a/an for one non-specific singular noun',
        explanation: 'Use “a” before a consonant sound and “an” before a vowel sound.',
        example: 'I found a bug. It is an intermittent issue.',
        hindi: 'किसी एक अनिश्चित वस्तु के लिए a/an; स्वर ध्वनि से पहले an।',
      },
      {
        heading: 'Use the for something specific or already known',
        explanation: 'Use “the” when both people know which thing you mean.',
        example: 'The build is ready. Please check the report I sent.',
        hindi: 'ज्ञात या विशिष्ट वस्तु के लिए the।',
      },
      {
        heading: 'Do not use articles for general plural or uncountable nouns',
        explanation: 'Use no article when you speak generally.',
        example: 'Testers need clear requirements. Information is missing.',
        hindi: 'सामान्य बहुवचन या uncountable nouns के साथ article न लगाएँ।',
      },
    ],
    commonMistakes: [
      { wrong: 'I am tester.', right: 'I am a tester.', why: 'A singular job needs “a”.' },
      { wrong: 'Please send the informations.', right: 'Please send the information.', why: '“Information” is uncountable and takes no plural -s.' },
      { wrong: 'I found bug in login page.', right: 'I found a bug on the login page.', why: 'Use “a bug” and “the login page” when the screen is known.' },
    ],
    quiz: [
      {
        prompt: 'I found ___ intermittent defect in the payment flow.',
        options: ['a', 'an', 'the'],
        correctIndex: 1,
        explanation: '“Intermittent” starts with a vowel sound, so use “an”.',
      },
      {
        prompt: 'Please check ___ report I sent this morning.',
        options: ['a', 'an', 'the'],
        correctIndex: 2,
        explanation: 'The report is specific because it was already mentioned.',
      },
      {
        prompt: '___ information in the ticket is incomplete.',
        options: ['A', 'The', 'An'],
        correctIndex: 1,
        explanation: '“Information” is uncountable, and the information in this ticket is specific.',
      },
    ],
  },
  {
    id: 'prepositions',
    title: 'Prepositions for work',
    subtitle: 'In, on, at, for, since, with, and to.',
    minutes: 7,
    rules: [
      {
        heading: 'Time: at a clock time, on a day, in a month/year',
        explanation: 'Use at 3 p.m., on Monday, in July, in 2026.',
        example: 'The meeting is at 3 p.m. on Monday. The release is in June.',
        hindi: 'समय: at घड़ी, on दिन, in महीना/वर्ष।',
      },
      {
        heading: 'For a length of time; since a starting point',
        explanation: 'Use “for three days” and “since Monday”.',
        example: 'I have been on this project for two months. I have been here since January.',
        hindi: 'अवधि के लिए for, शुरुआत के लिए since।',
      },
      {
        heading: 'Learn verb + preposition combinations',
        explanation: 'Many workplace phrases have a fixed preposition: comply with, depend on, coordinate with, discuss (no about).',
        example: 'We comply with the policy. It depends on the build. I will coordinate with QA.',
        hindi: 'कुछ क्रियाओं के साथ निश्चित preposition आता है; उन्हें वाक्यांश के रूप में याद करें।',
      },
    ],
    commonMistakes: [
      { wrong: 'I have worked here since three years.', right: 'I have worked here for three years.', why: 'Use “for” with a duration.' },
      { wrong: 'We discussed about the defect.', right: 'We discussed the defect.', why: '“Discuss” takes a direct object.' },
      { wrong: 'It depends of the build.', right: 'It depends on the build.', why: '“Depend” is followed by “on”.' },
    ],
    quiz: [
      {
        prompt: 'The stand-up is ___ 10 a.m.',
        options: ['in', 'on', 'at'],
        correctIndex: 2,
        explanation: 'Use “at” with a clock time.',
      },
      {
        prompt: 'I have been testing this module ___ Monday.',
        options: ['for', 'since', 'from'],
        correctIndex: 1,
        explanation: '“Since” marks the starting point.',
      },
      {
        prompt: 'We need to comply ___ the security policy.',
        options: ['to', 'with', 'for'],
        correctIndex: 1,
        explanation: 'The fixed combination is “comply with”.',
      },
    ],
  },
  {
    id: 'questions-politeness',
    title: 'Questions and polite requests',
    subtitle: 'Ask clearly without sounding rude.',
    minutes: 7,
    rules: [
      {
        heading: 'Question order: auxiliary + subject + main verb',
        explanation: 'Do/does/did, be, or a modal comes before the subject.',
        example: 'Do you have the logs? Is the build ready? Could you check the report?',
        hindi: 'प्रश्न में सहायक क्रिया विषय से पहले आती है।',
      },
      {
        heading: 'Use could/would to soften a request',
        explanation: '“Could you…” and “Would you mind…” are more polite than a direct command.',
        example: 'Could you share the build? Would you mind checking this defect?',
        hindi: 'विनम्र अनुरोध के लिए could/would का प्रयोग करें।',
      },
      {
        heading: 'Embedded questions use statement order',
        explanation: 'After “Do you know…”, do not use question order.',
        example: 'Do you know when the build will arrive? (not “when will the build arrive”)',
        hindi: '“Do you know…” के बाद सामान्य वाक्य क्रम आता है।',
      },
    ],
    commonMistakes: [
      { wrong: 'Do you know where is the report?', right: 'Do you know where the report is?', why: 'An embedded question uses statement order.' },
      { wrong: 'Give me the build.', right: 'Could you share the build, please?', why: 'Add a polite request form in workplace communication.' },
      { wrong: 'What time the meeting starts?', right: 'What time does the meeting start?', why: 'A direct question needs the auxiliary “does”.' },
    ],
    quiz: [
      {
        prompt: 'Do you know when ___?',
        options: ['will the build arrive', 'the build will arrive', 'does the build arrive'],
        correctIndex: 1,
        explanation: 'Use statement order after “Do you know”.',
      },
      {
        prompt: 'Which is the most polite request?',
        options: ['Send me the report.', 'Could you send me the report, please?', 'You must send me the report.'],
        correctIndex: 1,
        explanation: '“Could you…, please?” is polite and direct.',
      },
      {
        prompt: '___ the build ready for testing?',
        options: ['Does', 'Is', 'Do'],
        correctIndex: 1,
        explanation: '“Ready” needs the be verb “is”, not “does”.',
      },
    ],
  },
  {
    id: 'sentence-structures',
    title: 'Clear sentence structures',
    subtitle: 'Subject, verb, object, and connectors.',
    minutes: 7,
    rules: [
      {
        heading: 'Start with a clear subject and verb',
        explanation: 'A complete sentence needs a subject and a finite verb.',
        example: 'The build failed. I found three defects. QA needs more time.',
        hindi: 'हर वाक्य में स्पष्ट विषय और क्रिया होनी चाहिए।',
      },
      {
        heading: 'Use connectors to show the relationship',
        explanation: 'Use because, so, although, and while to connect ideas. Do not join two complete sentences with only a comma.',
        example: 'The build failed because the API was down. Although the fix is ready, we need to retest it.',
        hindi: 'कारण, परिणाम और विरोध दिखाने के लिए because/so/although का उपयोग करें।',
      },
      {
        heading: 'Keep one main action per sentence',
        explanation: 'Long sentences with many “and” clauses are hard to read. Split them.',
        example: 'I tested the login page and found a defect. I logged it in Jira and informed the developer.',
        hindi: 'लंबे वाक्य को छोटे, स्पष्ट वाक्यों में बाँटें।',
      },
    ],
    commonMistakes: [
      { wrong: 'The build failed, we could not test.', right: 'The build failed, so we could not test.', why: 'Use “so” to connect the result.' },
      { wrong: 'Because the build was late.', right: 'We started testing late because the build was late.', why: 'A fragment needs a main clause.' },
      { wrong: 'I am testing the login page and I am finding a bug and I am telling the developer.', right: 'I tested the login page, found a bug, and informed the developer.', why: 'Combine actions clearly and avoid repeating “I am”.' },
    ],
    quiz: [
      {
        prompt: 'Choose the complete sentence.',
        options: ['Because the build was late.', 'We started testing late because the build was late.', 'The build late.'],
        correctIndex: 1,
        explanation: 'It has a subject, a main verb, and a complete idea.',
      },
      {
        prompt: 'The environment was down, ___ we could not run the tests.',
        options: ['so', 'because', 'although'],
        correctIndex: 0,
        explanation: '“So” introduces the result.',
      },
      {
        prompt: 'Which sentence is clearest?',
        options: ['I tested it and found a bug and told him and he fixed it and I retested it.', 'I tested the build, found a bug, and informed the developer.', 'Testing build bug developer fix.'],
        correctIndex: 1,
        explanation: 'It uses parallel verbs and clear information.',
      },
    ],
  },
  {
    id: 'hindi-speaker-traps',
    title: 'Common Hindi-speaker traps',
    subtitle: 'High-frequency phrases to fix at work.',
    minutes: 8,
    rules: [
      {
        heading: 'Do not add “about” to discuss',
        explanation: '“Discuss” takes a direct object. “Talk about” needs “about”.',
        example: 'We discussed the defect. We talked about the defect.',
        hindi: 'discuss के बाद about नहीं आता; talk about में आता है।',
      },
      {
        heading: 'Use “reply”, not “revert back”',
        explanation: 'In international English, “revert” means to return to a previous state. It is not the normal word for replying.',
        example: 'I will reply by 5 p.m. Please get back to me if you need help.',
        hindi: 'उत्तर देने के लिए reply/get back to me कहें, revert back नहीं।',
      },
      {
        heading: 'Use “for” with a duration and “since” with a start point',
        explanation: '“Since 2022” and “for three years” are correct. Do not say “since three years”.',
        example: 'I have worked here for three years. I have worked here since 2023.',
        hindi: 'अवधि के लिए for और शुरुआत के लिए since।',
      },
      {
        heading: 'Avoid “do the needful” and “prepone” in international English',
        explanation: 'They are common in Indian English but can sound unclear or old-fashioned. Use clearer alternatives.',
        example: 'Please take the necessary action. Can we move the meeting earlier?',
        hindi: 'अंतरराष्ट्रीय अंग्रेज़ी में स्पष्ट विकल्प चुनें।',
      },
    ],
    commonMistakes: [
      { wrong: 'I am agree with you.', right: 'I agree with you.', why: '“Agree” is already a verb.' },
      { wrong: 'Please revert back to me.', right: 'Please reply to me.', why: '“Revert back” is redundant and ambiguous internationally.' },
      { wrong: 'I have three years experience since 2023.', right: 'I have three years of experience. I have worked here since 2023.', why: 'Separate the duration and the starting point.' },
    ],
    quiz: [
      {
        prompt: 'Choose the natural sentence.',
        options: ['We discussed about the defect.', 'We discussed the defect.', 'We discussed on the defect.'],
        correctIndex: 1,
        explanation: '“Discuss” takes a direct object without “about”.',
      },
      {
        prompt: 'I have been with the team ___ two years.',
        options: ['since', 'for', 'from'],
        correctIndex: 1,
        explanation: '“Two years” is a duration, so use “for”.',
      },
      {
        prompt: 'Which reply is clearest in an international email?',
        options: ['I will revert back.', 'I will reply by tomorrow.', 'I will do the needful.'],
        correctIndex: 1,
        explanation: '“I will reply by tomorrow” is specific and clear.',
      },
    ],
  },
];
