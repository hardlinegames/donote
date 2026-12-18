import type { NoteColor } from '../lib/types';

export const NOTE_COLORS: Record<NoteColor, { bg: string; ink: string; label: string }> = {
  butter: { bg: '#f2e2a2', ink: '#3a3014', label: 'Butter' },
  rose: { bg: '#f1c1bc', ink: '#47201d', label: 'Rose' },
  sky: { bg: '#b9d6f2', ink: '#142b43', label: 'Himmel' },
  mint: { bg: '#bce4c7', ink: '#15371f', label: 'Minze' },
  lavender: { bg: '#d5c6f1', ink: '#2a1d48', label: 'Lavendel' },
  paper: { bg: '#f2eee4', ink: '#2a261e', label: 'Papier' },
  tangerine: { bg: '#f3c293', ink: '#442610', label: 'Mandarine' },
};

export const NOTE_COLOR_KEYS = Object.keys(NOTE_COLORS) as NoteColor[];
