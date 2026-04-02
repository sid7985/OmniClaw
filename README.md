# 🦀 OmniClaw — Secure, Unified Agentic OS

**OmniClaw** is a high-performance, container-isolated Agentic Operating System. It fuses the powerful **NanoClaw** (Node.js Orchestrator) with the **claw-code** (Rust Runtime) to create a robust, secure, and production-ready agent pipeline.

---

## ⚡ Key Highlights
- **🔒 MicroVM Isolation**: Every agent runs inside a strictly isolated Docker container with zero network access and limited resources.
- **🧠 3-Tier Reasoning**: Cost-efficient, multi-model intelligence:
  - `Cache` (Free) → `Ollama` (Free / Local) → `MiniMax` ($10 Safety Cap).
- **🦀 Rust-Powered Speed**: High-performance agent plugins written in Rust for low-latency tool execution.
- **📡 Event-Driven Architecture**: Redis-backed pub/sub for reliable, cross-process agent communication.
- **🖥️ Unified CLI**: One tool (`omniclaw`) for setup, builds, health checks, and running workflows.

---

## 🏗️ Architecture Flow

```mermaid
graph TD
    CLI["omniclaw run"] -->|Orchestrator| VM["Docker Sandbox"]
    VM -->|Executes| RT["Rust Runtime"]
    RT -->|1. Cache| C["Selector Cache"]
    RT -->|2. Local| O["Ollama (Llama 3.2 3B)"]
    RT -->|3. Fallback| M["MiniMax API ($10 Cap)"]
    ORCH["NanoClaw Engine"] <-->|Pub/Sub| BUS["Redis Bus"]
```

---

## 🛠️ Installation & Setup

OmniClaw is designed to be developer-friendly. Setup your "Super Stack" in minutes:

### 1. Prerequisites
- **Node.js** (v18+)
- **Rust** (v1.82+)
- **Docker Engine** (Running)
- **Redis Server** (Local)
- **Ollama** (With `llama3.2` model)

### 2. Quick Setup
```bash
# Clone the repository
git clone https://github.com/sid7985/OmniClaw.git
cd OmniClaw

# Auto-setup environment and dependencies
node bin/omniclaw.js setup

# Build the Rust runtime and Docker agent containers
node bin/omniclaw.js build
```

### 3. Check System Health
```bash
# Verify all dependencies are correctly configured
node bin/omniclaw.js doctor
```

---

## 🚀 Usage

OmniClaw follows a **5-Agent workflow** (Planner → Selector → Executor → Validator → Reporter) to ensure high-accuracy testing and automation.

```bash
# Execute a high-level testing scenario
node bin/omniclaw.js run "Verify the checkout flow in the mobile application"

# Start the background daemon for Naxus IPC integration
node bin/omniclaw.js daemon

# Reset system state (budget and caches)
node bin/omniclaw.js clean
```

---

## 💎 Benefits over standard Agent Frameworks

1.  **Strict Security**: Unlike standalone agents, OmniClaw traps agents in read-only MicroVMs. They cannot touch your host file system or exfiltrate data unless explicitly configured.
2.  **Cost Predictability**: The built-in **Budget Tracker** ensures you never wake up to an unexpected API bill.
3.  **Local-First Reasoning**: By prioritizing local LLMs (via Ollama), OmniClaw remains functional and free for 80% of common planning tasks.
4.  **Professional Tooling**: Built-in health checks (`doctor`), self-tests (`test`), and architecture docs prioritize system stability.

---

## 📜 License
MIT © 2026 OmniClaw Team. See [LICENSE](./LICENSE) for details.

## 🤝 Contributing
Join the evolution of the Agentic OS in [CONTRIBUTING.md](./CONTRIBUTING.md).
