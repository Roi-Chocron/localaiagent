/**
 * Gemma4Manager — On-Device LLM Inference
 *
 * Runtime behaviour:
 *   • Android (development build / EAS build): Calls the GemmaNative Expo
 *     module which wraps MediaPipe tasks-genai:0.10.20 and uses GPU/NPU
 *     acceleration via Android AICore.
 *   • Web / Expo Go / iOS (no native module): Falls back to a deterministic
 *     simulation so the app remains fully interactive for UI development.
 *
 * To use the real model, copy the Gemma 4 E2B/E4B .task file to the device:
 *   adb push gemma-4-it-e4b-gpu-int4.task /data/data/<pkg>/files/gemma4/model.task
 * Then set modelPath = "gemma4/model.task" in loadModel().
 */
import { getEmitter, getNativeModule, isNativeAvailable } from "gemma-native";

import type { MCPTool } from "./MCPConnector";

export interface ThoughtStep {
  id: string;
  type: "thinking" | "tool_call" | "tool_result" | "answer";
  content: string;
  toolName?: string;
  toolParams?: Record<string, unknown>;
  timestamp: number;
}

export interface GenerationConfig {
  temperature: number;
  topP: number;
  maxTokens: number;
  topK: number;
}

export interface Gemma4ManagerConfig {
  systemPrompt: string;
  generationConfig: GenerationConfig;
  modelPath: string;
}

export interface ConversationMessage {
  role: "user" | "assistant" | "tool";
  content: string;
  toolName?: string;
  toolCallId?: string;
}

export type ThoughtStreamCallback = (step: ThoughtStep) => void;
export type TokenCallback = (token: string) => void;

const DEFAULT_SYSTEM_PROMPT =
  `You are a helpful AI agent powered by Gemma 4, running locally on-device. ` +
  `You have access to MCP (Model Context Protocol) tools. When a task requires ` +
  `an external tool, return a <tool_call>{"name":"<tool>","parameters":{...}}</tool_call> ` +
  `block. Always reason step by step before answering. Be concise and precise.`;

const THINKING_TEMPLATES = [
  "Analyzing the request and identifying the best approach...",
  "Breaking down the problem into actionable steps...",
  "Evaluating available tools for this task...",
  "Reasoning through the optimal solution path...",
  "Considering relevant context and constraints...",
];

function randomPhrase(): string {
  return THINKING_TEMPLATES[Math.floor(Math.random() * THINKING_TEMPLATES.length)];
}

function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

// ─── Prompt builder ────────────────────────────────────────────────────────

function buildGemmaPrompt(
  systemPrompt: string,
  conversation: ConversationMessage[],
  toolSchemas: MCPTool[]
): string {
  const toolBlock =
    toolSchemas.length > 0
      ? `\n\nAvailable tools (MCP):\n${toolSchemas
          .map(
            (t) =>
              `- ${t.name}: ${t.description ?? "no description"}\n` +
              `  params: ${JSON.stringify(t.inputSchema?.properties ?? {})}`
          )
          .join("\n")}\n` +
        `To call a tool respond with exactly:\n` +
        `<tool_call>{"name":"<toolName>","parameters":{...}}</tool_call>\n`
      : "";

  const turns = conversation
    .map((m) => {
      if (m.role === "user") return `<start_of_turn>user\n${m.content}<end_of_turn>`;
      if (m.role === "tool") return `<start_of_turn>tool\n${m.content}<end_of_turn>`;
      return `<start_of_turn>model\n${m.content}<end_of_turn>`;
    })
    .join("\n");

  return `<start_of_turn>system\n${systemPrompt}${toolBlock}<end_of_turn>\n${turns}\n<start_of_turn>model\n`;
}

// ─── Main class ────────────────────────────────────────────────────────────

export class Gemma4Manager {
  private config: Gemma4ManagerConfig;
  private modelLoaded = false;
  private modelLoadProgress = 0;
  private availableTools: MCPTool[] = [];
  private usingNative = false;

  constructor(config?: Partial<Gemma4ManagerConfig>) {
    this.config = {
      systemPrompt: config?.systemPrompt ?? DEFAULT_SYSTEM_PROMPT,
      modelPath: config?.modelPath ?? "gemma4/model.task",
      generationConfig: config?.generationConfig ?? {
        temperature: 0.7,
        topP: 0.95,
        maxTokens: 2048,
        topK: 40,
      },
    };
  }

  // ── Load ──────────────────────────────────────────────────────────────────

  async loadModel(onProgress?: (progress: number) => void): Promise<void> {
    if (this.modelLoaded) return;

    if (isNativeAvailable()) {
      await this.loadNative(onProgress);
    } else {
      await this.loadSimulated(onProgress);
    }

    this.modelLoaded = true;
  }

