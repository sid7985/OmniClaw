// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Rust Runtime Engine
// claw-code inspired architecture: stdin JSON → agent logic → stdout JSON
// Mirrors crates/tools execute_tool pattern with provider abstraction
// ═══════════════════════════════════════════════════════════════════════════

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::io::{self, Read, Write};
use std::time::Instant;

mod providers;
mod plugins;
mod tools;

use providers::{Provider, OllamaProvider, MiniMaxProvider};
use plugins::PluginRegistry;

// ── Core Types (match TypeScript types.ts) ──────────────────────────────

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AgentInput {
    agent_type: String,
    payload: Value,
    session_id: String,
    budget_remaining: f64,
    config: AgentConfig,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AgentConfig {
    ollama_host: String,
    ollama_model: String,
    minimax_api_key: Option<String>,
    minimax_base_url: Option<String>,
    appium_host: Option<String>,
    timeout_ms: u64,
    budget_per_call_usd: f64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AgentOutput {
    agent_type: String,
    success: bool,
    result: Value,
    reasoning: ReasoningTrace,
    duration_ms: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ReasoningTrace {
    layer: String,
    prompt: String,
    response: String,
    confidence: f64,
    latency_ms: u64,
    cost: f64,
    cached: bool,
}

// ── Main Entry Point ────────────────────────────────────────────────────

fn main() {
    let start = Instant::now();

    // Read input from stdin
    let mut input_str = String::new();
    io::stdin().read_to_string(&mut input_str).unwrap_or_else(|e| {
        output_error("stdin", &format!("Failed to read stdin: {e}"), start);
        std::process::exit(1);
    });

    let input: AgentInput = match serde_json::from_str(&input_str) {
        Ok(v) => v,
        Err(e) => {
            output_error("unknown", &format!("Failed to parse input JSON: {e}"), start);
            std::process::exit(1);
        }
    };

    // Initialize providers
    let ollama = OllamaProvider::new(
        &input.config.ollama_host,
        &input.config.ollama_model,
    );

    let minimax = input.config.minimax_api_key.as_ref().map(|key| {
        MiniMaxProvider::new(
            key,
            input.config.minimax_base_url.as_deref().unwrap_or("https://api.minimax.chat/v1"),
        )
    });

    // Initialize plugin registry
    let registry = PluginRegistry::default();

    // Route to agent plugin
    let (result, layer, cost) = match input.agent_type.as_str() {
        "planner" | "selector" | "executor" | "validator" | "reporter" => {
            run_agent(&registry, &input.agent_type, &input, &ollama, minimax.as_ref())
        }
        unknown => {
            output_error(unknown, &format!("Unknown agent type: {unknown}"), start);
            std::process::exit(1);
        }
    };

    // Write output to stdout
    let output = AgentOutput {
        agent_type: input.agent_type,
        success: result.is_ok(),
        result: result.as_ref().map_or(json!({}), |r| r.clone()),
        reasoning: ReasoningTrace {
            layer: layer.to_string(),
            prompt: String::new(), // In a real system, we'd echo the prompt here
            response: result.as_ref().map_or("".to_string(), |v| v.to_string()),
            confidence: if result.is_ok() { 0.9 } else { 0.0 },
            latency_ms: start.elapsed().as_millis() as u64,
            cost,
            cached: layer == "cache",
        },
        duration_ms: start.elapsed().as_millis() as u64,
        error: result.err().map(|e| e.to_string()),
    };

    let output_json = serde_json::to_string(&output).unwrap_or_else(|_| "{}".to_string());
    io::stdout().write_all(output_json.as_bytes()).ok();
    io::stdout().flush().ok();
}

fn run_agent(
    _registry: &PluginRegistry,
    agent_type: &str,
    input: &AgentInput,
    ollama: &OllamaProvider,
    minimax: Option<&MiniMaxProvider>,
) -> (Result<Value, String>, &'static str, f64) {
    // 3-layer reasoning: Ollama first, MiniMax fallback
    let prompt = extract_prompt(&input.payload, agent_type);

    // Try Ollama (free)
    match ollama.complete(&prompt) {
        Ok(response) if response.confidence >= 0.75 => {
            return (
                Ok(json!({ "response": response.text, "agent": agent_type })),
                "ollama",
                0.0
            );
        }
        Ok(_low_confidence) => {
            eprintln!("[omniclaw] Ollama confidence too low, trying MiniMax...");
        }
        Err(e) => {
            eprintln!("[omniclaw] Ollama failed: {e}");
        }
    }

    // Try MiniMax (paid)
    if let Some(mm) = minimax {
        if input.budget_remaining > input.config.budget_per_call_usd {
            match mm.complete(&prompt) {
                Ok(response) => {
                    return (
                        Ok(json!({ "response": response.text, "agent": agent_type })),
                        "minimax",
                        response.cost
                    );
                }
                Err(e) => {
                    return (Err(format!("All providers failed. MiniMax: {e}")), "minimax", 0.0);
                }
            }
        } else {
            return (Err("Budget exhausted".to_string()), "minimax", 0.0);
        }
    }

    (Err("No providers available".to_string()), "none", 0.0)
}

fn extract_prompt(payload: &Value, agent_type: &str) -> String {
    match agent_type {
        "planner" => format!(
            "Generate a test plan for: {}",
            payload.get("scenario").and_then(|v| v.as_str()).unwrap_or("unknown scenario")
        ),
        "selector" => format!(
            "Find UI selectors for the test plan elements",
        ),
        "executor" => "Execute test plan steps".to_string(),
        "validator" => "Validate test execution results".to_string(),
        "reporter" => "Generate test report".to_string(),
        _ => "Process agent request".to_string(),
    }
}

fn output_error(agent_type: &str, error: &str, start: Instant) {
    let output = AgentOutput {
        agent_type: agent_type.to_string(),
        success: false,
        result: json!({}),
        reasoning: ReasoningTrace {
            layer: "none".to_string(),
            prompt: String::new(),
            response: String::new(),
            confidence: 0.0,
            latency_ms: start.elapsed().as_millis() as u64,
            cost: 0.0,
            cached: false,
        },
        duration_ms: start.elapsed().as_millis() as u64,
        error: Some(error.to_string()),
    };
    let json = serde_json::to_string(&output).unwrap_or_else(|_| "{}".to_string());
    io::stdout().write_all(json.as_bytes()).ok();
    io::stdout().flush().ok();
}
