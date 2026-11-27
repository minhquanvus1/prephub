/** Kahoot-style quiz packs by CEFR level (original questions). `answer` is the index of the correct option. */
export type QuizQuestion = { q: string; options: string[]; answer: number; why: string };
export type QuizPack = {
  slug: string;
  level: 'B1' | 'B2' | 'C1' | 'C2';
  topic: 'Vocabulary' | 'Grammar' | 'Idioms & phrases';
  title: string;
  emoji: string;
  questions: QuizQuestion[];
};

export const PACKS: QuizPack[] = [
  {
    slug: 'b1-vocabulary', level: 'B1', topic: 'Vocabulary', title: 'Everyday words', emoji: '🧺',
    questions: [
      { q: 'I need to ___ an appointment with the dentist.', options: ['do', 'make', 'take', 'get'], answer: 1, why: 'We “make an appointment”.' },
      { q: 'The opposite of “cheap” is…', options: ['expensive', 'poor', 'free', 'rich'], answer: 0, why: 'cheap ↔ expensive.' },
      { q: 'She was very ___ when she won the prize.', options: ['bored', 'tiring', 'excited', 'boring'], answer: 2, why: '-ed adjectives describe feelings: excited.' },
      { q: 'Can you ___ me your pen for a minute?', options: ['borrow', 'lend', 'rent', 'give back'], answer: 1, why: 'You lend something TO someone; you borrow FROM someone.' },
      { q: 'A person who travels to work every day is a…', options: ['commuter', 'tourist', 'pilot', 'driver only'], answer: 0, why: 'commute = travel regularly to work.' },
      { q: 'Please turn ___ the lights when you leave.', options: ['of', 'off', 'out of', 'down to'], answer: 1, why: 'turn off = switch off.' },
      { q: 'Which word means “to say no to an offer”?', options: ['accept', 'refuse', 'agree', 'allow'], answer: 1, why: 'refuse = say no.' },
      { q: 'I’m looking forward ___ you soon.', options: ['to see', 'seeing', 'to seeing', 'see'], answer: 2, why: '“look forward to” + -ing.' },
    ],
  },
  {
    slug: 'b1-grammar', level: 'B1', topic: 'Grammar', title: 'Tenses & basics', emoji: '🧱',
    questions: [
      { q: 'I ___ here since 2020.', options: ['live', 'am living', 'have lived', 'lived'], answer: 2, why: 'since + present perfect.' },
      { q: 'There isn’t ___ milk left.', options: ['many', 'much', 'a few', 'several'], answer: 1, why: 'milk is uncountable → much.' },
      { q: 'She ___ TV when the phone rang.', options: ['watched', 'was watching', 'has watched', 'watches'], answer: 1, why: 'Past continuous for an action interrupted by another.' },
      { q: 'Which sentence is correct?', options: ['People is happy.', 'People are happy.', 'People be happy.', 'People was happy.'], answer: 1, why: '“people” is plural.' },
      { q: 'This is the ___ film I have ever seen.', options: ['better', 'good', 'best', 'most good'], answer: 2, why: 'Superlative of good = best.' },
      { q: 'If it rains tomorrow, we ___ at home.', options: ['stay', 'will stay', 'would stay', 'stayed'], answer: 1, why: 'First conditional: if + present, will + verb.' },
      { q: 'I’d like some ___ about the course.', options: ['informations', 'information', 'an information', 'many information'], answer: 1, why: 'information is uncountable.' },
      { q: 'He ___ to London last summer.', options: ['has gone', 'went', 'goes', 'has been going'], answer: 1, why: 'Finished time (last summer) → past simple.' },
    ],
  },
  {
    slug: 'b2-vocabulary', level: 'B2', topic: 'Vocabulary', title: 'Opinions & society', emoji: '🗣️',
    questions: [
      { q: 'Too much sugar can be ___ to your health.', options: ['beneficial', 'detrimental', 'essential', 'neutral'], answer: 1, why: 'detrimental = harmful.' },
      { q: 'The government plans to ___ a new law on plastic.', options: ['introduce', 'invent', 'install', 'involve'], answer: 0, why: 'introduce a law/policy.' },
      { q: 'A ___ number of students now study online.', options: ['significant', 'signifying', 'sign', 'signal'], answer: 0, why: 'a significant number = a large/important number.' },
      { q: 'Which is the strongest collocation?', options: ['make a crime', 'do a crime', 'commit a crime', 'take a crime'], answer: 2, why: 'commit a crime.' },
      { q: 'Prices have ___ sharply this year.', options: ['raised', 'risen', 'rose', 'arised'], answer: 1, why: 'rise–rose–risen (no object).' },
      { q: '“To take something into account” means to…', options: ['ignore it', 'consider it', 'pay for it', 'count it twice'], answer: 1, why: 'take into account = consider.' },
      { q: 'Many young people face high levels of ___ at work.', options: ['stress', 'stressful', 'stressed', 'stressing'], answer: 0, why: 'A noun is needed: stress.' },
      { q: 'Choose the formal word for “get”:', options: ['grab', 'obtain', 'pick', 'snag'], answer: 1, why: 'obtain is formal.' },
    ],
  },
  {
    slug: 'b2-grammar', level: 'B2', topic: 'Grammar', title: 'Conditionals & passives', emoji: '🔀',
    questions: [
      { q: 'If I ___ more money, I would travel the world.', options: ['have', 'had', 'will have', 'would have'], answer: 1, why: 'Second conditional: if + past simple.' },
      { q: 'The bridge ___ in 1890.', options: ['built', 'was built', 'has built', 'is building'], answer: 1, why: 'Passive, past: was built.' },
      { q: 'I wish I ___ harder at school.', options: ['studied', 'had studied', 'study', 'would study'], answer: 1, why: 'Regret about the past: wish + past perfect.' },
      { q: 'By next year, she ___ her degree.', options: ['finishes', 'will have finished', 'has finished', 'finished'], answer: 1, why: 'Future perfect for “by + future time”.' },
      { q: 'He suggested ___ a taxi.', options: ['to take', 'taking', 'take', 'took'], answer: 1, why: 'suggest + -ing.' },
      { q: 'The man ___ car was stolen called the police.', options: ['who', 'which', 'whose', 'whom'], answer: 2, why: 'whose = possession.' },
      { q: 'Not only ___ late, but he also forgot the tickets.', options: ['he was', 'was he', 'he is', 'did he was'], answer: 1, why: 'Inversion after “Not only”.' },
      { q: 'You ___ have told me — I already knew!', options: ['mustn’t', 'needn’t', 'can’t', 'shouldn’t to'], answer: 1, why: 'needn’t have = it wasn’t necessary (but you did).' },
    ],
  },
  {
    slug: 'c1-vocabulary', level: 'C1', topic: 'Vocabulary', title: 'Academic words', emoji: '🎓',
    questions: [
      { q: 'Smartphones have become ___ in modern life.', options: ['ubiquitous', 'unanimous', 'unprecedented', 'ambiguous'], answer: 0, why: 'ubiquitous = found everywhere.' },
      { q: 'Measures were taken to ___ the impact of the floods.', options: ['mitigate', 'aggravate', 'stimulate', 'navigate'], answer: 0, why: 'mitigate = reduce harm.' },
      { q: 'The results were ___: they could be read in two ways.', options: ['ambiguous', 'explicit', 'conclusive', 'coherent'], answer: 0, why: 'ambiguous = more than one meaning.' },
      { q: 'A ___ increase is one that is gradual but continuous.', options: ['steady', 'sudden', 'dramatic', 'sharp'], answer: 0, why: 'steady = gradual and even.' },
      { q: 'The new policy was met with ___ criticism.', options: ['widespread', 'widely', 'wide-eyed', 'width'], answer: 0, why: 'widespread criticism is a strong collocation.' },
      { q: '“To undermine” something means to…', options: ['support it', 'weaken it', 'explain it', 'hide it'], answer: 1, why: 'undermine = gradually weaken.' },
      { q: 'Which word means “happening at the same time”?', options: ['simultaneous', 'subsequent', 'previous', 'sporadic'], answer: 0, why: 'simultaneous = at the same time.' },
      { q: 'There is ___ evidence that exercise improves mood.', options: ['compelling', 'compelled', 'compulsive', 'complacent'], answer: 0, why: 'compelling evidence = convincing evidence.' },
    ],
  },
  {
    slug: 'c1-grammar', level: 'C1', topic: 'Grammar', title: 'Advanced structures', emoji: '🧩',
    questions: [
      { q: 'Had I known about the traffic, I ___ earlier.', options: ['would leave', 'would have left', 'had left', 'will leave'], answer: 1, why: 'Inverted third conditional.' },
      { q: 'It is essential that every student ___ the form.', options: ['completes', 'complete', 'completed', 'will complete'], answer: 1, why: 'Subjunctive after “essential that”.' },
      { q: '___ the rain, the match went ahead.', options: ['Although', 'Despite', 'However', 'Even'], answer: 1, why: 'despite + noun.' },
      { q: 'Rarely ___ such a beautiful sunset.', options: ['I have seen', 'have I seen', 'I saw', 'did I saw'], answer: 1, why: 'Inversion after negative adverbs.' },
      { q: 'The report, ___ was published yesterday, is controversial.', options: ['that', 'which', 'what', 'who'], answer: 1, why: 'Non-defining clause → which (not that).' },
      { q: 'She is said ___ the company in 2010.', options: ['to found', 'to have founded', 'founding', 'founded'], answer: 1, why: 'Reporting a past action: to have + past participle.' },
      { q: 'What I need ___ a long holiday.', options: ['are', 'is', 'be', 'were'], answer: 1, why: 'Cleft sentence: “What I need is…”.' },
      { q: 'No sooner had we arrived ___ it started to rain.', options: ['when', 'than', 'then', 'that'], answer: 1, why: 'no sooner … than.' },
    ],
  },
  {
    slug: 'c2-vocabulary', level: 'C2', topic: 'Vocabulary', title: 'Precise & formal', emoji: '💎',
    questions: [
      { q: 'Policies aimed to ___ poverty in rural areas.', options: ['ameliorate', 'exacerbate', 'perpetuate', 'emulate'], answer: 0, why: 'ameliorate = make better.' },
      { q: 'His argument was ___: clear, logical and persuasive.', options: ['cogent', 'tenuous', 'spurious', 'obtuse'], answer: 0, why: 'cogent = convincing.' },
      { q: 'A ___ claim is false but looks believable.', options: ['spurious', 'salient', 'succinct', 'stringent'], answer: 0, why: 'spurious = false, not genuine.' },
      { q: 'The ___ point of the report is the rise in costs.', options: ['salient', 'sullen', 'serene', 'sedentary'], answer: 0, why: 'salient = most noticeable/important.' },
      { q: 'Lack of sleep can ___ stress.', options: ['exacerbate', 'alleviate', 'eradicate', 'evaluate'], answer: 0, why: 'exacerbate = make worse.' },
      { q: 'A ___ lifestyle involves little physical activity.', options: ['sedentary', 'sedimentary', 'serendipitous', 'secular'], answer: 0, why: 'sedentary = sitting a lot.' },
      { q: 'Which means “short and clear”?', options: ['succinct', 'verbose', 'convoluted', 'redundant'], answer: 0, why: 'succinct = brief and clear.' },
      { q: 'The evidence for the theory is ___ at best.', options: ['tenuous', 'robust', 'compelling', 'irrefutable'], answer: 0, why: 'tenuous = very weak.' },
    ],
  },
  {
    slug: 'c2-idioms', level: 'C2', topic: 'Idioms & phrases', title: 'Idioms for Speaking', emoji: '🗯️',
    questions: [
      { q: '“It was a piece of cake” means it was…', options: ['delicious', 'very easy', 'very small', 'a surprise'], answer: 1, why: 'a piece of cake = very easy.' },
      { q: '“To hit the books” means to…', options: ['study hard', 'throw books', 'buy books', 'stop studying'], answer: 0, why: 'hit the books = study hard.' },
      { q: '“Once in a blue moon” means…', options: ['every month', 'very rarely', 'at night', 'often'], answer: 1, why: 'once in a blue moon = very rarely.' },
      { q: '“To be on the fence” means to be…', options: ['undecided', 'in danger', 'very happy', 'outside'], answer: 0, why: 'on the fence = not decided.' },
      { q: '“To cut corners” means to…', options: ['drive fast', 'do something cheaply or badly', 'save time wisely', 'turn left'], answer: 1, why: 'cut corners = do it badly to save time/money.' },
      { q: '“The ball is in your court” means…', options: ['it’s your decision now', 'you lost', 'let’s play tennis', 'you are late'], answer: 0, why: 'It’s your turn to act/decide.' },
      { q: '“To bite off more than you can chew” means to…', options: ['eat too fast', 'take on too much', 'be rude', 'be hungry'], answer: 1, why: 'take on more than you can manage.' },
      { q: '“To be up in the air” means…', options: ['flying', 'uncertain', 'excited', 'finished'], answer: 1, why: 'up in the air = not yet decided.' },
    ],
  },
];