  private async loadNative(onProgress?: (progress: number) => void): Promise<void> {
    const mod = getNativeModule()!;
    const emitter = getEmitter()!;

    const sub = emitter.addListener("onLoadProgress", (e) => {
      this.modelLoadProgress = e.progress;
      onProgress?.(e.progress);
    });

    try {
      onProgress?.(0.05);
      await mod.loadModel(
        this.config.modelPath,
        this.config.generationConfig.maxTokens,
        this.config.generationConfig.temperature,
        this.config.generationConfig.topK
      );
      this.usingNative = true;
    } finally {
      sub.remove();
    }
  }

  private async loadSimulated(onProgress?: (progress: number) => void): Promise<void> {
    const steps = 20;
    for (let i = 1; i <= steps; i++) {
      await sleep(120);
      this.modelLoadProgress = i / steps;
      onProgress?.(this.modelLoadProgress);
    }
  }

  // ── State accessors ───────────────────────────────────────────────────────

  isModelLoaded(): boolean { return this.modelLoaded; }
  getModelLoadProgress(): number { return this.modelLoadProgress; }
  isUsingNativeInference(): boolean { return this.usingNative; }
  setAvailableTools(tools: MCPTool[]): void { this.availableTools = tools; }
  updateConfig(config: Partial<Gemma4ManagerConfig>): void {
    this.config = { ...this.config, ...config };
  }
  getConfig(): Gemma4ManagerConfig { return this.config; }

  // ── Generate ──────────────────────────────────────────────────────────────

  async generateResponse(
    conversation: ConversationMessage[],
    userMessage: string,
    onThought: ThoughtStreamCallback,
    onToken: TokenCallback,
    executeTool: (toolName: string, params: Record<string, unknown>) => Promise<string>
  ): Promise<string> {
    if (!this.modelLoaded) throw new Error("Model not loaded.");

    if (this.usingNative) {
      return this.generateNative(conversation, userMessage, onThought, onToken, executeTool);
    }
    return this.generateSimulated(conversation, userMessage, onThought, onToken, executeTool);
  }

  // ── Native path ───────────────────────────────────────────────────────────

  private async generateNative(
    conversation: ConversationMessage[],
    userMessage: string,
    onThought: ThoughtStreamCallback,
    onToken: TokenCallback,
    executeTool: (toolName: string, params: Record<string, unknown>) => Promise<string>
  ): Promise<string> {
    const mod = getNativeModule()!;
    const emitter = getEmitter()!;

    onThought({ id: makeId(), type: "thinking", content: randomPhrase(), timestamp: Date.now() });

    const prompt = buildGemmaPrompt(
      this.config.systemPrompt,
      [...conversation, { role: "user", content: userMessage }],
      this.availableTools
    );

    const toolSchemasJson = JSON.stringify(this.availableTools);

    let fullText = "";

    const tokenSub = emitter.addListener("onToken", (e) => {
      if (!e.done && e.token) {
        fullText += e.token;
        onToken(e.token);
      }
    });

    try {
      const result = await mod.generateResponse(prompt, toolSchemasJson);

      if (result.type === "tool_call") {
        const tc = result.data as { name: string; parameters: Record<string, unknown> };

        onThought({
          id: makeId(),
          type: "tool_call",
          content: `Invoking \`${tc.name}\` to gather the needed information.`,
          toolName: tc.name,
          toolParams: tc.parameters,
          timestamp: Date.now(),
        });

        let toolResult = "";
        try {
          toolResult = await executeTool(tc.name, tc.parameters);
        } catch (e) {
          toolResult = `Tool error: ${e instanceof Error ? e.message : String(e)}`;
        }

        onThought({
          id: makeId(),
          type: "tool_result",
          content: toolResult.slice(0, 500) + (toolResult.length > 500 ? "..." : ""),
          toolName: tc.name,
          timestamp: Date.now(),
        });

        // Second pass: synthesize answer with tool result
        onThought({ id: makeId(), type: "answer", content: "Synthesizing final response...", timestamp: Date.now() });

        const followUpConv: ConversationMessage[] = [
          ...conversation,
          { role: "user", content: userMessage },
          { role: "tool", content: toolResult, toolName: tc.name },
        ];

        const followUpPrompt = buildGemmaPrompt(this.config.systemPrompt, followUpConv, []);
        fullText = "";

        await mod.generateResponse(followUpPrompt, "[]");
        return fullText;
      }

      onThought({ id: makeId(), type: "answer", content: "Synthesizing final response...", timestamp: Date.now() });
      return fullText || String(result.data);
    } finally {
      tokenSub.remove();
    }
  }

