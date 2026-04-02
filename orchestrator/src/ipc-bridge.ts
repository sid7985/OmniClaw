// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — IPC Bridge for Naxus
// Establishes a communication channel with the Naxus Electron Desktop OS
// ═══════════════════════════════════════════════════════════════════════════

import { EventEmitter } from 'events';
import type { WorkflowInput } from './types.js';

export interface IpcCommand {
  type: string;
  payload: any;
  requestId?: string;
}

export interface IpcResponse {
  type: string;
  payload: any;
  requestId?: string;
}

export class IpcBridge extends EventEmitter {
  constructor() {
    super();

    // Listen to messages from the parent Node process (Electron Main Process)
    process.on('message', (msg: IpcCommand) => {
      this.handleIncoming(msg);
    });
  }

  private handleIncoming(msg: IpcCommand) {
    if (msg.type === 'START_WORKFLOW') {
      const input = msg.payload as WorkflowInput;
      this.emit('workflow:request', input, msg.requestId);
    } else if (msg.type === 'PING') {
      this.send({ type: 'PONG', payload: { status: 'healthy', uptime: process.uptime() }});
    }
  }

  /** Send a message back to the Naxus app */
  public send(response: IpcResponse) {
    if (process.send) {
      process.send(response);
    } else {
      // Fallback for development: print to stdout if not spawned via fork()
      console.log(`[IPC OUT] ${JSON.stringify(response)}`);
    }
  }
}
