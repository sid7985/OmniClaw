// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Budget Tracker
// Hard-capped spending with persistent state — never exceed $10
// ═══════════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { config } from './config.js';
import type { BudgetState, ReasoningLayer } from './types.js';

export class BudgetExhaustedError extends Error {
  constructor(spent: number, limit: number) {
    super(`Budget exhausted: $${spent.toFixed(4)} spent of $${limit.toFixed(2)} limit`);
    this.name = 'BudgetExhaustedError';
  }
}

export class BudgetTracker {
  private state: BudgetState;
  private filePath: string;

  constructor(filePath?: string) {
    this.filePath = filePath ?? config.budgetPath;
    this.state = this.load();
  }

  /** Check budget before making an API call — throws if exhausted */
  check(estimatedCost?: number): void {
    const cost = estimatedCost ?? config.budgetPerCallUsd;
    if (this.state.spentUsd + cost > this.state.totalBudgetUsd) {
      throw new BudgetExhaustedError(this.state.spentUsd, this.state.totalBudgetUsd);
    }
  }

  /** Record a spend after a successful API call */
  record(cost: number, layer: ReasoningLayer): void {
    this.state.spentUsd += cost;
    this.state.remainingUsd = this.state.totalBudgetUsd - this.state.spentUsd;
    this.state.callCount += 1;
    this.state.breakdown[layer] = (this.state.breakdown[layer] ?? 0) + cost;
    this.state.lastUpdated = new Date().toISOString();
    this.save();
  }

  /** Get current budget state (for dashboard) */
  getState(): Readonly<BudgetState> {
    return { ...this.state };
  }

  /** Reset budget (for testing or new session) */
  reset(): void {
    this.state = this.defaultState();
    this.save();
  }

  private load(): BudgetState {
    try {
      const raw = readFileSync(this.filePath, 'utf-8');
      return JSON.parse(raw) as BudgetState;
    } catch {
      return this.defaultState();
    }
  }

  private save(): void {
    try {
      mkdirSync(dirname(this.filePath), { recursive: true });
      writeFileSync(this.filePath, JSON.stringify(this.state, null, 2));
    } catch (err) {
      console.error('[BudgetTracker] Failed to persist budget state:', err);
    }
  }

  private defaultState(): BudgetState {
    return {
      totalBudgetUsd: config.budgetTotalUsd,
      spentUsd: 0,
      remainingUsd: config.budgetTotalUsd,
      callCount: 0,
      lastUpdated: new Date().toISOString(),
      breakdown: { cache: 0, ollama: 0, minimax: 0 },
    };
  }
}