  // ── Simulation fallback ───────────────────────────────────────────────────

  private async generateSimulated(
    conversation: ConversationMessage[],
    userMessage: string,
    onThought: ThoughtStreamCallback,
    onToken: TokenCallback,
    executeTool: (toolName: string, params: Record<string, unknown>) => Promise<string>
  ): Promise<string> {
    onThought({ id: makeId(), type: "thinking", content: randomPhrase(), timestamp: Date.now() });
    await sleep(800 + Math.random() * 600);

    const selectedTool = this.pickTool(userMessage);
    let toolContext = "";

    if (selectedTool) {
      const params = this.buildParams(selectedTool, userMessage);
      onThought({
        id: makeId(), type: "tool_call",
        content: `Invoking \`${selectedTool.name}\` to gather the needed information.`,
        toolName: selectedTool.name, toolParams: params, timestamp: Date.now(),
      });
      await sleep(300);

      let toolResult = "";
      try { toolResult = await executeTool(selectedTool.name, params); }
      catch (e) { toolResult = `Tool error: ${e instanceof Error ? e.message : String(e)}`; }

      onThought({
        id: makeId(), type: "tool_result",
        content: toolResult.slice(0, 500) + (toolResult.length > 500 ? "..." : ""),
        toolName: selectedTool.name, timestamp: Date.now(),
      });

      toolContext = toolResult;
      await sleep(400);
    }

    onThought({ id: makeId(), type: "answer", content: "Synthesizing the final response...", timestamp: Date.now() });
    await sleep(300);

    return this.streamSimulatedText(this.buildSimResponse(userMessage, toolContext), onToken);
  }

  private async streamSimulatedText(text: string, onToken: TokenCallback): Promise<string> {
    let full = "";
    for (const word of text.split(" ")) {
      const chunk = (full.length === 0 ? "" : " ") + word;
      full += chunk;
      onToken(chunk);
      await sleep(18 + Math.random() * 30);
    }
    return full;
  }

  private pickTool(msg: string): MCPTool | null {
    if (!this.availableTools.length) return null;
    const lower = msg.toLowerCase();
    for (const t of this.availableTools) {
      const kws = [t.name.toLowerCase(), ...(t.description?.toLowerCase().split(" ") ?? [])].filter((k) => k.length > 4);
      if (kws.some((kw) => lower.includes(kw))) return t;
    }
    const dataKws = ["search","find","get","fetch","look up","what is","latest","current","tell me","show me","list"];
    if (dataKws.some((k) => lower.includes(k))) return this.availableTools[0] ?? null;
    return null;
  }

  private buildParams(tool: MCPTool, msg: string): Record<string, unknown> {
    const params: Record<string, unknown> = {};
    const props = tool.inputSchema?.properties ?? {};
    for (const [k, def] of Object.entries(props as Record<string, { type: string }>)) {
      if (def.type === "string") { params[k] = msg; break; }
      else if (def.type === "number" || def.type === "integer") params[k] = 10;
      else if (def.type === "boolean") params[k] = true;
    }
    if (!Object.keys(params).length) params["query"] = msg;
    return params;
  }

  private buildSimResponse(msg: string, toolContext: string): string {
    const lower = msg.toLowerCase();
    if (toolContext) {
      return `Based on the tool results I retrieved:\n\n${toolContext.slice(0, 400)}\n\nLet me know if you need anything else or want me to dig deeper.`;
    }
    if (lower.includes("hello") || lower.includes("hi") || lower.includes("hey") || lower.includes("שלום") || lower.includes("היי")) {
      return "שלום! I'm your on-device Gemma 4 AI agent running fully locally. I support MCP tools for connecting to external services. What can I help you with?";
    }
    if (lower.includes("privacy") || lower.includes("פרטיות")) {
      return "All LLM inference runs entirely on your device. Your messages never leave your phone for AI processing. Only specific tool parameters are sent to MCP servers when you explicitly use a tool. Conversation history is stored in local device storage only.";
    }
    return `I've processed your message. As an on-device Gemma 4 agent, I can reason through problems, answer from my knowledge base, and invoke MCP tools for live data. Connect an MCP server in the Servers tab to unlock web search, code execution, and more. How can I assist further?`;
  }

  async releaseModel(): Promise<void> {
    if (this.usingNative) {
      try { await getNativeModule()?.releaseModel(); } catch { /* ignore */ }
    }
    this.modelLoaded = false;
    this.usingNative = false;
  }
}

export const gemma4Manager = new Gemma4Manager();
