import type {
  Board,
  BoardItem,
  ChecklistItem,
  Connection,
  ImageItem,
  ImportedImage,
  NoteItem,
  TextItem,
  Workspace,
} from './types';
import { importSample } from './storage';
import { createBoardFromTemplate } from '../data/templates';
import { uid } from './format';

export async function createSeedWorkspace(): Promise<Workspace> {
  const now = Date.now();
  const imported = await Promise.all([
    importSample('aurora.jpg', 'Aurora-Tal.jpg'),
    importSample('hanging-gardens.jpg', 'Hängende Gärten.jpg'),
  ]).catch(() => [null, null] as (ImportedImage | null)[]);
  const aurora = imported[0];
  const gardens = imported[1];

  const items: BoardItem[] = [];
  const connections: Connection[] = [];
  let z = 1;
  const stamp = now - 86400000;

  const text = (id: string, x: number, y: number, width: number, height: number, style: TextItem['style'], value: string): TextItem => {
    const item: TextItem = { id, type: 'text', x, y, width, height, z: z++, createdAt: stamp, style, text: value };
    items.push(item);
    return item;
  };
  const note = (
    id: string,
    x: number,
    y: number,
    width: number,
    height: number,
    title: string,
    value: string,
    color: NoteItem['color'],
  ): NoteItem => {
    const item: NoteItem = { id, type: 'note', x, y, width, height, z: z++, createdAt: stamp, title, text: value, color };
    items.push(item);
    return item;
  };
  const checklist = (
    id: string,
    x: number,
    y: number,
    width: number,
    height: number,
    title: string,
    entries: string[],
    color: ChecklistItem['color'],
  ): ChecklistItem => {
    const item: ChecklistItem = {
      id,
      type: 'checklist',
      x,
      y,
      width,
      height,
      z: z++,
      createdAt: stamp,
      title,
      color,
      entries: entries.map((value) => ({ id: uid(), text: value, done: false })),
    };
    items.push(item);
    return item;
  };
  const image = (
    id: string,
    asset: ImportedImage,
    x: number,
    y: number,
    width: number,
    height: number,
    caption: string,
  ): ImageItem => {
    const item: ImageItem = {
      id,
      type: 'image',
      x,
      y,
      width,
      height,
      z: z++,
      createdAt: stamp,
      assetKey: asset.key,
      name: asset.name,
      naturalWidth: asset.width,
      naturalHeight: asset.height,
      bytes: asset.bytes,
      caption,
      fit: 'cover',
    };
    items.push(item);
    return item;
  };
  const connect = (from: BoardItem, to: BoardItem) => {
    connections.push({ id: uid(), from: from.id, to: to.id });
  };

  const heading = text('seed-heading', 70, 42, 760, 112, 'heading', 'Ein Lagerfeuer gegen die Dunkelheit');
  const auroraItem = aurora ? image('seed-aurora', aurora, 70, 190, 540, 320, 'Stimmung: Polarlichter über dem Tal') : null;
  const pitch = note(
    'seed-pitch',
    660,
    190,
    330,
    256,
    'Elevator Pitch',
    'Ein Koop-Erkundungsspiel, in dem du mit deinem Licht ein fremdes Tal zum Leben erweckst – und jede Nacht etwas Dunkles zurückkommt.',
    'rose',
  );
  const pillars = checklist(
    'seed-pillars',
    660,
    484,
    330,
    262,
    'Spielpfeiler',
    ['Licht als Ressource', 'Gemeinsam Lagerfeuer bauen', 'Die Welt reagiert auf Wärme'],
    'sky',
  );
  const gardensItem = gardens
    ? image('seed-gardens', gardens, 1050, 190, 380, 286, 'Die schwebenden Gärten – zweiter Schauplatz')
    : null;
  const fantasy = note(
    'seed-fantasy',
    1050,
    514,
    380,
    232,
    'Kernfantasie',
    'Ich bin klein in einer großen Welt – und mein Licht verändert sie.',
    'mint',
  );
  const question = note(
    'seed-question',
    1480,
    190,
    310,
    232,
    'Offene Frage',
    'Was passiert, wenn das Feuer ausgeht? Vielleicht wird die Welt dann nicht gefährlicher, sondern stiller.',
    'lavender',
  );
  const next = checklist(
    'seed-next',
    1480,
    462,
    310,
    264,
    'Nächste Schritte',
    ['Prototyp: Lichtkreis & Wachstum', 'Tal in Graustufen testen', 'Feuer-Interaktion zeichnen'],
    'butter',
  );
  connect(heading, pitch);
  connect(pitch, pillars);
  connect(pitch, fantasy);
  if (auroraItem) connect(auroraItem, pitch);
  if (gardensItem) connect(gardensItem, fantasy);
  connect(fantasy, next);
  connect(fantasy, question);

  const demoBoard: Board = {
    id: uid(),
    title: 'Aurora-Tal – Spielkonzept',
    description: 'Erkundung, Licht und ein kleines Lagerfeuer in einer großen Nacht.',
    icon: 'gamepad',
    tint: 'teal',
    items,
    connections,
    viewport: { x: 46, y: 22, zoom: 0.6 },
    needsFit: true,
    createdAt: stamp,
    updatedAt: now - 120000,
  };

  const ideasBoard = createBoardFromTemplate('sprint', 'Ideen-Sammlung');
  ideasBoard.description = 'Fünf schnelle Entwürfe und eine Wildcard für den nächsten Sprint.';
  ideasBoard.icon = 'sparkles';
  ideasBoard.tint = 'amber';
  ideasBoard.createdAt = now - 3600000;
  ideasBoard.updatedAt = now - 3600000;

  return {
    version: 1,
    id: uid(),
    name: 'Mein Denkraum',
    boards: [demoBoard, ideasBoard],
    ideas: [],
    createdAt: stamp,
    updatedAt: now - 120000,
  };
}
