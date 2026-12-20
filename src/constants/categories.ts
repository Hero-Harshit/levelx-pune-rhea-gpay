import type { CategoryId, CategoryMeta } from '../types/mom';

export const CATEGORIES: Record<CategoryId, CategoryMeta> = {
  snacks: {
    id: 'snacks',
    label: 'Snacks & treats',
    shortLabel: 'Snacks',
    discretionary: true,
    description: 'Chips, desserts, cold drinks, and quick treats.',
  },
  food: {
    id: 'food',
    label: 'Food delivery',
    shortLabel: 'Food',
    discretionary: true,
    description: 'Restaurant orders, takeout, and cafes.',
  },
  shopping: {
    id: 'shopping',
    label: 'Shopping',
    shortLabel: 'Shopping',
    discretionary: true,
    description: 'Clothes, gadgets, home items, and online orders.',
  },
  entertainment: {
    id: 'entertainment',
    label: 'Entertainment',
    shortLabel: 'Fun',
    discretionary: true,
    description: 'Movies, games, subscriptions, and outings.',
  },
  groceries: {
    id: 'groceries',
    label: 'Groceries',
    shortLabel: 'Groceries',
    discretionary: false,
    description: 'Daily staples, vegetables, dairy, and pantry items.',
  },
  transport: {
    id: 'transport',
    label: 'Transport',
    shortLabel: 'Transport',
    discretionary: false,
    description: 'Metro, bus, cab, auto, fuel, and commute passes.',
  },
  bills: {
    id: 'bills',
    label: 'Bills & utilities',
    shortLabel: 'Bills',
    discretionary: false,
    description: 'Rent, electricity, mobile recharge, and internet.',
  },
  health: {
    id: 'health',
    label: 'Health & medicine',
    shortLabel: 'Health',
    discretionary: false,
    description: 'Pharmacy, doctor visits, lab tests, and wellness care.',
  },
  education: {
    id: 'education',
    label: 'Education',
    shortLabel: 'Education',
    discretionary: false,
    description: 'Books, courses, exam fees, and study materials.',
  },
  other: {
    id: 'other',
    label: 'Other',
    shortLabel: 'Other',
    discretionary: true,
    description: 'Anything else you want a quick check on.',
  },
};

export const CATEGORY_LIST: CategoryMeta[] = Object.values(CATEGORIES);

export function getCategoryMeta(category: CategoryId): CategoryMeta {
  return CATEGORIES[category] ?? CATEGORIES.other;
}
