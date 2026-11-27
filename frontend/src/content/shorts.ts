/**
 * Short, swipeable lessons for the Shorts feed (original content).
 * To add a real video, give it a `videoUrl` (a YouTube Shorts / embed link you have the right to show).
 */
export type Short = {
  id: string;
  kind: 'word' | 'mistake' | 'grammar' | 'tip' | 'phrase';
  level?: 'B1' | 'B2' | 'C1' | 'C2';
  emoji: string;
  title: string;
  /** Revealed one by one while the narration plays. */
  lines: string[];
  example?: string;
  bg: string;
  practice?: { label: string; to: string };
  videoUrl?: string;
};

export const SHORTS: Short[] = [
  {
    id: 'word-ubiquitous', kind: 'word', level: 'C1', emoji: '📱', title: 'ubiquitous',
    lines: ['/juːˈbɪk.wɪ.təs/ — adjective', 'Meaning: found everywhere', 'Use it instead of “very common” in Writing Task 2.'],
    example: 'Smartphones have become ubiquitous, even among young children.',
    bg: 'from-violet-600 to-indigo-800', practice: { label: 'Play C1 vocabulary', to: '/games/c1-vocabulary' },
  },
  {
    id: 'mistake-discuss-about', kind: 'mistake', level: 'B1', emoji: '🚫', title: '“discuss about” ❌',
    lines: ['“Discuss” already means “talk about”.', '❌ We discussed about the problem.', '✅ We discussed the problem.'],
    bg: 'from-rose-600 to-red-800', practice: { label: 'Play B1 grammar', to: '/games/b1-grammar' },
  },
  {
    id: 'tip-overview', kind: 'tip', emoji: '📊', title: 'Task 1: the overview',
    lines: ['Examiners look for an overview.', 'Start it with “Overall,”', 'Give the 2 biggest trends — no numbers.'],
    example: 'Overall, car use fell while cycling rose sharply.',
    bg: 'from-sky-600 to-blue-800', practice: { label: 'Try a Task 1 chart', to: '/practice/ielts-writing-task1-commuting' },
  },
  {
    id: 'grammar-since-for', kind: 'grammar', level: 'B1', emoji: '⏳', title: 'since vs for',
    lines: ['since + a point in time', 'for + a length of time', 'I have lived here since 2019 / for five years.'],
    bg: 'from-amber-500 to-orange-700', practice: { label: 'Play B1 grammar', to: '/games/b1-grammar' },
  },
  {
    id: 'word-mitigate', kind: 'word', level: 'C1', emoji: '🛡️', title: 'mitigate',
    lines: ['/ˈmɪt.ɪ.ɡeɪt/ — verb', 'Meaning: make something less harmful', 'Great for problem–solution essays.'],
    example: 'Planting trees can mitigate the effects of urban heat.',
    bg: 'from-emerald-600 to-teal-800', practice: { label: 'Play C1 vocabulary', to: '/games/c1-vocabulary' },
  },
  {
    id: 'tip-tfng', kind: 'tip', emoji: '🔍', title: 'FALSE vs NOT GIVEN',
    lines: ['FALSE: the text says the opposite.', 'NOT GIVEN: the text doesn’t say.', 'Don’t use your own knowledge!'],
    bg: 'from-fuchsia-600 to-purple-800', practice: { label: 'Try a Reading test', to: '/tests?skill=READING' },
  },
  {
    id: 'phrase-on-the-other-hand', kind: 'phrase', level: 'B2', emoji: '⚖️', title: 'Linking: contrast',
    lines: ['Instead of “but” all the time, try:', 'However, … / On the other hand, …', 'Whereas … / Although …'],
    example: 'Online study is flexible; on the other hand, it can be isolating.',
    bg: 'from-cyan-600 to-sky-800', practice: { label: 'Write a Task 2 essay', to: '/tests?skill=WRITING' },
  },
  {
    id: 'mistake-informations', kind: 'mistake', level: 'B1', emoji: '📦', title: '“informations” ❌',
    lines: ['Information is uncountable.', '❌ many informations', '✅ a lot of information / a piece of information'],
    bg: 'from-red-500 to-rose-800', practice: { label: 'Play B1 grammar', to: '/games/b1-grammar' },
  },
  {
    id: 'tip-part2', kind: 'tip', emoji: '🎤', title: 'Speaking Part 2 in 1 minute',
    lines: ['Use your minute to write keywords — not sentences.', 'One idea per bullet + one example.', 'Keep talking until the examiner stops you.'],
    bg: 'from-lime-600 to-green-800', practice: { label: 'Try a cue card', to: '/tests?skill=SPEAKING' },
  },
  {
    id: 'word-detrimental', kind: 'word', level: 'B2', emoji: '⚠️', title: 'detrimental',
    lines: ['/ˌdet.rɪˈmen.təl/ — adjective', 'Meaning: causing harm', 'detrimental TO something'],
    example: 'Too much screen time can be detrimental to sleep.',
    bg: 'from-orange-600 to-red-800', practice: { label: 'Play B2 vocabulary', to: '/games/b2-vocabulary' },
  },
  {
    id: 'grammar-conditionals', kind: 'grammar', level: 'B2', emoji: '🔀', title: 'Second conditional',
    lines: ['If + past simple, would + verb', 'For unreal or unlikely situations', 'If I had more time, I would learn Japanese.'],
    bg: 'from-indigo-600 to-violet-800', practice: { label: 'Play B2 grammar', to: '/games/b2-grammar' },
  },
  {
    id: 'tip-listening-spelling', kind: 'tip', emoji: '🎧', title: 'Listening: spelling counts',
    lines: ['A misspelt answer is a wrong answer.', 'Practise names, months and streets.', 'Dictation is the fastest fix.'],
    bg: 'from-teal-600 to-emerald-800', practice: { label: 'Try dictation', to: '/dictation' },
  },
  {
    id: 'phrase-idiom-piece-of-cake', kind: 'phrase', level: 'B2', emoji: '🍰', title: 'Idiom: a piece of cake',
    lines: ['Meaning: very easy', 'Fine in Speaking — avoid in Writing.', '“The first part was a piece of cake.”'],
    bg: 'from-pink-500 to-rose-700', practice: { label: 'Play C2 idioms', to: '/games/c2-idioms' },
  },
  {
    id: 'word-ameliorate', kind: 'word', level: 'C2', emoji: '🌱', title: 'ameliorate',
    lines: ['/əˈmiː.li.ə.reɪt/ — verb (formal)', 'Meaning: make a bad situation better', 'A step up from “improve”.'],
    example: 'New housing policies aim to ameliorate living conditions.',
    bg: 'from-slate-700 to-slate-900', practice: { label: 'Play C2 idioms', to: '/games/c2-idioms' },
  },
  {
    id: 'mistake-people-is', kind: 'mistake', level: 'B1', emoji: '👥', title: '“people is” ❌',
    lines: ['“People” is plural.', '❌ People is worried about prices.', '✅ People are worried about prices.'],
    bg: 'from-red-600 to-orange-800', practice: { label: 'Play B1 grammar', to: '/games/b1-grammar' },
  },
  {
    id: 'grammar-passive', kind: 'grammar', level: 'B2', emoji: '🏭', title: 'Passive for processes',
    lines: ['Task 1 process diagrams love the passive.', 'The leaves are picked, then dried.', 'Use “is/are + past participle”.'],
    bg: 'from-blue-600 to-indigo-800', practice: { label: 'Play B2 grammar', to: '/games/b2-grammar' },
  },
];
