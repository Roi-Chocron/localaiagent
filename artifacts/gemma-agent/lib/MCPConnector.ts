/**
 * MCPConnector — Model Context Protocol client
 *
 * Transport modes:
 *   • "sse"      — Real Server-Sent Events (SSE) over HTTP using the MCP
 *                  Streamable HTTP transport. Used for Zapier, Tavily, etc.
 *   • "jsonrpc"  — Plain HTTP POST JSON-RPC 2.0 (stateless MCP servers).
 *   • "simulated"— Local mock for offline/demo use (auto-selected when the
 *                  server URL contains "localhost" or "demo").
 *
 * MCP protocol flow (per spec):
 *   1. POST /  { jsonrpc:"2.0", method:"initialize", ... }
 *   2. POST /  { jsonrpc:"2.0", method:"tools/list", ... }
 *   3. POST /  { jsonrpc:"2.0", method:"tools/call", params:{name,arguments} }
 */

export interface MCPToolProperty {
  type: string;
  description?: string;
  enum?: string[];
  items?: MCPToolProperty;
}

export interface MCPToolSchema {
  type: "object";
  properties?: Record<string, MCPToolProperty>;
  required?: string[];
}

export interface MCPTool {
  name: string;
  description?: string;
  inputSchema?: MCPToolSchema;
}

export interface MCPServer {
  id: string;
  name: string;
  url: string;
  transport: "sse" | "jsonrpc" | "simulated";
  status: "disconnected" | "connecting" | "connected" | "error";
  errorMessage?: string;
  tools: MCPTool[];
  lastConnectedAt?: number;
  /** Optional Bearer token for authenticated endpoints (Zapier, Tavily, etc.) */
  authToken?: string;
}

export interface MCPCallResult {
  success: boolean;
  content: string;
  error?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}

function rpcId(): number {
  return Math.floor(Math.random() * 1_000_000);
}

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function isSimulated(url: string): boolean {
  return (
    url === "" ||
    url.includes("localhost") ||
    url.includes("127.0.0.1") ||
    url.includes("demo") ||
    url.startsWith("mock://")
  );
}

// ─── Real HTTP JSON-RPC transport ─────────────────────────────────────────────

async function rpcPost(
  url: string,
  method: string,
  params: unknown,
  authToken?: string
): Promise<unknown> {
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: rpcId(),
    method,
    params,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

  const res = await fetch(url, { method: "POST", headers, body });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
  const json = await res.json();
  if (json.error) throw new Error(`MCP error ${json.error.code}: ${json.error.message}`);
  return json.result;
}

// ─── Real SSE transport (MCP Streamable HTTP) ─────────────────────────────────

async function ssePost(
  url: string,
  method: string,
  params: unknown,
  authToken?: string
): Promise<unknown> {
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: rpcId(),
    method,
    params,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  };
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

  const res = await fetch(url, { method: "POST", headers, body });
  if (!res.ok) throw new Error(`SSE HTTP ${res.status}: ${res.statusText}`);

  const contentType = res.headers.get("content-type") ?? "";

  // Some MCP servers return JSON directly even on SSE endpoints
  if (contentType.includes("application/json")) {
    const json = await res.json();
    if (json.error) throw new Error(`MCP error ${json.error.code}: ${json.error.message}`);
    return json.result;
  }

  // Parse SSE stream
  const text = await res.text();
  let lastResult: unknown = null;
  for (const line of text.split("\n")) {
    if (line.startsWith("data: ")) {
      const raw = line.slice(6).trim();
      if (raw === "[DONE]") break;
      try {
        const parsed = JSON.parse(raw);
        if (parsed.result !== undefined) lastResult = parsed.result;
      } catch { /* skip malformed lines */ }
    }
  }
  return lastResult;
}

// ─── Introspect tools from a live MCP server ──────────────────────────────────

