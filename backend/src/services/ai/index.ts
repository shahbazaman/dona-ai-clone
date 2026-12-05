import { env } from '../../config/env.js';
import { GeminiProvider } from './geminiClient.js';
import { MockProvider } from './mockProvider.js';
import type { AiProvider } from './provider.js';

let p: AiProvider | undefined;
export function aiProvider(): AiProvider {
  return (p ??= env().AI_MODE === 'gemini' ? new GeminiProvider() : new MockProvider());
}
export function setAiProviderForTests(x: AiProvider | undefined) { p = x; }
export const isMockAi = () => env().AI_MODE === 'mock';
export function estimateCostUsd(u: { inputTokens?: number; outputTokens?: number }): number | undefined {
  const { AI_COST_INPUT_PER_MTOK: i, AI_COST_OUTPUT_PER_MTOK: o } = env();
  if (!i && !o) return undefined; // rates not configured: report unknown instead of inventing a number
  return ((u.inputTokens ?? 0) * i + (u.outputTokens ?? 0) * o) / 1_000_000;
}
