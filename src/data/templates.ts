import type {
  Board,
  BoardIcon,
  BoardTint,
  BoardItem,
  ChecklistItem,
  Connection,
  NoteColor,
  NoteItem,
  TextItem,
  TextStyle,
  Viewport,
} from '../lib/types';
import { uid } from '../lib/format';

export type TemplateId = 'blank' | 'concept' | 'level' | 'mechanic' | 'sprint';

export interface TemplateDef {
  id: TemplateId;
  name: string;
  description: string;
  icon: BoardIcon;
  tint: BoardTint;
  build: () => TemplateContent;
}

interface TemplateContent {
  items: BoardItem[];
  connections: Connection[];
  viewport: Viewport;
}

function builder() {
  const items: BoardItem[] = [];
  const connections: Connection[] = [];
  const createdAt = Date.now();
  let z = 1;

  return {
    items,
    connections,
    text(x: number, y: number, width: number, height: number, style: TextStyle, textValue: string): TextItem {
      const item: TextItem = { id: uid(), type: 'text', x, y, width, height, z: z++, createdAt, text: textValue, style };
      items.push(item);
      return item;
    },
    note(
      x: number,
      y: number,
      width: number,
      height: number,
      title: string,
      textValue: string,
      color: NoteColor,
    ): NoteItem {
      const item: NoteItem = { id: uid(), type: 'note', x, y, width, height, z: z++, createdAt, title, text: textValue, color };
      items.push(item);
      return item;
    },
    checklist(x: number, y: number, width: number, height: number, title: string, entries: string[], color: NoteColor): ChecklistItem {
      const item: ChecklistItem = {
        id: uid(),
        type: 'checklist',
        x,
        y,
        width,
        height,
        z: z++,
        createdAt,
        title,
        color,
        entries: entries.map((textValue) => ({ id: uid(), text: textValue, done: false })),
      };
      items.push(item);
      return item;
    },
    connect(from: BoardItem, to: BoardItem): void {
      connections.push({ id: uid(), from: from.id, to: to.id });
    },
  };
}

const STANDARD_VIEWPORT: Viewport = { x: 54, y: 26, zoom: 0.8 };