async function fetchRemoteTools(server: MCPServer): Promise<MCPTool[]> {
  const send = server.transport === "sse" ? ssePost : rpcPost;

  // 1. Initialize
  await send(server.url, "initialize", {
    protocolVersion: "2024-11-05",
    capabilities: { tools: {} },
    clientInfo: { name: "GemmaAgent", version: "1.0.0" },
  }, server.authToken);

  // 2. List tools
  const result = await send(server.url, "tools/list", {}, server.authToken) as {
    tools?: Array<{
      name: string;
      description?: string;
      inputSchema?: MCPToolSchema;
    }>;
  };

  return (result?.tools ?? []).map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.inputSchema,
  }));
}

// ─── Execute a tool on a live MCP server ─────────────────────────────────────

async function callRemoteTool(
  server: MCPServer,
  toolName: string,
  params: Record<string, unknown>
): Promise<string> {
  const send = server.transport === "sse" ? ssePost : rpcPost;

  const result = await send(
    server.url,
    "tools/call",
    { name: toolName, arguments: params },
    server.authToken
  ) as { content?: Array<{ type: string; text?: string }> };

  const parts = result?.content ?? [];
  return parts
    .filter((c) => c.type === "text")
    .map((c) => c.text ?? "")
    .join("\n")
    || JSON.stringify(result);
}

// ─── Simulated tool library ───────────────────────────────────────────────────

const SIM_TOOLS: MCPTool[] = [
  {
    name: "web_search",
    description: "Search the web for current information",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "The search query" },
        limit: { type: "string", description: "Number of results", enum: ["5", "10", "20"] },
      },
      required: ["query"],
    },
  },
  {
    name: "get_weather",
    description: "Get the current weather for a location",
    inputSchema: {
      type: "object",
      properties: {
        location: { type: "string", description: "City name or coordinates" },
        units: { type: "string", description: "Temperature units", enum: ["celsius", "fahrenheit"] },
      },
      required: ["location"],
    },
  },
  {
    name: "code_execute",
    description: "Execute code snippets in a sandboxed environment",
    inputSchema: {
      type: "object",
      properties: {
        code: { type: "string", description: "The code to execute" },
        language: { type: "string", description: "Programming language", enum: ["python", "javascript", "bash"] },
      },
      required: ["code", "language"],
    },
  },
  {
    name: "read_file",
    description: "Read the contents of a file",
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "File path to read" } },
      required: ["path"],
    },
  },
];

async function simulateTool(toolName: string, params: Record<string, unknown>): Promise<string> {
  await sleep(700 + Math.random() * 1000);
  switch (toolName) {
    case "web_search": {
      const q = String(params["query"] ?? "");
      return JSON.stringify({
        results: [
          { title: `${q} — Overview`, url: "https://example.com/1", snippet: `Comprehensive information about ${q}.` },
          { title: `Understanding ${q}`, url: "https://example.com/2", snippet: `Expert analysis and recent developments on ${q}.` },
          { title: `Latest on ${q}`, url: "https://example.com/3", snippet: `Most recent news regarding ${q}.` },
        ],
        total: 3, query: q,
      });
    }
    case "get_weather": {
      const loc = String(params["location"] ?? "Unknown");
      const f = String(params["units"] ?? "") === "fahrenheit";
      return JSON.stringify({
        location: loc,
        temperature: f ? Math.floor(60 + Math.random() * 30) : Math.floor(15 + Math.random() * 20),
        units: f ? "fahrenheit" : "celsius",
        condition: ["Partly cloudy","Sunny","Overcast","Light rain"][Math.floor(Math.random() * 4)],
        humidity: Math.floor(40 + Math.random() * 50),
        windSpeed: Math.floor(5 + Math.random() * 25),
      });
    }
    case "code_execute": {
      const code = String(params["code"] ?? "");
      return JSON.stringify({ stdout: `[${params["language"] ?? "python"}] ${code.slice(0, 80)}`, stderr: "", exitCode: 0 });
    }
    case "read_file": {
      const path = String(params["path"] ?? "/file");
      return JSON.stringify({ path, content: `Simulated content of ${path}`, size: 256 });
    }
    default:
      return JSON.stringify({ result: `Tool '${toolName}' executed`, params });
  }
}

