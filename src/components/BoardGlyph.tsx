import {
  Compass,
  Flag,
  Gamepad2,
  Layers,
  Map,
  Moon,
  Palette,
  ScrollText,
  Sparkles,
  Wrench,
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
};

export function BoardGlyph({ icon, size = 16, strokeWidth = 1.8 }: { icon: BoardIcon; size?: number; strokeWidth?: number }) {
  const Icon = BOARD_ICON_COMPONENTS[icon] ?? Sparkles;
  return <Icon size={size} strokeWidth={strokeWidth} aria-hidden="true" />;
}
