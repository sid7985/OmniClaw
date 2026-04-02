// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Core Workflow Orchestrator
// Unified logic for executing agent pipelines
// ═══════════════════════════════════════════════════════════════════════════

import { v4 as uuid } from 'uuid';
import { BudgetTracker } from './budget-tracker.js';
import { SelectorCache } from './selector-cache.js';
import { MessageBus } from './message-bus.js';
import { ContainerRunner } from './container-runner.js';
import type { WorkflowInput, WorkflowResult, AgentType, AgentOutput } from './types.js';

export class Orchestrator {
  private budget: BudgetTracker;
  private cache: SelectorCache;
  private bus: MessageBus;
  private runner: ContainerRunner;

  constructor() {
    this.budget = new BudgetTracker();
    this.cache = new SelectorCache();
    this.bus = new MessageBus();
    this.runner = new ContainerRunner(this.budget);
  }

  async runWorkflow(input: WorkflowInput, onProgress?: (agent: AgentType, status: string, output?: AgentOutput) => void): Promise<WorkflowResult> {
    const sessionId = uuid();
    const agentResults = new Map<AgentType, AgentOutput>();
    const startTime = Date.now();

    await this.bus.publish('workflow:start', { sessionId, input }, sessionId);

    try {
      const sequence: AgentType[] = ['planner', 'selector', 'executor', 'validator', 'reporter'];
      
      let currentState: Record<string, unknown> = {
        scenario: input.scenario,
        app: input.app,
        inputs: input.inputs,
        videoFrames: input.videoFrames,
      };

      for (const agent of sequence) {
        if (onProgress) onProgress(agent, 'running');
        
        const output = await this.runner.runDocker(agent, currentState, sessionId, input.workspacePath);
        
        agentResults.set(agent, output);
        await this.bus.publish(`${agent}:done`, output, sessionId);
        
        if (onProgress) onProgress(agent, output.success ? 'completed' : 'failed', output);

        if (!output.success) {
          throw new Error(`${agent} failed: ${output.error}`);
        }

        currentState = { ...currentState, [`${agent}Output`]: output.result };
      }

      const result: WorkflowResult = {
        sessionId,
        status: 'passed',
        agentResults,
        totalDurationMs: Date.now() - startTime,
        totalCost: this.budget.getState().spentUsd,
      };

      await this.bus.publish('workflow:complete', result, sessionId);
      return result;

    } catch (err) {
      const error = err as Error;
      await this.bus.publish('workflow:error', { error: error.message, sessionId }, sessionId);

      return {
        sessionId,
        status: 'error',
        agentResults,
        totalDurationMs: Date.now() - startTime,
        totalCost: this.budget.getState().spentUsd,
      };
    }
  }

  async disconnect() {
    await this.bus.disconnect();
  }
}
