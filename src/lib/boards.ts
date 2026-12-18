import type { Board, BoardItem } from './types';
import { exportTextFile, pickTextFile, readImageBase64, importImageBase64 } from './storage';

const FORMAT = 'donote-board';
const EXPORT_VERSION = 1;

interface ExportedAsset {
  name: string;
  data: string;
}

interface ExportedBoardFile {
  format: typeof FORMAT;
  version: number;
  exportedAt: string;
  board: Board;
  assets: Record<string, ExportedAsset>;
}

/** Serializes a board plus every referenced image (full resolution) into one JSON file. */
export async function exportBoard(board: Board): Promise<boolean> {
  const assets: Record<string, ExportedAsset> = {};
  for (const item of board.items) {
    if (item.type !== 'image' || assets[item.assetKey]) continue;
    const data = await readImageBase64(item.assetKey);
    if (data) assets[item.assetKey] = { name: item.name, data };
  }
  const payload: ExportedBoardFile = {
    format: FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    board,
    assets,
  };
  const safeName = (board.title || 'board')
    .replace(/[^\p{L}\p{N}\-_ ]/gu, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60) || 'board';
  const content = JSON.stringify(payload, null, 2);
  return exportTextFile(`${safeName}.donote.json`, content);
}

export type ImportBoardResult =
  | { ok: true; board: Omit<Board, 'id' | 'createdAt' | 'updatedAt'> }
  | { ok: false; error: 'cancelled' | 'invalid' };

/** Reads a board file, restores its images as media files and returns a ready-to-add board. */
export async function importBoardFile(): Promise<ImportBoardResult> {
  const file = await pickTextFile('.donote.json,application/json');
  if (!file) return { ok: false, error: 'cancelled' };
  let parsed: unknown;
  try {
    parsed = JSON.parse(file.content);
  } catch {
    return { ok: false, error: 'invalid' };
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'invalid' };
  const data = parsed as Partial<ExportedBoardFile>;
  if (data.format !== FORMAT || !data.board || !Array.isArray(data.board.items)) {
    return { ok: false, error: 'invalid' };
  }
  const assets = data.assets && typeof data.assets === 'object' ? data.assets : {};
  const keyMap = new Map<string, string>();
  for (const [oldKey, asset] of Object.entries(assets)) {
    if (!asset || typeof asset.data !== 'string') continue;
    try {
      const imported = await importImageBase64(asset.data, asset.name || 'image.png');
      if (imported) keyMap.set(oldKey, imported.key);
    } catch (error) {
      console.error('Bild aus Board-Datei konnte nicht importiert werden:', error);
    }
  }
  const items: BoardItem[] = data.board.items.map((item) =>
    item.type === 'image' ? { ...item, assetKey: keyMap.get(item.assetKey) ?? item.assetKey } : item,
  );
  const board = data.board;
  return {
    ok: true,
    board: {
      title: typeof board.title === 'string' ? board.title : 'Import',
      description: typeof board.description === 'string' ? board.description : '',
      icon: board.icon ?? 'sparkles',
      tint: board.tint ?? 'indigo',
      customIcon: board.customIcon ?? null,
      canvas: board.canvas,
      items,
      connections: Array.isArray(board.connections) ? board.connections : [],
      viewport: { x: 54, y: 26, zoom: 0.8 },
      needsFit: true,
    },
  };
}
