# OmniClaw Architecture

OmniClaw is a high-performance, container-isolated Agentic OS that fuses two powerful paradigms: **NanoClaw** (Orchestration) and **claw-code** (Runtime).

## System Flow

```mermaid
graph TD
    CLI["OmniClaw CLI (TS)"] -->|Naxus IPC| ORCH["Orchestrator"]
    ORCH -->|Spawns| VM["Docker MicroVMs"]
    VM -->|Runs| RT["Rust Runtime"]
    RT -->|Reasoner| LLM["Ollama / MiniMax"]
    ORCH <-->|Pub/Sub| BUS["Redis Message Bus"]
```

## Core Components

### 1. Orchestrator (TypeScript)
The "Immune System". Built on NanoClaw architecture, it manages the lifecycle of agent containers. It ensures strict resource limits (512MB RAM, 50% CPU) and network isolation.

### 2. Runtime (Rust)
The "Nervous System". A high-speed binary inspired by `claw-code`. It handles:
- **Provider Routing**: Choosing between 3 layers (Cache → Ollama → MiniMax).
- **Plugin System**: 5 specialized agents (Planner, Selector, Executor, Validator, Reporter).
- **Tool Execution**: Safe file operations and UI driving (integrated via Appium).

### 3. Reasoning Engine
OmniClaw implements a budget-conscious, 3-tier intelligence stack:
- **Layer 1 (Cache)**: Zero-cost JSON response lookup.
- **Layer 2 (Local)**: Free inference via local Ollama (Llama 3.2 3B).
- **Layer 3 (Paid)**: High-accuracy fallback via MiniMax API (with $10 safety cap).

## Security Model
OmniClaw uses a "MicroVM-first" approach. Each agent runs in a `--network none` Docker sandbox with a read-only root filesystem. API keys are injected via environment variables only at runtime, never stored in the image.
