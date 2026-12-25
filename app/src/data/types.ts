export type VoiceId = 'f' | 'm';
export type Pair = [uk: string, hu: string];

export interface Item {
  id: string; uk: string; hu: string[]; pos: string; forms: string;
  ex: Pair; emoji: string; note: string; unit: string;
}
export interface Pattern { id: string; uk: Pair; hu: Pair; swaps: Pair[]; unit: string }
export interface Drill { id: string; uk: Pair; hu: string; ok: string; wrong: string[]; why: string; unit: string }
export interface Grammar { title: string; rule: string; head: string[]; rows: string[][]; ex: Pair[]; trap: string }
export interface Opt { cue: string; uk: string; hu: string; keys: string[]; react?: Pair }
export interface Turn { who: 'P' | 'M'; uk?: string; hu?: string; opts?: Opt[] }
export interface Dialog { id: string; title: string; scene: string; task: string; voice: VoiceId; turns: Turn[]; unit: string }
export interface Story { id: string; title: string; voice: VoiceId; lines: Pair[]; q: string[][]; unit: string }
export interface Unit {
  id: string; title: string; level: string; week: number; goal: string;
  grammar: Grammar; items: Item[]; patterns: Pattern[]; drills: Drill[]; dialogs: Dialog[]; stories: Story[];
}
export interface Letter { up: string; hint: string; tip: string; ex: Pair[] }
export interface LetterGroup { n: number; title: string; intro: string; letters: Letter[]; read: Pair[] }
export interface SoundPair { a: string; b: string; tip: string; pairs: [Pair, Pair][] }
export interface GrammarPage { id: string; title: string; level: string; unit: string; blocks: GBlock[] }
export type GBlock = { t: 'text'; v: string } | { t: 'table'; head: string[]; rows: string[][] } | { t: 'ex'; v: Pair[] } | { t: 'tip'; v: string };
export interface Phrase { who: 'say' | 'hear'; uk: string; hu: string; note: string }
export interface PhraseSet { id: string; title: string; emoji: string; lines: Phrase[] }
export interface MyStory { id: string; title: string; unit: string; lines: { uk: string; hu: string; swaps: Pair[] }[] }
export interface Zak { words: string[][]; greetings: string[][]; culture: string[] }
export interface Pack { f: string; n: number }
export interface Course { v: string; units: Unit[]; packs: Record<string, Pack> }
export interface Extras {
  alphabet: LetterGroup[]; sounds: SoundPair[]; stressPairs: [Pair, Pair][]; stressWords: Pair[];
  /** [ukránul, ahogy a táblán látszik, fokozat] */
  numbers: [string, string, number][];
  grammar: GrammarPage[]; phrasebook: PhraseSet[]; stories: MyStory[]; zak: Zak;
}
/** Szótári sor: ukrán, magyar, szófaj, alakok */
export type DictRow = [uk: string, hu: string, pos: string, forms: string];