export const TEMPLATES: TemplateDef[] = [
  {
    id: 'blank',
    name: 'Leeres Board',
    description: 'Freie Fläche für alles, was du im Kopf hast.',
    icon: 'sparkles',
    tint: 'indigo',
    build: () => ({ items: [], connections: [], viewport: { x: 0, y: 0, zoom: 1 } }),
  },
  {
    id: 'concept',
    name: 'Spielkonzept',
    description: 'Pitch, Spielpfeiler, Zielgefühl und nächste Schritte an einem Ort.',
    icon: 'gamepad',
    tint: 'teal',
    build: () => {
      const b = builder();
      const heading = b.text(70, 46, 800, 100, 'heading', 'Mein Spiel in einem Satz');
      const pitch = b.note(70, 192, 360, 256, 'Elevator Pitch', '', 'rose');
      const pillars = b.checklist(
        490,
        192,
        330,
        278,
        'Spielpfeiler',
        ['Kernfantasie', 'Besonderheit', 'Was es NICHT ist'],
        'sky',
      );
      const feeling = b.note(880, 192, 330, 232, 'Zielgefühl', '', 'mint');
      const questions = b.checklist(
        70,
        512,
        360,
        250,
        'Offene Fragen',
        ['Was passiert, wenn …?', 'Wie fühlt sich der erste Moment an?'],
        'butter',
      );
      const next = b.checklist(490, 532, 330, 230, 'Nächste Schritte', ['Prototyp bauen', 'In 30 Sekunden testen'], 'lavender');
      const ref = b.note(
        880,
        486,
        330,
        232,
        'Referenzen & Gefühl',
        'Welche Spiele, Filme, Bücher oder Orte fühlen sich ähnlich an? Was genau davon willst du einfangen?',
        'tangerine',
      );
      b.connect(heading, pitch);
      b.connect(pitch, pillars);
      b.connect(pitch, feeling);
      b.connect(feeling, ref);
      b.connect(pillars, questions);
      b.connect(pillars, next);
      return { items: b.items, connections: b.connections, viewport: STANDARD_VIEWPORT };
    },
  },
  {
    id: 'level',
    name: 'Level-Konzept',
    description: 'Ziel, Beats, Atmosphäre und mögliche Stolpersteine für einen Ort.',
    icon: 'map',
    tint: 'lime',
    build: () => {
      const b = builder();
      const heading = b.text(70, 46, 800, 100, 'heading', 'Level: Neuer Ort');
      const goal = b.note(70, 186, 350, 218, 'Ziel des Levels', '', 'sky');
      const beats = b.checklist(
        480,
        186,
        330,
        328,
        'Beats & Momente',
        ['Einstieg', 'Erster Aha-Moment', 'Herausforderung', 'Belohnung', 'Ausklang'],
        'rose',
      );
      const progress = b.checklist(
        880,
        186,
        330,
        258,
        'Woran erkennst du Fortschritt?',
        ['Neue Abkürzung', 'Neue Fähigkeit', 'Neuer Blick auf den Ort'],
        'butter',
      );
      const atmosphere = b.note(70, 450, 350, 232, 'Raum & Atmosphäre', '', 'mint');
      const puzzle = b.note(480, 558, 330, 196, 'Rätsel / Mechanik-Idee', '', 'lavender');
      const friction = b.note(
        880,
        488,
        330,
        230,
        'Stolperstein',
        'Was könnte hier frustrieren? Und wie nimmst du den Frust, ohne die Spannung zu verlieren?',
        'tangerine',
      );
      b.connect(heading, goal);
      b.connect(goal, beats);
      b.connect(beats, progress);
      b.connect(goal, atmosphere);
      b.connect(beats, puzzle);
      b.connect(atmosphere, friction);
      return { items: b.items, connections: b.connections, viewport: STANDARD_VIEWPORT };
    },
  },
  {
    id: 'mechanic',
    name: 'Mechanik-Labor',
    description: 'Eine Kernmechanik verstehen, testen und weiterspinnen.',
    icon: 'wrench',
    tint: 'coral',
    build: () => {
      const b = builder();
      const heading = b.text(70, 46, 800, 100, 'heading', 'Mechanik: Noch namenlos');
      const how = b.note(70, 186, 380, 228, 'So funktioniert es', '', 'sky');
      const tests = b.checklist(
        500,
        186,
        350,
        306,
        'Testfragen',
        ['Was ist die Kernaktion?', 'Was ist die Belohnung?', 'Was passiert bei Fehlern?', 'Wie fühlt sich die Steuerung an?'],
        'rose',
      );
      const why = b.note(900, 186, 310, 228, 'Warum macht es Spaß?', '', 'butter');
      const variations = b.note(70, 452, 380, 222, 'Variationen & Twists', '', 'lavender');
      const prototype = b.note(500, 536, 350, 196, 'Prototyp-Idee', '', 'mint');
      b.connect(heading, how);
      b.connect(how, tests);
      b.connect(how, why);
      b.connect(how, variations);
      b.connect(tests, prototype);
      return { items: b.items, connections: b.connections, viewport: STANDARD_VIEWPORT };
    },
  },
  {
    id: 'sprint',
    name: 'Ideen-Sprint',
    description: 'Fünf schnelle Entwürfe in zehn Minuten – ohne Bewertung.',
    icon: 'sparkles',
    tint: 'amber',
    build: () => {
      const b = builder();
      const heading = b.text(70, 46, 800, 100, 'heading', 'Ideen-Sprint: 5 Ideen in 10 Minuten');
      const rules = b.checklist(
        1000,
        186,
        270,
        282,
        'Regeln',
        ['Keine Idee bewerten', 'Alles aufschreiben', 'Mutig kombinieren', 'Am Ende eine wählen'],
        'mint',
      );
      const ideas = [
        b.note(70, 186, 280, 200, 'Idee 01', '', 'rose'),
        b.note(380, 186, 280, 200, 'Idee 02', '', 'sky'),
        b.note(690, 186, 280, 200, 'Idee 03', '', 'butter'),
        b.note(70, 430, 280, 200, 'Idee 04', '', 'lavender'),
        b.note(380, 430, 280, 200, 'Idee 05', '', 'tangerine'),
      ];
      const wildcard = b.note(
        690,
        430,
        280,
        200,
        'Wildcard',
        'Was wäre, wenn die Idee das Gegenteil wäre? Oder doppelt so groß? Oder nur halb so lang?',
        'paper',
      );
      b.connect(heading, ideas[0]);
      b.connect(rules, ideas[0]);
      b.connect(ideas[2], wildcard);
      return { items: b.items, connections: b.connections, viewport: { x: 34, y: 24, zoom: 0.78 } };
    },
  },
];

export const TEMPLATE_MAP: Record<TemplateId, TemplateDef> = TEMPLATES.reduce(
  (map, template) => ({ ...map, [template.id]: template }),
  {} as Record<TemplateId, TemplateDef>,
);

export function createBoardFromTemplate(templateId: TemplateId, title: string): Board {
  const template = TEMPLATE_MAP[templateId] ?? TEMPLATE_MAP.blank;
  const content = template.build();
  const now = Date.now();
  return {
    id: uid(),
    title: title.trim() || template.name,
    description: template.description,
    icon: template.icon,
    tint: template.tint,
    items: content.items,
    connections: content.connections,
    viewport: content.viewport,
    needsFit: true,
    createdAt: now,
    updatedAt: now,
  };
}
