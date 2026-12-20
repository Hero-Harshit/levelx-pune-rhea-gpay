import type { CategoryId, NeedType } from '../types/mom';

export interface DemoContact {
  id: string;
  name: string;
  phone: string;
  initials: string;
  color: string;
  category: CategoryId;
  suggestedAmount: number;
  defaultNeed: NeedType;
  sampleNote?: string;
}

export interface DemoBusiness {
  id: string;
  name: string;
  subtitle: string;
  initials: string;
  bg: string;
  color: string;
  category: CategoryId;
  suggestedAmount: number;
  defaultNeed: NeedType;
}

export interface DemoOfferCard {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  cta: string;
  bg: string;
  merchant: string;
  category: CategoryId;
  suggestedAmount: number;
  defaultNeed: NeedType;
}

export const DEMO_PEOPLE: DemoContact[] = [
  { id: 'revan', name: 'Revan', phone: '+91 98000 00101', initials: 'R', color: '#1a73e8', category: 'other', suggestedAmount: 500, defaultNeed: 'unsure', sampleNote: 'Split lunch bill' },
  { id: 'jack', name: 'Jack', phone: '+91 98000 00102', initials: 'J', color: '#5f6368', category: 'food', suggestedAmount: 350, defaultNeed: 'want', sampleNote: 'Weekend cafe split' },
  { id: 'scott', name: 'Scott', phone: '+91 98000 00103', initials: 'S', color: '#0f9d58', category: 'other', suggestedAmount: 250, defaultNeed: 'unsure' },
  { id: 'elly', name: 'Elly', phone: '+91 98000 00104', initials: 'E', color: '#d93025', category: 'entertainment', suggestedAmount: 600, defaultNeed: 'want', sampleNote: 'Movie tickets' },
  { id: 'cally', name: 'Cally', phone: '+91 98000 00105', initials: 'C', color: '#9334e6', category: 'groceries', suggestedAmount: 420, defaultNeed: 'need', sampleNote: 'Flat groceries split' },
  { id: 'marina', name: 'Marina', phone: '+91 98000 00106', initials: 'M', color: '#e37400', category: 'food', suggestedAmount: 300, defaultNeed: 'unsure' },
  { id: 'dory', name: 'Dory', phone: '+91 98000 00107', initials: 'D', color: '#188038', category: 'transport', suggestedAmount: 180, defaultNeed: 'need', sampleNote: 'Cab share' },
  { id: 'hank', name: 'Hank', phone: '+91 98000 00108', initials: 'H', color: '#1967d2', category: 'other', suggestedAmount: 750, defaultNeed: 'unsure' },
  { id: 'kaira', name: 'Kaira', phone: '+91 98000 00109', initials: 'K', color: '#c5221f', category: 'snacks', suggestedAmount: 220, defaultNeed: 'want' },
  { id: 'alex', name: 'Alex', phone: '+91 98000 00110', initials: 'A', color: '#007b83', category: 'education', suggestedAmount: 499, defaultNeed: 'need', sampleNote: 'Shared study notes' },
  { id: 'bunny', name: 'Bunny', phone: '+91 98000 00111', initials: 'B', color: '#681da8', category: 'entertainment', suggestedAmount: 399, defaultNeed: 'want' },
  { id: 'priya', name: 'Priya', phone: '+91 98000 00112', initials: 'P', color: '#b06000', category: 'bills', suggestedAmount: 1200, defaultNeed: 'need', sampleNote: 'Wi-Fi bill share' },
];

export const DEMO_BUSINESSES: DemoBusiness[] = [
  { id: 'zepto', name: 'Zepto', subtitle: 'Snacks & treats', initials: 'Z', bg: '#f3e8ff', color: '#6b21a8', category: 'snacks', suggestedAmount: 400, defaultNeed: 'want' },
  { id: 'zomato', name: 'Zomato', subtitle: 'Food delivery', initials: 'ZM', bg: '#fee2e2', color: '#b91c1c', category: 'food', suggestedAmount: 320, defaultNeed: 'want' },
  { id: 'dmart', name: 'DMart', subtitle: 'Groceries', initials: 'DM', bg: '#dcfce7', color: '#15803d', category: 'groceries', suggestedAmount: 1200, defaultNeed: 'need' },
  { id: 'apollo', name: 'Apollo', subtitle: 'Health & meds', initials: 'AP', bg: '#dbeafe', color: '#1d4ed8', category: 'health', suggestedAmount: 540, defaultNeed: 'need' },
  { id: 'makemytrip', name: 'MakeMyTrip', subtitle: 'Travel booking', initials: 'MM', bg: '#e0f2fe', color: '#0369a1', category: 'transport', suggestedAmount: 1850, defaultNeed: 'unsure' },
  { id: 'redbus', name: 'redBus', subtitle: 'Bus tickets', initials: 'rB', bg: '#ffe4e6', color: '#be123c', category: 'transport', suggestedAmount: 650, defaultNeed: 'need' },
  { id: 'tatasky', name: 'Tata Play', subtitle: 'DTH & bills', initials: 'TP', bg: '#fef3c7', color: '#b45309', category: 'bills', suggestedAmount: 399, defaultNeed: 'need' },
  { id: 'barista', name: 'Barista', subtitle: 'Coffee & snacks', initials: 'BA', bg: '#ffedd5', color: '#c2410c', category: 'snacks', suggestedAmount: 290, defaultNeed: 'want' },
];

export const TRENDING_CARDS: DemoOfferCard[] = [
  {
    id: 'trend-ipo',
    title: 'Smart Savings Spot',
    subtitle: 'Check discretionary orders before you tap',
    badge: 'Featured',
    cta: 'Try ₹400 check',
    bg: 'linear-gradient(135deg, #1b2444 0%, #2d3e73 100%)',
    merchant: 'Zepto',
    category: 'snacks',
    suggestedAmount: 400,
    defaultNeed: 'want',
  },
  {
    id: 'trend-bus',
    title: 'Weekend Bus & Travel',
    subtitle: 'Plan trips cleanly against your goal',
    badge: 'Travel',
    cta: 'Check ₹650',
    bg: 'linear-gradient(135deg, #4b1d2e 0%, #8f2d4b 100%)',
    merchant: 'redBus',
    category: 'transport',
    suggestedAmount: 650,
    defaultNeed: 'unsure',
  },
];

export const DEMO_QR_TARGETS: Array<{
  id: string;
  label: string;
  upiHandle: string;
  merchant: string;
  amount: number;
  category: CategoryId;
  need: NeedType;
}> = [
  {
    id: 'qr-zepto',
    label: 'Zepto Express Counter',
    upiHandle: 'zepto.demo@mompay',
    merchant: 'Zepto',
    amount: 400,
    category: 'snacks',
    need: 'want',
  },
  {
    id: 'qr-cafe',
    label: 'Corner Coffee Stand',
    upiHandle: 'barista.demo@mompay',
    merchant: 'Barista',
    amount: 280,
    category: 'snacks',
    need: 'want',
  },
  {
    id: 'qr-pharmacy',
    label: 'Apollo Pharmacy Desk',
    upiHandle: 'apollo.demo@mompay',
    merchant: 'Apollo Pharmacy',
    amount: 540,
    category: 'health',
    need: 'need',
  },
];