// ─── Preset server definitions ────────────────────────────────────────────────

export const MCP_PRESETS: Array<{ name: string; url: string; transport: MCPServer["transport"]; description: string }> = [
  {
    name: "Zapier MCP",
    url: "https://mcp.zapier.com/api/mcp/mcp",
    transport: "sse",
    description: "Connect 7,000+ apps via Zapier automations",
  },
  {
    name: "Tavily Search",
    url: "https://mcp.tavily.com/mcp/",
    transport: "sse",
    description: "Real-time web search optimised for AI agents",
  },
  {
    name: "Local Filesystem (Demo)",
    url: "mock://filesystem",
    transport: "simulated",
    description: "Simulated file-system tools for local development",
  },
  {
    name: "Demo MCP Server",
    url: "mock://demo",
    transport: "simulated",
    description: "Built-in demo tools: web_search, weather, code_execute",
  },
];

// ─── Manager ─────────────────────────────────────────────────────────────────

class MCPConnectorManager {
  private servers: Map<string, MCPServer> = new Map();
  private listeners: Array<() => void> = [];

  subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => { this.listeners = this.listeners.filter((l) => l !== listener); };
  }

  private notify(): void { this.listeners.forEach((l) => l()); }

  getServers(): MCPServer[] { return Array.from(this.servers.values()); }
  getServer(id: string): MCPServer | undefined { return this.servers.get(id); }

  getAllTools(): MCPTool[] {
    const tools: MCPTool[] = [];
    for (const s of this.servers.values()) {
      if (s.status === "connected") tools.push(...s.tools);
    }
    return tools;
  }

  addServer(
    name: string,
    url: string,
    transport: MCPServer["transport"] = "jsonrpc",
    authToken?: string
  ): string {
    const id = makeId();
    this.servers.set(id, { id, name, url, transport, status: "disconnected", tools: [], authToken });
    this.notify();
    return id;
  }

  async connectServer(id: string): Promise<void> {
    const server = this.servers.get(id);
    if (!server) throw new Error("Server not found");

    this.servers.set(id, { ...server, status: "connecting", errorMessage: undefined });
    this.notify();

    try {
      let tools: MCPTool[];

      if (isSimulated(server.url) || server.transport === "simulated") {
        // Simulated connection — fast, offline
        await sleep(800 + Math.random() * 600);
        tools = server.url.includes("filesystem")
          ? SIM_TOOLS.filter((t) => ["read_file"].includes(t.name))
          : SIM_TOOLS;
      } else {
        // Real MCP connection
        tools = await fetchRemoteTools(server);
      }

      this.servers.set(id, {
        ...server,
        status: "connected",
        tools,
        lastConnectedAt: Date.now(),
        errorMessage: undefined,
      });
    } catch (e) {
      this.servers.set(id, {
        ...server,
        status: "error",
        errorMessage: e instanceof Error ? e.message : "Connection failed",
        tools: [],
      });
    }
    this.notify();
  }

  async disconnectServer(id: string): Promise<void> {
    const server = this.servers.get(id);
    if (!server) return;
    this.servers.set(id, { ...server, status: "disconnected", tools: [] });
    this.notify();
  }

  async removeServer(id: string): Promise<void> {
    this.servers.delete(id);
    this.notify();
  }

  async executeTool(toolName: string, params: Record<string, unknown>): Promise<MCPCallResult> {
    for (const server of this.servers.values()) {
      if (server.status !== "connected") continue;
      if (!server.tools.some((t) => t.name === toolName)) continue;

      try {
        const content =
          isSimulated(server.url) || server.transport === "simulated"
            ? await simulateTool(toolName, params)
            : await callRemoteTool(server, toolName, params);
        return { success: true, content };
      } catch (e) {
        return { success: false, content: "", error: e instanceof Error ? e.message : String(e) };
      }
    }
    return { success: false, content: "", error: `Tool '${toolName}' not found in any connected server` };
  }
}

export const mcpConnector = new MCPConnectorManager();
