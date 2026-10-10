'use client';

import {
  Smartphone, Laptop, Bike, Plane, Gift, Car, House, GraduationCap, Gamepad2, Camera, Headphones,
  Watch, Music, Target, PiggyBank, Gem,
} from 'lucide-react';
import { getCategory } from '@/lib/categories';

const GOAL_ICON_MAP = {
  Smartphone, Laptop, Bike, Plane, Gift, Car, House, GraduationCap, Gamepad2, Camera, Headphones, Watch, Music, Target, PiggyBank, Gem,
};

export function goalIconComponent(name) {
  return GOAL_ICON_MAP[name] || Target;
}

export function CategoryIcon({ category, size = 40 }) {
  const c = getCategory(category);
  const Icon = c.icon;
  return (
    <span className="cat-icon" style={{ '--c': c.color, width: size, height: size }} aria-hidden="true">
      <Icon size={Math.round(size * 0.48)} />
    </span>
  );
}

export function CategoryDot({ category, color }) {
  return <span className="cat-dot" style={{ background: color || getCategory(category).color }} aria-hidden="true" />;
}

export function GoalVisual({ goal, size = 56 }) {
  if (goal.image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="goal-visual goal-image" src={goal.image} alt="" style={{ width: size, height: size }} />;
  }
  const Icon = goalIconComponent(goal.icon);
  return (
    <span className={`goal-visual goal-color-${goal.color}`} style={{ width: size, height: size }} aria-hidden="true">
      <Icon size={Math.round(size * 0.46)} />
    </span>
  );
}
