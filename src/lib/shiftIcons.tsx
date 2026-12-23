import React from 'react';
import {
  Activity,
  BedDouble,
  BookOpen,
  Briefcase,
  Clock,
  Coffee,
  Dumbbell,
  Flame,
  GraduationCap,
  Heart,
  Home,
  Moon,
  MoonStar,
  Palmtree,
  PhoneCall,
  Plane,
  Shield,
  Sparkles,
  Star,
  Stethoscope,
  Sun,
  Sunrise,
  Sunset,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { BuiltInShiftType } from './shiftRotaEngine';

export interface ShiftIconOption {
  id: string;
  label: string;
  icon: LucideIcon;
}

export const SHIFT_ICON_NONE = 'none' as const;

export const SHIFT_ICON_OPTIONS: ShiftIconOption[] = [
  { id: 'sun', label: 'Sun', icon: Sun },
  { id: 'sunrise', label: 'Sunrise', icon: Sunrise },
  { id: 'sunset', label: 'Sunset', icon: Sunset },
  { id: 'moon', label: 'Moon', icon: Moon },
  { id: 'moon_star', label: 'Night Sky', icon: MoonStar },
  { id: 'stethoscope', label: 'Medical', icon: Stethoscope },
  { id: 'phone_call', label: 'On-Call', icon: PhoneCall },
  { id: 'activity', label: 'Pulse', icon: Activity },
  { id: 'bed', label: 'Recovery', icon: BedDouble },
  { id: 'coffee', label: 'Break / Off', icon: Coffee },
  { id: 'palmtree', label: 'Holiday', icon: Palmtree },
  { id: 'plane', label: 'Travel', icon: Plane },
  { id: 'briefcase', label: 'Work', icon: Briefcase },
  { id: 'book', label: 'Study', icon: BookOpen },
  { id: 'graduation', label: 'Exam', icon: GraduationCap },
  { id: 'dumbbell', label: 'Training', icon: Dumbbell },
  { id: 'heart', label: 'Personal', icon: Heart },
  { id: 'shield', label: 'Guard', icon: Shield },
  { id: 'zap', label: 'Focus', icon: Zap },
  { id: 'flame', label: 'Intense', icon: Flame },
  { id: 'star', label: 'Highlight', icon: Star },
  { id: 'home', label: 'Home', icon: Home },
  { id: 'sparkles', label: 'Special', icon: Sparkles },
  { id: 'clock', label: 'Timed', icon: Clock },
];

const SHIFT_ICON_MAP = new Map<string, LucideIcon>(
  SHIFT_ICON_OPTIONS.map((opt) => [opt.id, opt.icon])
);

export const VALID_SHIFT_ICON_IDS = new Set<string>([
  SHIFT_ICON_NONE,
  ...SHIFT_ICON_OPTIONS.map((o) => o.id),
]);

export const DEFAULT_BUILT_IN_SHIFT_ICONS: Record<BuiltInShiftType, string> = {
  day: 'sun',
  evening: 'sunset',
  night: 'moon',
  call_24h: 'stethoscope',
  post_call: 'bed',
  off: 'coffee',
  leave: 'plane',
};

export function getShiftIconComponent(iconId?: string | null): LucideIcon | null {
  if (!iconId || iconId === SHIFT_ICON_NONE) return null;
  return SHIFT_ICON_MAP.get(iconId) ?? null;
}

export const ShiftIcon: React.FC<{
  iconId?: string | null;
  className?: string;
  strokeWidth?: number;
}> = ({ iconId, className = 'w-3.5 h-3.5', strokeWidth = 2.2 }) => {
  const Icon = getShiftIconComponent(iconId);
  if (!Icon) return null;
  return <Icon className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
};
