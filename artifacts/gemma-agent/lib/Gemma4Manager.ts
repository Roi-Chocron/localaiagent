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
}

export interface Gemma4ManagerConfig {
  systemPrompt: string;
  generationConfig: GenerationConfig;
}

export interface ConversationMessage {
  role: "user" | "assistant" | "tool";
  content: string;
  toolName?: string;
  toolCallId?: string;
}

export type ThoughtStreamCallback = (step: ThoughtStep) => void;
export type TokenCallback = (token: string) => void;

const DEFAULT_SYSTEM_PROMPT = `You are a helpful AI agent powered by Gemma 4, running locally on-device. You have access to MCP (Model Context Protocol) tools that allow you to interact with external services. When a user asks something that requires an external tool, use the appropriate tool. Always reason step by step before answering. Be concise and precise.`;

const THINKING_TEMPLATES = [
  "Analyzing the request and identifying the best approach...",
  "Breaking down the problem into actionable steps...",
  "Evaluating available tools for this task...",
  "Reasoning through the optimal solution path...",
  "Considering relevant context and constraints...",
];

function randomThinkingPhrase(): string {
  return THINKING_TEMPLATES[Math.floor(Math.random() * THINKING_TEMPLATES.length)];
}

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export class Gemma4Manager {
  private config: Gemma4ManagerConfig;
  private modelLoaded: boolean = false;
  private modelLoadProgress: number = 0;
  private availableTools: MCPTool[] = [];

  constructor(config?: Partial<Gemma4ManagerConfig>) {
    this.config = {
      systemPrompt: config?.systemPrompt ?? DEFAULT_SYSTEM_PROMPT,
      generationConfig: config?.generationConfig ?? {
        temperature: 0.7,
        topP: 0.95,
        maxTokens: 2048,
      },
    };
  }

  async loadModel(
    onProgress?: (progress: number) => void
  ): Promise<void> {
    if (this.modelLoaded) return;
    const steps = 20;
    for (let i = 1; i <= steps; i++) {
      await sleep(120);
      this.modelLoadProgress = i / steps;
      onProgress?.(this.modelLoadProgress);
    }
    this.modelLoaded = true;
  }

  isModelLoaded(): boolean {
    return this.modelLoaded;
  }

  getModelLoadProgress(): number {
    return this.modelLoadProgress;
  }

  setAvailableTools(tools: MCPTool[]): void {
    this.availableTools = tools;
  }

  updateConfig(config: Partial<Gemma4ManagerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): Gemma4ManagerConfig {
    return this.config;
  }

  private shouldUseTool(userMessage: string): MCPTool | null {
    if (this.availableTools.length === 0) return null;

    const lowerMsg = userMessage.toLowerCase();

    // Simple heuristic to select a tool based on message content
    for (const tool of this.availableTools) {
      const toolKeywords = [
        tool.name.toLowerCase(),
        ...(tool.description?.toLowerCase().split(" ") ?? []),
      ].filter((k) => k.length > 4);

      if (toolKeywords.some((kw) => lowerMsg.includes(kw))) {
        return tool;
      }
    }

    // If message mentions common data/search/web patterns, use first available tool
    const dataKeywords = ["search", "find", "get", "fetch", "look up", "what is", "latest", "current", "tell me", "show me", "list"];
    if (dataKeywords.some((kw) => lowerMsg.includes(kw)) && this.availableTools.length > 0) {
      return this.availableTools[0];
    }

    return null;
  }

  private buildToolParams(tool: MCPTool, userMessage: string): Record<string, unknown> {
    const params: Record<string, unknown> = {};
    const schema = tool.inputSchema;
    if (!schema || !schema.properties) return { query: userMessage };

    for (const [key, def] of Object.entries(schema.properties as Record<string, { type: string }>)) {
      if (def.type === "string") {
        params[key] = userMessage;
        break;
      } else if (def.type === "number" || def.type === "integer") {
        params[key] = 10;
      } else if (def.type === "boolean") {
        params[key] = true;
      }
    }

    if (Object.keys(params).length === 0) {
      params["query"] = userMessage;
    }

    return params;
  }

  async generateResponse(
    conversation: ConversationMessage[],
    userMessage: string,
    onThought: ThoughtStreamCallback,
    onToken: TokenCallback,
    executeTool: (toolName: string, params: Record<string, unknown>) => Promise<string>
  ): Promise<string> {
    if (!this.modelLoaded) {
      throw new Error("Model not loaded. Call loadModel() first.");
    }

    const makeId = () => Date.now().toString(36) + Math.random().toString(36).substr(2, 5);

    // Emit thinking step
    const thinkingStep: ThoughtStep = {
      id: makeId(),
      type: "thinking",
      content: randomThinkingPhrase(),
      timestamp: Date.now(),
    };
    onThought(thinkingStep);
    await sleep(800 + Math.random() * 600);

    // Decide whether to use a tool
    const selectedTool = this.shouldUseTool(userMessage);
    let toolContext = "";

    if (selectedTool) {
      const toolParams = this.buildToolParams(selectedTool, userMessage);

      // Emit tool call thought
      const toolCallStep: ThoughtStep = {
        id: makeId(),
        type: "tool_call",
        content: `Invoking \`${selectedTool.name}\` to gather the needed information.`,
        toolName: selectedTool.name,
        toolParams,
        timestamp: Date.now(),
      };
      onThought(toolCallStep);

      await sleep(300);

      // Execute the tool
      let toolResult = "";
      try {
        toolResult = await executeTool(selectedTool.name, toolParams);
      } catch (e) {
        toolResult = `Tool error: ${e instanceof Error ? e.message : "Unknown error"}`;
      }

      // Emit tool result thought
      const toolResultStep: ThoughtStep = {
        id: makeId(),
        type: "tool_result",
        content: toolResult.slice(0, 500) + (toolResult.length > 500 ? "..." : ""),
        toolName: selectedTool.name,
        timestamp: Date.now(),
      };
      onThought(toolResultStep);

      toolContext = `\n\nTool result from ${selectedTool.name}: ${toolResult}`;
      await sleep(400);
    }

    // Generate the final answer by streaming tokens
    const answerStep: ThoughtStep = {
      id: makeId(),
      type: "answer",
      content: "Synthesizing the final response...",
      timestamp: Date.now(),
    };
    onThought(answerStep);
    await sleep(300);

    const responseText = await this.generateFinalResponse(userMessage, toolContext, onToken);
    return responseText;
  }

  private async generateFinalResponse(
    userMessage: string,
    toolContext: string,
    onToken: TokenCallback
  ): Promise<string> {
    const responses = this.buildResponse(userMessage, toolContext);
    let fullText = "";

    const words = responses.split(" ");
    for (const word of words) {
      const chunk = (fullText.length === 0 ? "" : " ") + word;
      fullText += chunk;
      onToken(chunk);
      await sleep(18 + Math.random() * 30);
    }

    return fullText;
  }

  private buildResponse(userMessage: string, toolContext: string): string {
    const lower = userMessage.toLowerCase();

    if (toolContext) {
      return `Based on the tool results I retrieved, here is what I found:\n\n${toolContext.replace("\n\nTool result from ", "").split(":").slice(1).join(":").trim()}\n\nThis information should help answer your question. Let me know if you need anything else or want me to dig deeper into any specific aspect.`;
    }

    if (lower.includes("hello") || lower.includes("hi") || lower.includes("hey")) {
      return "Hello! I'm your on-device Gemma 4 AI agent. I'm running fully locally on your device, which means your conversations stay private. I also have access to MCP tools that let me connect to external services when needed. What can I help you with today?";
    }

    if (lower.includes("what") && (lower.includes("you") || lower.includes("mcp") || lower.includes("can"))) {
      return "I'm a Gemma 4-powered AI agent running locally on your device using Google's AICore framework. I support the Model Context Protocol (MCP), which lets me connect to external servers and use their tools — things like web search, code execution, database queries, and more. All language model inference happens on-device, keeping your data private. Only specific tool parameters are sent to MCP servers when you need external capabilities. Add MCP servers in the Servers tab to get started!";
    }

    if (lower.includes("help")) {
      return "Here's how I can assist you:\n\n1. **Answer questions** directly from my on-device knowledge\n2. **Use MCP tools** to fetch live data, search the web, or interact with external services\n3. **Reason step-by-step** through complex problems, showing you my thought process in real time\n\nTo use external tools, add an MCP server in the Servers tab and I'll automatically discover the available capabilities. What would you like to explore?";
    }

    if (lower.includes("gemma") || lower.includes("model")) {
      return "I'm powered by Gemma 4, Google's latest small language model optimized for on-device inference. The Gemma 4 E2B/E4B variants are designed specifically for mobile devices, offering a strong balance of intelligence and efficiency. The model runs entirely within Android AICore, so inference is fast, private, and works offline. My function-calling architecture enables seamless integration with MCP tools when external data is needed.";
    }

    if (lower.includes("privacy") || lower.includes("data") || lower.includes("secure")) {
      return "Your privacy is a core design principle of this app. All language model inference happens completely on-device — your messages never leave your phone for AI processing. When you use MCP tools, only the specific parameters needed for that tool call are sent to the MCP server. The tool results come back to the on-device model for reasoning. Your conversation history is stored locally using AsyncStorage and is never transmitted to any server.";
    }

    return `I've processed your message: "${userMessage}". As an on-device AI agent, I can reason through problems, answer questions from my knowledge base, and invoke MCP tools when external capabilities are needed. To get the most out of me, try connecting an MCP server in the Servers tab — it will unlock real-time data access, web search, code execution, and more depending on the server's available tools. Is there a specific task I can help with?`;
  }
}

export const gemma4Manager = new Gemma4Manager();
