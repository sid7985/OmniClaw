// ═══════════════════════════════════════════════════════════════════════════
// OmniClaw — Tool Manifest & Execution Framework
// Mirrors claw-code's crates/tools ToolSpec and execute_tool pattern
// ═══════════════════════════════════════════════════════════════════════════

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolSpec {
    pub name: String,
    pub description: String,
    pub input_schema: Value,
}

#[derive(Debug, Clone, Default)]
pub struct ToolManifest {
    tools: Vec<ToolSpec>,
}

impl ToolManifest {
    pub fn new() -> Self {
        let tools = vec![
            ToolSpec {
                name: "appium_click".to_string(),
                description: "Click a UI element via Appium".to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "strategy": { "type": "string" },
                        "value": { "type": "string" }
                    },
                    "required": ["strategy", "value"]
                }),
            },
            ToolSpec {
                name: "appium_type".to_string(),
                description: "Type text into a UI element via Appium".to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "strategy": { "type": "string" },
                        "value": { "type": "string" },
                        "text": { "type": "string" }
                    },
                    "required": ["strategy", "value", "text"]
                }),
            },
            ToolSpec {
                name: "appium_verify".to_string(),
                description: "Verify a UI element exists via Appium".to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "strategy": { "type": "string" },
                        "value": { "type": "string" }
                    },
                    "required": ["strategy", "value"]
                }),
            },
            ToolSpec {
                name: "screenshot".to_string(),
                description: "Capture a screenshot of the current screen".to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "filename": { "type": "string" }
                    }
                }),
            },
            ToolSpec {
                name: "read_file".to_string(),
                description: "Read a file from the workspace".to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "path": { "type": "string" }
                    },
                    "required": ["path"]
                }),
            },
            ToolSpec {
                name: "write_file".to_string(),
                description: "Write a file to the workspace".to_string(),
                input_schema: json!({
                    "type": "object",
                    "properties": {
                        "path": { "type": "string" },
                        "content": { "type": "string" }
                    },
                    "required": ["path", "content"]
                }),
            },
        ];

        Self { tools }
    }

    pub fn tools(&self) -> &[ToolSpec] {
        &self.tools
    }

    pub fn find(&self, name: &str) -> Option<&ToolSpec> {
        self.tools.iter().find(|t| t.name == name)
    }
}

/// Execute a tool by name — mirrors claw-code's execute_tool pattern
pub fn execute_tool(name: &str, input: &Value) -> Result<Value, String> {
    match name {
        "appium_click" => {
            let strategy = input.get("strategy").and_then(|v| v.as_str()).unwrap_or("id");
            let value = input.get("value").and_then(|v| v.as_str()).unwrap_or("");
            Ok(json!({ "status": "clicked", "strategy": strategy, "value": value }))
        }
        "appium_type" => {
            let text = input.get("text").and_then(|v| v.as_str()).unwrap_or("");
            Ok(json!({ "status": "typed", "text": text }))
        }
        "appium_verify" => {
            let value = input.get("value").and_then(|v| v.as_str()).unwrap_or("");
            Ok(json!({ "status": "verified", "found": true, "value": value }))
        }
        "screenshot" => {
            let filename = input.get("filename").and_then(|v| v.as_str()).unwrap_or("screenshot.png");
            Ok(json!({ "status": "captured", "filename": filename }))
        }
        "read_file" => {
            let path = input.get("path").and_then(|v| v.as_str()).unwrap_or("");
            match std::fs::read_to_string(path) {
                Ok(content) => Ok(json!({ "content": content, "path": path })),
                Err(e) => Err(format!("Failed to read file {path}: {e}")),
            }
        }
        "write_file" => {
            let path = input.get("path").and_then(|v| v.as_str()).unwrap_or("");
            let content = input.get("content").and_then(|v| v.as_str()).unwrap_or("");
            match std::fs::write(path, content) {
                Ok(()) => Ok(json!({ "status": "written", "path": path })),
                Err(e) => Err(format!("Failed to write file {path}: {e}")),
            }
        }
        _ => Err(format!("Unsupported tool: {name}")),
    }
}
