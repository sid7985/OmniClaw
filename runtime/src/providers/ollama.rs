// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Ollama Provider (FREE, local)
// Calls http://localhost:11434/api/generate
// ═══════════════════════════════════════════════════════════════════════════

use super::{Provider, ProviderResponse};
use reqwest::blocking::Client;
use serde::Deserialize;

pub struct OllamaProvider {
    base_url: String,
    model: String,
    client: Client,
}

#[derive(Deserialize)]
struct OllamaResponse {
    response: String,
    #[serde(default)]
    eval_count: Option<u32>,
}

impl OllamaProvider {
    pub fn new(base_url: &str, model: &str) -> Self {
        Self {
            base_url: base_url.to_string(),
            model: model.to_string(),
            client: Client::builder()
                .timeout(std::time::Duration::from_secs(60))
                .build()
                .unwrap_or_default(),
        }
    }
}

impl Provider for OllamaProvider {
    fn name(&self) -> &str {
        "ollama"
    }

    fn is_free(&self) -> bool {
        true
    }

    fn complete(&self, prompt: &str) -> Result<ProviderResponse, String> {
        let url = format!("{}/api/generate", self.base_url);

        let body = serde_json::json!({
            "model": self.model,
            "prompt": prompt,
            "stream": false,
            "options": {
                "temperature": 0.3,
                "num_predict": 2048
            }
        });

        let response = self
            .client
            .post(&url)
            .json(&body)
            .send()
            .map_err(|e| format!("Ollama request failed: {e}"))?;

        if !response.status().is_success() {
            return Err(format!("Ollama HTTP {}", response.status()));
        }

        let data: OllamaResponse = response
            .json()
            .map_err(|e| format!("Ollama parse error: {e}"))?;

        let confidence = estimate_confidence(&data.response);

        Ok(ProviderResponse {
            text: data.response.trim().to_string(),
            confidence,
            cost: 0.0, // Ollama is free
            tokens: data.eval_count.unwrap_or(0),
        })
    }
}

fn estimate_confidence(response: &str) -> f64 {
    if response.is_empty() || response.len() < 10 {
        return 0.1;
    }

    let mut score: f64 = 0.5;

    if response.contains('{') && response.contains('}') {
        score += 0.15;
    }
    if response.len() > 100 {
        score += 0.1;
    }
    if response.contains('\n') {
        score += 0.05;
    }

    score.min(1.0)
}
