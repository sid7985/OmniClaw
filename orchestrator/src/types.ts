// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Shared Type System
// Mirrors claw-code's tool manifest + NanoClaw's agent pipeline types
// ═══════════════════════════════════════════════════════════════════════════

export type AgentType = 'planner' | 'selector' | 'executor' | 'validator' | 'reporter';

export type AgentStatus = 'idle' | 'running' | 'completed' | 'failed' | 'timeout';

export type ReasoningLayer = 'cache' | 'ollama' | 'minimax';

export type StopReason = 'completed' | 'budget_exhausted' | 'timeout' | 'error' | 'max_turns';

// ── Agent I/O ───────────────────────────────────────────────────────────

export interface AgentInput {
  agentType: AgentType;
  payload: Record<string, unknown>;
  sessionId: string;
  budgetRemaining: number;
  config: AgentConfig;
}

export interface AgentOutput {
  agentType: AgentType;
  success: boolean;
  result: Record<string, unknown>;
  reasoning: ReasoningTrace;
  durationMs: number;
  error?: string;
}

export interface AgentConfig {
  ollamaHost: string;
  ollamaModel: string;
  minimaxApiKey?: string;
  minimaxBaseUrl?: string;
  appiumHost?: string;
  timeoutMs: number;
  budgetPerCallUsd: number;
}

// ── Reasoning Engine ────────────────────────────────────────────────────

export interface ReasoningTrace {
  layer: ReasoningLayer;
  prompt: string;
  response: string;
  confidence: number;
  latencyMs: number;
  cost: number;
  cached: boolean;
}

export interface ReasoningRequest {
  prompt: string;
  type: 'plan' | 'select' | 'validate' | 'analyze' | 'report';
  systemPrompt?: string;
  maxTokens?: number;
  temperature?: number;
}

// ── Workflow ─────────────────────────────────────────────────────────────

export interface WorkflowInput {
  app?: string;
  scenario: string;
  inputs?: Record<string, string>;
  videoFrames?: string[];
  workspacePath?: string;
}

export interface WorkflowResult {
  sessionId: string;
  status: 'passed' | 'failed' | 'error';
  agentResults: Map<AgentType, AgentOutput>;
  totalDurationMs: number;
  totalCost: number;
  report?: TestReport;
}

// ── Test Plan (Planner output) ──────────────────────────────────────────

export interface TestPlan {
  name: string;
  description: string;
  steps: TestStep[];
  expectedOutcomes: string[];
  tags: string[];
}

export interface TestStep {
  id: string;
  action: 'click' | 'type' | 'verify' | 'wait' | 'screenshot' | 'scroll' | 'swipe';
  target: string;
  value?: string;
  timeout?: number;
  description: string;
}

// ── Selector Map (Selector output) ──────────────────────────────────────

export interface SelectorMap {
  selectors: ResolvedSelector[];
  cacheHits: number;
  cacheMisses: number;
}

export interface ResolvedSelector {
  naturalLanguage: string;
  strategy: 'accessibility_id' | 'xpath' | 'css' | 'id' | 'name' | 'class';
  value: string;
  confidence: number;
  fromCache: boolean;
}

// ── Execution Results (Executor output) ──────────────────────────────────

export interface ExecutionResult {
  steps: StepResult[];
  screenshots: string[];
  totalDurationMs: number;
}

export interface StepResult {
  stepId: string;
  status: 'passed' | 'failed' | 'skipped' | 'error';
  actual?: string;
  screenshot?: string;
  durationMs: number;
  error?: string;
}

// ── Validation (Validator output) ────────────────────────────────────────

export interface ValidationResult {
  overall: 'passed' | 'failed';
  steps: ValidatedStep[];
  diagnosis?: string;
  suggestions?: string[];
}

export interface ValidatedStep {
  stepId: string;
  passed: boolean;
  expected: string;
  actual: string;
  diagnosis?: string;
}

// ── Test Report (Reporter output) ────────────────────────────────────────

export interface TestReport {
  id: string;
  name: string;
  timestamp: string;
  status: 'passed' | 'failed' | 'error';
  duration: number;
  cost: number;
  summary: string;
  steps: StepReport[];
  screenshots: string[];
  environment: Record<string, string>;
}

export interface StepReport {
  id: string;
  description: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  screenshot?: string;
  error?: string;
}

// ── Budget ───────────────────────────────────────────────────────────────

export interface BudgetState {
  totalBudgetUsd: number;
  spentUsd: number;
  remainingUsd: number;
  callCount: number;
  lastUpdated: string;
  breakdown: Record<ReasoningLayer, number>;
}

// ── Message Bus ─────────────────────────────────────────────────────────

export interface BusMessage<T = unknown> {
  channel: string;
  payload: T;
  timestamp: number;
  sessionId: string;
}

// ── Dashboard Events (WebSocket) ────────────────────────────────────────

export interface DashboardEvent {
  type: 'agent_status' | 'budget_update' | 'workflow_progress' | 'log' | 'error';
  data: Record<string, unknown>;
  timestamp: number;
}
