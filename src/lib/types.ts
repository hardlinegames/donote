export type ThemeId = 'midnight' | 'paper' | 'mist' | 'forest' | 'ember';
export type CanvasPattern = 'dots' | 'grid' | 'lines' | 'plain';
export type FontChoice = 'sans' | 'serif' | 'mono';
export type Density = 'comfortable' | 'compact';

export interface Settings {
  theme: ThemeId;
  accent: string | null;
  pattern: CanvasPattern;
  corners: number;
  density: Density;
  font: FontChoice;
  fontScale: number;
  reduceMotion: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'midnight',
  accent: null,
  pattern: 'dots',
  corners: 18,
  density: 'comfortable',
  font: 'sans',
  fontScale: 1,
  reduceMotion: false,
};

export type BoardIcon =
  | 'sparkles'
  | 'gamepad'
  | 'map'
  | 'wrench'
  | 'palette'
  | 'scroll'
  | 'compass'
  | 'flag'
  | 'layers'
  | 'moon';

export type BoardTint =
  | 'indigo'
  | 'teal'
  | 'coral'
  | 'amber'
  | 'rose'
  | 'lime'
  | 'violet'
  | 'slate';

export type NoteColor =
  | 'butter'
  | 'rose'
  | 'sky'
  | 'mint'
  | 'lavender'
  | 'paper'
  | 'tangerine';

export interface BaseItem {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  createdAt: number;
}

export interface NoteItem extends BaseItem {
  type: 'note';
  title: string;
  text: string;
  color: NoteColor;
}

export type TextStyle = 'heading' | 'subheading' | 'body' | 'quote';

export interface TextItem extends BaseItem {
  type: 'text';
  text: string;
  style: TextStyle;
}

export interface ImageItem extends BaseItem {
  type: 'image';
  assetKey: string;
  name: string;
  naturalWidth: number;
  naturalHeight: number;
  bytes: number;
  caption: string;
  fit: 'cover' | 'contain';
}

export interface CheckEntry {
  id: string;
  text: string;
  done: boolean;
}

export interface ChecklistItem extends BaseItem {
  type: 'checklist';
  title: string;
  color: NoteColor;
  entries: CheckEntry[];
}

export type BoardItem = NoteItem | TextItem | ImageItem | ChecklistItem;
export type ItemType = BoardItem['type'];

export interface Connection {
  id: string;
  from: string;
  to: string;
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

export interface Board {
  id: string;
  title: string;
  description: string;
  icon: BoardIcon;
  tint: BoardTint;
  items: BoardItem[];
  connections: Connection[];
  viewport: Viewport;
  /** Fits the board into view the first time it opens. */
  needsFit?: boolean;
  createdAt: number;
  updatedAt: number;
}

export type SlotCategory = 'genre' | 'world' | 'mechanic' | 'twist' | 'mood' | 'constraint';

export interface GeneratedIdea {
  title: string;
  pitch: string;
  values: Record<SlotCategory, string>;
  slotIds: Record<SlotCategory, string>;
  questions: string[];
}

export interface SavedIdea extends GeneratedIdea {
  id: string;
  createdAt: number;
}

export interface Workspace {
  version: 1;
  id: string;
  name: string;
  boards: Board[];
  ideas: SavedIdea[];
  createdAt: number;
  updatedAt: number;
}

export interface PersistedData {
  version: 1;
  workspace: Workspace;
  settings: Settings;
}

export interface ImportedImage {
  key: string;
  name: string;
  width: number;
  height: number;
  bytes: number;
}

export type View =
  | { name: 'boards' }
  | { name: 'board'; boardId: string }
  | { name: 'ideas' }
  | { name: 'settings' };
