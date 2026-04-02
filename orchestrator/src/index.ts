// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — NanoClaw Orchestrator Daemon
// The central brain operating securely inside the OS, listening via IPC and Redis
// ═══════════════════════════════════════════════════════════════════════════

import { Orchestrator } from './orchestrator.js';
import { IpcBridge } from './ipc-bridge.js';
import type { WorkflowInput } from './types.js';

const orchestrator = new Orchestrator();
const ipc = new IpcBridge();

console.log('🦀 OmniClaw Daemon starting up...');
console.log(`Using Redis pub/sub + IPC for communication`);

// Listen for Naxus IPC Workflow requests
ipc.on('workflow:request', async (input: WorkflowInput, requestId?: string) => {
  console.log(`[Daemon] Received workflow request -> ${input.scenario}`);
  
  // Inform UI that the run has started
  ipc.send({ type: 'WORKFLOW_STARTED', payload: { input }, requestId });
  
  const result = await orchestrator.runWorkflow(input, (agent, status) => {
    ipc.send({ type: 'AGENT_STATUS', payload: { agent, status }, requestId });
  });
  
  // Send final result to UI
  if (result.status === 'passed') {
    ipc.send({ type: 'WORKFLOW_COMPLETED', payload: result, requestId });
  } else {
    ipc.send({ type: 'WORKFLOW_FAILED', payload: result, requestId });
  }
});

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down OmniClaw Daemon...');
  await orchestrator.disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await orchestrator.disconnect();
  process.exit(0);
});
