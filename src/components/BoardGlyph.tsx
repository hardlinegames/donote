import {
  BookOpen,
  Box,
  Camera,
  Compass,
  Crown,
  Dices,
  Feather,
  Flag,
  Gamepad2,
  Gem,
  Ghost,
  Heart,
  Layers,
  Leaf,
  Lightbulb,
  Map,
  Moon,
  Music,
  Palette,
  Puzzle,
  Rocket,
  ScrollText,
  Sparkles,
  Star,
  Sword,
  Target,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { BoardIcon } from '../lib/types';

export const BOARD_ICON_COMPONENTS: Record<BoardIcon, LucideIcon> = {
  sparkles: Sparkles,
  gamepad: Gamepad2,
  map: Map,
  wrench: Wrench,
  palette: Palette,
  scroll: ScrollText,
  compass: Compass,
  flag: Flag,
  layers: Layers,
  moon: Moon,
  rocket: Rocket,
  sword: Sword,
  crown: Crown,
  dice: Dices,
  book: BookOpen,
  music: Music,
  camera: Camera,
  heart: Heart,
  star: Star,
  leaf: Leaf,
  feather: Feather,
  box: Box,
  target: Target,
  bolt: Zap,
  puzzle: Puzzle,
  ghost: Ghost,
  gem: Gem,
  bulb: Lightbulb,
};

export const CUSTOM_ICON_SIZE = 12;

export function emptyCustomIcon(): string[] {
  return Array.from({ length: CUSTOM_ICON_SIZE }, () => '0'.repeat(CUSTOM_ICON_SIZE));
}

export function isValidCustomIcon(rows: unknown): rows is string[] {
  return (
    Array.isArray(rows) &&
    rows.length === CUSTOM_ICON_SIZE &&
    rows.every((row) => typeof row === 'string' && row.length === CUSTOM_ICON_SIZE && /^[01]+$/.test(row))
  );
}

export function CustomPixelIcon({ rows, size = 16 }: { rows: string[]; size?: number }) {
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < CUSTOM_ICON_SIZE; y += 1) {
    for (let x = 0; x < CUSTOM_ICON_SIZE; x += 1) {
      if (rows[y]?.[x] === '1') cells.push({ x, y });
    }
  }
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" focusable="false" shapeRendering="crispEdges">
      {cells.map((cell) => (
        <rect key={`${cell.x}-${cell.y}`} x={cell.x} y={cell.y} width="1" height="1" fill="currentColor" />
      ))}
    </svg>
  );
}

export function BoardGlyph({
  icon,
  customIcon,
  size = 16,
  strokeWidth = 1.8,
}: {
  icon: BoardIcon;
  customIcon?: string[] | null;
  size?: number;
  strokeWidth?: number;
}) {
  if (isValidCustomIcon(customIcon) && customIcon.some((row) => row.includes('1'))) {
    return <CustomPixelIcon rows={customIcon} size={size} />;
  }
  const Icon = BOARD_ICON_COMPONENTS[icon] ?? Sparkles;
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
}
