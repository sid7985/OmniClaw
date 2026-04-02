// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Redis Message Bus
// High-performance inter-agent communication using Redis pub/sub
// Provides robust, cross-process isolation.
// ═══════════════════════════════════════════════════════════════════════════

import Redis from 'ioredis';
import { EventEmitter } from 'events';
import { config } from './config.js';
import type { BusMessage, AgentType } from './types.js';

type MessageHandler<T = unknown> = (message: BusMessage<T>) => void | Promise<void>;

const CHANNELS = [
  'planner:done',
  'selector:done',
  'executor:done',
  'validator:done',
  'reporter:done',
  'workflow:start',
  'workflow:complete',
  'workflow:error',
  'budget:warning',
  'budget:exhausted',
] as const;

export type Channel = (typeof CHANNELS)[number];

export class MessageBus {
  private pub: Redis;
  private sub: Redis;
  private emitter: EventEmitter;
  private history: BusMessage[] = [];
  private maxHistory = 1000;

  constructor(redisUrl?: string) {
    const url = redisUrl ?? config.redisUrl;
    this.pub = new Redis(url);
    this.sub = new Redis(url);
    this.emitter = new EventEmitter();
    this.emitter.setMaxListeners(50);

    // Setup Redis subscriber
    this.sub.on('message', (channel, messageStr) => {
      try {
        const message = JSON.parse(messageStr) as BusMessage;
        this.history.push(message);
        if (this.history.length > this.maxHistory) {
          this.history = this.history.slice(-this.maxHistory);
        }
        this.emitter.emit(channel, message);
      } catch (err) {
        console.error(`[MessageBus] Failed to parse message on ${channel}:`, err);
      }
    });

    // Subscribe to all channels
    for (const channel of CHANNELS) {
      this.sub.subscribe(channel).catch((err) => {
        console.error(`[MessageBus] Failed to subscribe to ${channel}:`, err);
      });
    }
  }

  /** Publish a message to a Redis channel */
  async publish<T>(channel: Channel, payload: T, sessionId: string): Promise<void> {
    const message: BusMessage<T> = {
      channel,
      payload,
      timestamp: Date.now(),
      sessionId,
    };
    await this.pub.publish(channel, JSON.stringify(message));
  }

  /** Subscribe to a channel */
  subscribe<T>(channel: Channel, handler: MessageHandler<T>): () => void {
    const wrappedHandler = (msg: BusMessage<T>) => handler(msg);
    this.emitter.on(channel, wrappedHandler);
    return () => {
      this.emitter.off(channel, wrappedHandler);
    };
  }

  /** Wait for a specific channel message (promise-based) */
  waitFor<T>(channel: Channel, timeoutMs = 60_000): Promise<BusMessage<T>> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.emitter.off(channel, handler);
        reject(new Error(`MessageBus timeout waiting for ${channel}`));
      }, timeoutMs);

      const handler = (message: BusMessage<T>) => {
        clearTimeout(timer);
        this.emitter.off(channel, handler);
        resolve(message);
      };

      this.emitter.once(channel, handler);
    });
  }

  /** Disconnect from Redis */
  async disconnect(): Promise<void> {
    await this.pub.quit();
    await this.sub.quit();
  }

  /** Build the standard agent pipeline channel */
  static agentChannel(agent: AgentType): Channel {
    return `${agent}:done` as Channel;
  }
}
