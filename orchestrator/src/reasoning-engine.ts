// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — 3-Layer Reasoning Engine
// Cache (FREE) → Ollama (FREE) → MiniMax ($10 cap)
// The brain that powers every agent — ~80% of calls cost $0
// ═══════════════════════════════════════════════════════════════════════════

import { config } from './config.js';
import { BudgetTracker } from './budget-tracker.js';
import { SelectorCache } from './selector-cache.js';
import type { ReasoningRequest, ReasoningTrace, ReasoningLayer } from './types.js';

const OLLAMA_CONFIDENCE_THRESHOLD = 0.75;

export class ReasoningEngine {
  private budget: BudgetTracker;
  private cache: SelectorCache;

  constructor(budget?: BudgetTracker, cache?: SelectorCache) {
    this.budget = budget ?? new BudgetTracker();
    this.cache = cache ?? new SelectorCache();
  }

  /** Main entry point — routes through 3 layers automatically */
  async reason(request: ReasoningRequest): Promise<ReasoningTrace> {
    const start = Date.now();

    // ── Layer 1: Cache (FREE) ───────────────────────────────────────
    const cached = this.cache.get(request.type, request.prompt);
    if (cached) {
      return {
        layer: 'cache',
        prompt: request.prompt,
        response: cached.value,
        confidence: cached.confidence,
        latencyMs: Date.now() - start,
        cost: 0,
        cached: true,
      };
    }

    // ── Layer 2: Ollama (FREE, local) ───────────────────────────────
    try {
      const ollamaResult = await this.callOllama(request);
      if (ollamaResult.confidence >= OLLAMA_CONFIDENCE_THRESHOLD) {
        // Cache the result for future use
        this.cache.set(
          request.type,
          request.prompt,
          ollamaResult.response,
          ollamaResult.confidence,
          'ollama'
        );
        return {
          ...ollamaResult,
          latencyMs: Date.now() - start,
          cached: false,
        };
      }
      // Confidence too low — fall through to MiniMax
      console.log(
        `[Reasoning] Ollama confidence ${ollamaResult.confidence.toFixed(2)} < ${OLLAMA_CONFIDENCE_THRESHOLD}, escalating to MiniMax`
      );
    } catch (err) {
      console.warn('[Reasoning] Ollama unavailable, falling back to MiniMax:', (err as Error).message);
    }

    // ── Layer 3: MiniMax (PAID — budget-gated) ──────────────────────
    try {
      this.budget.check();
      const minimaxResult = await this.callMiniMax(request);
      this.budget.record(minimaxResult.cost, 'minimax');
      // Cache the paid result so we never pay twice
      this.cache.set(
        request.type,
        request.prompt,
        minimaxResult.response,
        minimaxResult.confidence,
        'minimax'
      );
      return {
        ...minimaxResult,
        latencyMs: Date.now() - start,
        cached: false,
      };
    } catch (err) {
      // If MiniMax also fails, return a structured error
      return {
        layer: 'minimax',
        prompt: request.prompt,
        response: `[ERROR] All reasoning layers failed: ${(err as Error).message}`,
        confidence: 0,
        latencyMs: Date.now() - start,
        cost: 0,
        cached: false,
      };
    }
  }

  /** Get budget state */
  getBudgetState() {
    return this.budget.getState();
  }

  /** Get cache stats */
  getCacheStats() {
    return this.cache.getStats();
  }

  // ── Ollama Provider ───────────────────────────────────────────────

  private async callOllama(request: ReasoningRequest): Promise<ReasoningTrace> {
    const systemPrompt = request.systemPrompt ?? this.defaultSystemPrompt(request.type);
    const fullPrompt = `${systemPrompt}\n\n${request.prompt}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.ollamaTimeoutMs);

    try {
      const response = await fetch(`${config.ollamaHost}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: config.ollamaModel,
          prompt: fullPrompt,
          stream: false,
          options: {
            temperature: request.temperature ?? 0.3,
            num_predict: request.maxTokens ?? 2048,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Ollama HTTP ${response.status}: ${await response.text()}`);
      }

      const data = (await response.json()) as { response: string; eval_count?: number };
      const confidence = this.estimateConfidence(data.response, request.type);

      return {
        layer: 'ollama',
        prompt: request.prompt,
        response: data.response.trim(),
        confidence,
        latencyMs: 0, // filled by caller
        cost: 0, // Ollama is free
        cached: false,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  // ── MiniMax Provider ──────────────────────────────────────────────

  private async callMiniMax(request: ReasoningRequest): Promise<ReasoningTrace> {
    if (!config.minimaxApiKey || config.minimaxApiKey === 'your_minimax_api_key_here') {
      throw new Error('MiniMax API key not configured — set MINIMAX_API_KEY in .env');
    }

    const systemPrompt = request.systemPrompt ?? this.defaultSystemPrompt(request.type);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), config.minimaxTimeoutMs);

    try {
      const response = await fetch(`${config.minimaxBaseUrl}/text/chatcompletion_v2`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.minimaxApiKey}`,
        },
        body: JSON.stringify({
          model: 'MiniMax-Text-01',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: request.prompt },
          ],
          temperature: request.temperature ?? 0.3,
          max_tokens: request.maxTokens ?? 2048,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`MiniMax HTTP ${response.status}: ${await response.text()}`);
      }

      const data = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
        usage?: { total_tokens: number };
      };

      const text = data.choices?.[0]?.message?.content ?? '';
      const tokens = data.usage?.total_tokens ?? text.length / 4;
      const cost = (tokens / 1_000_000) * 1.0; // ~$1/M tokens estimate

      return {
        layer: 'minimax',
        prompt: request.prompt,
        response: text.trim(),
        confidence: 0.95, // MiniMax is the authority layer
        latencyMs: 0,
        cost: Math.max(cost, config.budgetPerCallUsd),
        cached: false,
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────

  private estimateConfidence(response: string, type: string): number {
    if (!response || response.length < 10) return 0.1;

    let score = 0.5;

    // JSON output is usually higher quality
    if (response.includes('{') && response.includes('}')) score += 0.15;

    // Longer responses with structure suggest better reasoning
    if (response.length > 100) score += 0.1;
    if (response.includes('\n')) score += 0.05;

    // Type-specific signals
    if (type === 'select' && (response.includes('id') || response.includes('xpath'))) score += 0.15;
    if (type === 'plan' && response.includes('step')) score += 0.1;
    if (type === 'validate' && (response.includes('pass') || response.includes('fail'))) score += 0.1;

    return Math.min(score, 1.0);
  }

  private defaultSystemPrompt(type: string): string {
    const prompts: Record<string, string> = {
      plan: `You are an expert test planner. Given a scenario description, generate a structured test plan as JSON with steps, expected outcomes, and required UI selectors. Be specific and actionable.`,
      select: `You are a UI automation expert. Given a natural language description of a UI element, return the best selector strategy and value. Respond with JSON: {"strategy": "accessibility_id|xpath|css|id", "value": "...", "confidence": 0.0-1.0}`,
      validate: `You are a test validation expert. Compare expected vs actual results and determine if the test step passed or failed. On failure, provide diagnosis and suggestions. Respond with JSON.`,
      analyze: `You are a code analysis expert. Analyze the given code or scenario and provide structured insights.`,
      report: `You are a test reporting expert. Summarize test results into a clear, actionable report.`,
    };
    return prompts[type] ?? 'You are a helpful AI assistant. Respond concisely and accurately.';
  }
}
