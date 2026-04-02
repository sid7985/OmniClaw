// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Provider Abstraction Layer
// Mirrors claw-code's crates/api/src/providers pattern
// ═══════════════════════════════════════════════════════════════════════════

pub mod ollama;
pub mod minimax;

pub use ollama::OllamaProvider;
pub use minimax::MiniMaxProvider;

/// Standard response from any AI provider
#[derive(Debug, Clone)]
pub struct ProviderResponse {
    pub text: String,
    pub confidence: f64,
    pub cost: f64,
    pub tokens: u32,
}

/// Provider trait — matches claw-code's provider abstraction
pub trait Provider {
    fn name(&self) -> &str;
    fn is_free(&self) -> bool;
    fn complete(&self, prompt: &str) -> Result<ProviderResponse, String>;
}
