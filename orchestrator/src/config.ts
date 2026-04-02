// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Centralized Configuration
// All env vars resolved in one place — no scattered process.env reads
// ═══════════════════════════════════════════════════════════════════════════

import { readFileSync } from 'fs';
import { resolve } from 'path';

function loadEnvFile(): void {
  try {
    const envPath = resolve(process.cwd(), '.env');
    const content = readFileSync(envPath, 'utf-8');
    for (const line of content.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIndex = trimmed.indexOf('=');
      if (eqIndex === -1) continue;
      const key = trimmed.slice(0, eqIndex).trim();
      const value = trimmed.slice(eqIndex + 1).trim();
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  } catch {
    // .env file is optional
  }
}

loadEnvFile();

function env(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

function envNum(key: string, fallback: number): number {
  const raw = process.env[key];
  return raw ? Number(raw) : fallback;
}

export const config = {
  // Server
  port: envNum('PORT', 3737),
  host: env('HOST', '0.0.0.0'),

  // Ollama (Layer 2 — FREE)
  ollamaHost: env('OLLAMA_HOST', 'http://localhost:11434'),
  ollamaModel: env('OLLAMA_MODEL', 'llama3.2'),

  // MiniMax (Layer 3 — PAID)
  minimaxApiKey: env('MINIMAX_API_KEY', ''),
  minimaxBaseUrl: env('MINIMAX_BASE_URL', 'https://api.minimax.chat/v1'),

  // Budget
  budgetTotalUsd: envNum('BUDGET_TOTAL_USD', 10.0),
  budgetPerCallUsd: envNum('BUDGET_PER_CALL_USD', 0.002),

  // Appium
  appiumHost: env('APPIUM_HOST', 'http://localhost:4723'),

  // Redis
  redisUrl: env('REDIS_URL', 'redis://localhost:6379'),

  // Timeouts
  agentTimeoutMs: envNum('AGENT_TIMEOUT_MS', 30_000),
  ollamaTimeoutMs: envNum('OLLAMA_TIMEOUT_MS', 60_000),
  minimaxTimeoutMs: envNum('MINIMAX_TIMEOUT_MS', 15_000),

  // Logging
  logLevel: env('LOG_LEVEL', 'info'),

  // Paths
  cacheDir: env('CACHE_DIR', './cache'),
  selectorCachePath: env('SELECTOR_CACHE_PATH', './cache/selectors.json'),
  budgetPath: env('BUDGET_PATH', './cache/budget.json'),
} as const;

export type Config = typeof config;
