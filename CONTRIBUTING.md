# Contributing to OmniClaw

We're excited you're interested in the OmniClaw "Super Stack"! We believe in building a robust, secure, and accessible agentic OS.

## Development Setup

1.  **Repo Structure**:
    *   `orchestrator/`: TypeScript / NanoClaw engine.
    *   `runtime/`: Rust / claw-code binary.
2.  **Prerequisites**:
    *   Docker Engine
    *   Redis Server
    *   Ollama (Llama 3.2 3B)
    *   Rust (1.82+)
3.  **Build**:
    ```bash
    node bin/omniclaw.js setup
    node bin/omniclaw.js build
    ```
4.  **Test**:
    ```bash
    node bin/omniclaw.js doctor
    node bin/omniclaw.js test
    ```

## Submitting Pull Requests

- **Keep it modular**: Add new agent logic as Rust plugins.
- **Security first**: Don't weaken the Sandbox parameters in `container-runner.ts`.
- **Reasoning agnostic**: Ensure your changes work with both local (Ollama) and paid (MiniMax) providers.

Join us in building the next-gen Agentic OS!
