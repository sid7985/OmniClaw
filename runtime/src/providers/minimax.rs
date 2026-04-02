// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — MiniMax Provider (PAID, budget-gated)
// Calls the MiniMax API with automatic cost tracking
// ═══════════════════════════════════════════════════════════════════════════

use super::{Provider, ProviderResponse};
use reqwest::blocking::Client;
use serde::Deserialize;

pub struct MiniMaxProvider {
    api_key: String,
    base_url: String,
    client: Client,
}

#[derive(Deserialize)]
struct MiniMaxResponse {
    choices: Vec<Choice>,
    usage: Option<Usage>,
}

#[derive(Deserialize)]
struct Choice {
    message: Message,
}

#[derive(Deserialize)]
struct Message {
    content: String,
}

#[derive(Deserialize)]
struct Usage {
    total_tokens: u32,
}

impl MiniMaxProvider {
    pub fn new(api_key: &str, base_url: &str) -> Self {
        Self {
            api_key: api_key.to_string(),
            base_url: base_url.to_string(),
            client: Client::builder()
                .timeout(std::time::Duration::from_secs(15))
                .build()
                .unwrap_or_default(),
        }
    }
}

impl Provider for MiniMaxProvider {
    fn name(&self) -> &str {
        "minimax"
    }

    fn is_free(&self) -> bool {
        false
    }

    fn complete(&self, prompt: &str) -> Result<ProviderResponse, String> {
        let url = format!("{}/text/chatcompletion_v2", self.base_url);

        let body = serde_json::json!({
            "model": "MiniMax-Text-01",
            "messages": [
                { "role": "system", "content": "You are OmniClaw, an expert AI agent. Respond with JSON when asked." },
                { "role": "user", "content": prompt }
            ],
            "temperature": 0.3,
            "max_tokens": 2048
        });

        let response = self
            .client
            .post(&url)
            .header("Authorization", format!("Bearer {}", self.api_key))
            .header("Content-Type", "application/json")
            .json(&body)
            .send()
            .map_err(|e| format!("MiniMax request failed: {e}"))?;

        if !response.status().is_success() {
            return Err(format!("MiniMax HTTP {}", response.status()));
        }

        let data: MiniMaxResponse = response
            .json()
            .map_err(|e| format!("MiniMax parse error: {e}"))?;

        let text = data
            .choices
            .first()
            .map(|c| c.message.content.trim().to_string())
            .unwrap_or_default();

        let tokens = data.usage.map(|u| u.total_tokens).unwrap_or(0);
        let cost = f64::from(tokens) / 1_000_000.0 * 1.0; // ~$1/M tokens

        Ok(ProviderResponse {
            text,
            confidence: 0.95, // MiniMax is the authority layer
            cost: cost.max(0.002), // minimum per-call cost
            tokens,
        })
    }
}
