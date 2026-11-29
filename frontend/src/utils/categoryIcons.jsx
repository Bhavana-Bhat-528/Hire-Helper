import {
  Wrench,
  Zap,
  Sparkles,
  BookOpen,
  Package,
  Palette,
  Hammer,
  PaintBucket,
  Home,
  LayoutGrid,
} from 'lucide-react';

export const CATEGORY_ICON_MAP = {
  Plumbing: Wrench,
  Electrical: Zap,
  Cleaning: Sparkles,
  Tutoring: BookOpen,
  Delivery: Package,
  Design: Palette,
  Carpentry: Hammer,
  Painting: PaintBucket,
  'Home Repair': Home,
  Other: LayoutGrid,
};

export function CategoryIcon({ category, size = 16, strokeWidth = 1.75, className = '' }) {
  const IconComponent = CATEGORY_ICON_MAP[category] || LayoutGrid;
  return <IconComponent size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}
