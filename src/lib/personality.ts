import { getCategoryMeta } from '../constants/categories';
import { formatINR } from './format';
import type { AdviceProvider, AdviceRequest, AdviceResponse, Tone, Verdict } from '../types/mom';

function pickVariant(seed: string, variants: string[]): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return variants[hash % variants.length] ?? variants[0] ?? '';
}

function buildTemplates(request: AdviceRequest): Record<Tone, Record<Verdict, string[]>> {
  const name = request.merchant.trim() || 'this purchase';
  const amountText = formatINR(request.amount);
  const catLabel = getCategoryMeta(request.category).label.toLowerCase();
  const goal = request.goalName.trim() || 'your savings goal';
  const contextSnippet =
    request.contextMatches.length > 0 && request.reason.trim()
      ? ` Given “${request.reason.trim()}”,`
      : '';

  if (!request.discretionary && request.verdict === 'good') {
    return {
      gentle: {
        good: [
          `This looks sensible, beta. ${amountText} for ${name} is an essential expense that fits your plan. Take care!`,
          `No worries on this one — ${name} (${amountText}) supports your everyday needs and sits comfortably in your budget.`,
        ],
        caution: [],
        risk: [],
      },
      balanced: {
        good: [
          `Looks practical, beta. ${amountText} at ${name} covers an essential need without straining your plan.`,
          `All clear from me — essentials like ${catLabel} come first, and ${amountText} fits your recorded budget.`,
        ],
        caution: [],
        risk: [],
      },
      strict: {
        good: [
          `Practical expense. ${amountText} for ${name} fits your recorded budget. Just double-check the bill before paying.`,
          `Reasonable spend on ${catLabel}. Go ahead if the amount and timing look right.`,
        ],
        caution: [],
        risk: [],
      },
    };
  }

  return {
    gentle: {
      good: [
        `This one seems okay, beta.${contextSnippet} ${amountText} at ${name} fits comfortably in your current plan.`,
        `Looks fine to me, beta. ${amountText} for ${name} doesn't raise any strong concern in what you've logged.`,
      ],
      caution: [
        `A small pause, beta.${contextSnippet} ${name} (${amountText}) might be fine — just check if it matters more than ${goal}.`,
        `No pressure at all, beta. Take a quick breath and ask if ${amountText} at ${name} feels worth it today.`,
      ],
      risk: [
        `Hey beta, shall we pause on ${name}? ${amountText} could help your ${goal.toLowerCase()} goal. No judgment — just sleep on it once.`,
        `I know treats feel nice, beta, though ${amountText} at ${name} is a lot on top of recent spending. Want to wait a few minutes?`,
      ],
    },
    balanced: {
      good: [
        `Looks reasonable, beta.${contextSnippet} ${amountText} at ${name} doesn't raise a big red flag with what I can see.`,
        `Fair enough — ${amountText} for ${name} fits your recorded budget right now. Spend thoughtfully!`,
      ],
      caution: [
        `Hmm, beta.${contextSnippet} Is ${name} worth ${amountText} right now, or could it wait a day?`,
        `Not a hard no — just a reality check. ${amountText} on ${catLabel} deserves one more glance at your ${goal.toLowerCase()} goal.`,
      ],
      risk: [
        `Beta, ${amountText} at ${name}? Let's not tap so quickly. Your ${catLabel} spending deserves a second look today.`,
        `Hold on a minute, beta — between recent spending and your ${goal.toLowerCase()} goal, this ${amountText} order might be worth skipping or trimming.`,
      ],
    },
    strict: {
      good: [
        `Looks acceptable on paper. ${amountText} at ${name} fits your recorded budget. Proceed only if it's genuinely planned.`,
        `No major red flags here. Buy it only if you're happy with the trade-off against ${goal}.`,
      ],
      caution: [
        `Wait 10 minutes before deciding on ${amountText} at ${name}. Make sure you can justify it against ${goal}.`,
        `I'm not blocking anything, just asking directly: do you need ${name} (${amountText}) today, or just right now?`,
      ],
      risk: [
        `Stop and check the numbers. ${amountText} at ${name} puts real pressure on your plan. Do you truly need it today?`,
        `Too many warning signs on this ${amountText} spend at ${name}. Pause, close the cart, and re-check tomorrow.`,
      ],
    },
  };
}

function buildDetail(request: AdviceRequest): string {
  if (request.alreadyBought) {
    if (request.verdict === 'good') {
      return 'Post-purchase reflection logged: based on the details entered, this fits your recorded plan.';
    }
    if (request.verdict === 'caution') {
      return 'Post-purchase reflection: no need to feel bad about it. Note what triggered it so next time feels more intentional.';
    }
    return 'Post-purchase reflection: several pause signals showed up. Treat this as useful feedback for next week rather than guilt.';
  }

  if (request.verdict === 'good') {
    return 'Based on the information entered here, there are no strong warning signs. You always make the final decision.';
  }
  if (request.verdict === 'caution') {
    return 'A few signals suggest pausing briefly. Check whether this aligns with your priorities and savings goal before paying.';
  }
  return 'Multiple signals suggest reconsidering or reducing this purchase. Try waiting 10 minutes before deciding — you remain in control.';
}

export class LocalDeterministicAdviceProvider implements AdviceProvider {
  readonly id = 'local-deterministic' as const;

  generateAdvice(request: AdviceRequest): AdviceResponse {
    const templates = buildTemplates(request);
    const options = templates[request.tone][request.verdict];
    const seed = `${request.merchant}|${request.amount}|${request.category}|${request.verdict}|${request.tone}|${request.reason}`;
    return {
      message: pickVariant(seed, options),
      detail: buildDetail(request),
      provider: this.id,
    };
  }
}

export const defaultAdviceProvider: AdviceProvider = new LocalDeterministicAdviceProvider();

export function getTonePreviewMessage(tone: Tone, goalName: string): string {
  return defaultAdviceProvider.generateAdvice({
    verdict: 'caution',
    score: 52,
    merchant: 'Zepto',
    amount: 400,
    category: 'snacks',
    tone,
    goalName,
    reason: '',
    contextMatches: [],
    alreadyBought: false,
    discretionary: true,
  }).message;
}
