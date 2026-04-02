// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Selector Cache
// JSON-based cache that eliminates ~80% of AI calls by remembering
// previously resolved selectors, plans, and validations
// ═══════════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { dirname } from 'path';
import { createHash } from 'crypto';
import { config } from './config.js';

interface CacheEntry {
  value: string;
  confidence: number;
  layer: string;
  createdAt: string;
  hitCount: number;
}

type CacheStore = Record<string, CacheEntry>;

export class SelectorCache {
  private store: CacheStore;
  private filePath: string;
  private stats = { hits: 0, misses: 0 };

  constructor(filePath?: string) {
    this.filePath = filePath ?? config.selectorCachePath;
    this.store = this.load();
  }

  /** Build a deterministic cache key from type + prompt */
  private key(type: string, prompt: string): string {
    const normalized = prompt.toLowerCase().trim().replace(/\s+/g, ' ');
    const hash = createHash('sha256').update(`${type}::${normalized}`).digest('hex').slice(0, 16);
    return `${type}::${hash}`;
  }

  /** Check if a cached response exists */
  get(type: string, prompt: string): { value: string; confidence: number } | null {
    const k = this.key(type, prompt);
    const entry = this.store[k];
    if (entry) {
      entry.hitCount += 1;
      this.stats.hits += 1;
      return { value: entry.value, confidence: entry.confidence };
    }
    this.stats.misses += 1;
    return null;
  }

  /** Store a new entry in the cache */
  set(type: string, prompt: string, value: string, confidence: number, layer: string): void {
    const k = this.key(type, prompt);
    this.store[k] = {
      value,
      confidence,
      layer,
      createdAt: new Date().toISOString(),
      hitCount: 0,
    };
    this.persist();
  }

  /** Get cache stats for dashboard */
  getStats(): { hits: number; misses: number; entries: number; hitRate: string } {
    const total = this.stats.hits + this.stats.misses;
    return {
      hits: this.stats.hits,
      misses: this.stats.misses,
      entries: Object.keys(this.store).length,
      hitRate: total > 0 ? `${((this.stats.hits / total) * 100).toFixed(1)}%` : '0%',
    };
  }

  /** Clear all cached entries */
  clear(): void {
    this.store = {};
    this.stats = { hits: 0, misses: 0 };
    this.persist();
  }

  private load(): CacheStore {
    try {
      return JSON.parse(readFileSync(this.filePath, 'utf-8')) as CacheStore;
    } catch {
      return {};
    }
  }

  private persist(): void {
    try {
      mkdirSync(dirname(this.filePath), { recursive: true });
      writeFileSync(this.filePath, JSON.stringify(this.store, null, 2));
    } catch (err) {
      console.error('[SelectorCache] Failed to persist:', err);
    }
  }
}
