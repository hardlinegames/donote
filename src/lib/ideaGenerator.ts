import { POOLS, QUESTIONS, SLOT_DEFS } from '../data/ideaData';
import type { SlotEntry } from '../data/ideaData';
import type { GeneratedIdea, SlotCategory } from './types';

export type SlotState = Record<SlotCategory, SlotEntry>;
export type LockState = Record<SlotCategory, boolean>;

export const SLOT_CATEGORIES: SlotCategory[] = SLOT_DEFS.map((def) => def.key);

export const ALL_UNLOCKED: LockState = {
  genre: false,
  world: false,
  mechanic: false,
  twist: false,
  mood: false,
  constraint: false,
};

export const ALL_LOCKED: LockState = {
  genre: true,
  world: true,
  mechanic: true,
  twist: true,
  mood: true,
  constraint: true,
};

function pickDifferent(pool: SlotEntry[], previousId?: string): SlotEntry {
  if (pool.length === 0) throw new Error('Leerer Ideenpool.');
  if (pool.length === 1) return pool[0];
  let candidate = pool[Math.floor(Math.random() * pool.length)];
  let guard = 0;
  while (previousId && candidate.id === previousId && guard < 12) {
    candidate = pool[Math.floor(Math.random() * pool.length)];
    guard += 1;
  }
  return candidate;
}

export function rollSlots(previous?: SlotState, locked?: Partial<LockState>): SlotState {
  const next = {} as SlotState;
  for (const category of SLOT_CATEGORIES) {
    if (previous && locked?.[category]) {
      next[category] = previous[category];
    } else {
      next[category] = pickDifferent(POOLS[category], previous?.[category].id);
    }
  }
  return next;
}

export function maskOnly(category: SlotCategory): LockState {
  const mask = { ...ALL_LOCKED };
  mask[category] = false;
  return mask;
}

export function countUnlocked(locked: LockState): number {
  return SLOT_CATEGORIES.filter((category) => !locked[category]).length;
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pickQuestions(seed: string, count = 3): string[] {
  let state = hashString(seed) || 1;
  const indices: number[] = [];
  const used = new Set<number>();
  while (indices.length < count && used.size < QUESTIONS.length) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const index = state % QUESTIONS.length;
    if (used.has(index)) continue;
    used.add(index);
    indices.push(index);
  }
  return indices.map((index) => QUESTIONS[index]);
}

/** Turns six building blocks into a readable, compact game idea. */
export function buildIdea(slots: SlotState): GeneratedIdea {
  const g = slots.genre;
  const w = slots.world;
  const m = slots.mechanic;
  const t = slots.twist;
  const a = slots.mood;
  const c = slots.constraint;

  const genreTitle = g.title ?? g.text;
  const worldTitle = w.title ?? w.text;
  const genreDetail = g.detail ?? g.text;
  const worldDetail = w.detail ?? w.text;

  const title = `${genreTitle}: ${worldTitle}`;
  const pitch = `${genreDetail} ${worldDetail} ${m.text}`;

  return {
    title,
    pitch,
    values: {
      genre: genreTitle,
      world: worldTitle,
      mechanic: m.text,
      twist: t.text,
      mood: a.text,
      constraint: c.text,
    },
    slotIds: {
      genre: g.id,
      world: w.id,
      mechanic: m.id,
      twist: t.id,
      mood: a.id,
      constraint: c.id,
    },
    questions: pickQuestions(SLOT_CATEGORIES.map((category) => slots[category].id).join('-')),
  };
}

export function slotsFromIdea(idea: GeneratedIdea, fallback: SlotState): SlotState {
  const next = {} as SlotState;
  for (const category of SLOT_CATEGORIES) {
    const found = POOLS[category].find((entry) => entry.id === idea.slotIds[category]);
    next[category] = found ?? fallback[category];
  }
  return next;
}

export const CATEGORY_META: Record<SlotCategory, { label: string; number: string; hint: string }> = SLOT_DEFS.reduce(
  (map, def) => ({ ...map, [def.key]: { label: def.label, number: def.number, hint: def.hint } }),
  {} as Record<SlotCategory, { label: string; number: string; hint: string }>,
);
