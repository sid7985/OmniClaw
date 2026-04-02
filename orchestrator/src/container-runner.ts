// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Container Runner (Dockerode MicroVMs)
// Spawns agents natively inside strictly isolated Docker containers
// ═══════════════════════════════════════════════════════════════════════════

import Docker from 'dockerode';
import { config } from './config.js';
import type { AgentInput, AgentOutput, AgentType, AgentConfig } from './types.js';
import { BudgetTracker } from './budget-tracker.js';

export class ContainerRunner {
  private docker: Docker;
  private budget: BudgetTracker;
  private activeContainers = new Map<string, string>();

  constructor(budget?: BudgetTracker) {
    this.budget = budget ?? new BudgetTracker();
    this.docker = new Docker();
  }

  /** Run the claw-code Rust runtime in an isolated Docker container via Dockerode */
  async runDocker(agentType: AgentType, payload: Record<string, unknown>, sessionId: string, workspacePath?: string): Promise<AgentOutput> {
    const start = Date.now();

    const agentConfig: AgentConfig = {
      ollamaHost: config.ollamaHost,
      ollamaModel: config.ollamaModel,
      minimaxApiKey: config.minimaxApiKey,
      minimaxBaseUrl: config.minimaxBaseUrl,
      appiumHost: config.appiumHost,
      timeoutMs: config.agentTimeoutMs,
      budgetPerCallUsd: config.budgetPerCallUsd,
    };

    const input: AgentInput = {
      agentType,
      payload,
      sessionId,
      budgetRemaining: this.budget.getState().remainingUsd,
      config: agentConfig,
    };

    const key = `${sessionId}:${agentType}`;

    try {
      // Configure strict bindings + MicroVM parameters
      const binds = workspacePath ? [`${workspacePath}:/agent/workspace`] : [];

      const container = await this.docker.createContainer({
        Image: 'omniclaw-agent:latest',
        Env: [
          `AGENT_TYPE=${agentType}`,
          `MINIMAX_API_KEY=${config.minimaxApiKey || ''}`,
          `OLLAMA_HOST=${config.ollamaHost}`,
          `BUDGET_CAP=${config.budgetPerCallUsd}`
        ],
        HostConfig: {
          NetworkMode: 'none',             // Strict lock down — no internet access except explicit proxies
          ReadonlyRootfs: true,            // Immutable container FS
          Memory: 512 * 1024 * 1024,       // 512MB RAM cap
          CpuQuota: 50000,                 // 50% CPU allocation
          Binds: binds,
          // Un-comment the line below if containerd runtime is active on the Docker daemon
          // runtime: 'io.containerd.runtime.v1.linux'
        },
        OpenStdin: true,
        StdinOnce: true,
        AttachStdin: true,
        AttachStdout: true,
        AttachStderr: true,
      });

      this.activeContainers.set(key, container.id);

      await container.start();

      let stdout = '';
      let stderr = '';

      // Stream handling
      const stream = await container.attach({ stream: true, stdout: true, stderr: true });
      container.modem.demuxStream(stream, {
        write: (data: Buffer) => { stdout += data.toString(); }
      }, {
        write: (data: Buffer) => { stderr += data.toString(); }
      });

      // Write agent input direct to stdin
      const inputStr = JSON.stringify(input);
      const attachStream = await container.attach({ stream: true, stdin: true, stdout: false, stderr: false });
      attachStream.write(inputStr + '\n');
      attachStream.end();

      // Wait for completion or timeout
      const completionPromise = container.wait();
      const timeoutPromise = new Promise<{ Error: { Message: string } }>((resolve) => 
        setTimeout(() => resolve({ Error: { Message: 'timeout' } }), config.agentTimeoutMs)
      );

      const result = await Promise.race([completionPromise, timeoutPromise]);

      if (result.Error && result.Error.Message === 'timeout') {
         await container.kill();
         throw new Error(`Agent ${agentType} timed out after ${config.agentTimeoutMs}ms`);
      }

      await container.remove({ force: true });
      this.activeContainers.delete(key);

      try {
        const jsonResult = JSON.parse(stdout) as AgentOutput;
        return { ...jsonResult, durationMs: Date.now() - start };
      } catch {
        return this.createErrorOutput(agentType, `Invalid JSON output. stderr: ${stderr}`, start);
      }

    } catch (err: any) {
      this.activeContainers.delete(key);
      return this.createErrorOutput(agentType, `Docker Execution Error: ${err.message}`, start);
    }
  }

  private createErrorOutput(agentType: AgentType, errorMsg: string, start: number): AgentOutput {
    return {
      agentType,
      success: false,
      result: {},
      reasoning: {
        layer: 'cache',
        prompt: '',
        response: '',
        confidence: 0,
        latencyMs: Date.now() - start,
        cost: 0,
        cached: false,
      },
      durationMs: Date.now() - start,
      error: errorMsg,
    };
  }
}
