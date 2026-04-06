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
  transport: "sse" | "jsonrpc";
  status: "disconnected" | "connecting" | "connected" | "error";
  errorMessage?: string;
  tools: MCPTool[];
  lastConnectedAt?: number;
}

export interface MCPCallResult {
  success: boolean;
  content: string;
  error?: string;
}

function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

const MOCK_TOOLS_BY_URL: Record<string, MCPTool[]> = {
  default: [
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
  ],
  filesystem: [
    {
      name: "read_file",
      description: "Read the contents of a file",
      inputSchema: {
        type: "object",
        properties: {
          path: { type: "string", description: "File path to read" },
        },
        required: ["path"],
      },
    },
    {
      name: "list_directory",
      description: "List files and directories in a path",
      inputSchema: {
        type: "object",
        properties: {
          path: { type: "string", description: "Directory path" },
        },
        required: ["path"],
      },
    },
    {
      name: "write_file",
      description: "Write content to a file",
      inputSchema: {
        type: "object",
        properties: {
          path: { type: "string", description: "File path to write" },
          content: { type: "string", description: "Content to write" },
        },
        required: ["path", "content"],
      },
    },
  ],
};

function getToolsForUrl(url: string): MCPTool[] {
  if (url.toLowerCase().includes("filesystem") || url.toLowerCase().includes("file")) {
    return MOCK_TOOLS_BY_URL["filesystem"] ?? MOCK_TOOLS_BY_URL["default"] ?? [];
  }
  return MOCK_TOOLS_BY_URL["default"] ?? [];
}

async function simulateToolExecution(
  toolName: string,
  params: Record<string, unknown>
): Promise<string> {
  await sleep(800 + Math.random() * 1200);

  switch (toolName) {
    case "web_search": {
      const query = String(params["query"] ?? "");
      return JSON.stringify({
        results: [
          { title: `${query} - Overview`, url: "https://example.com/1", snippet: `Comprehensive information about ${query} from leading sources.` },
          { title: `Understanding ${query}`, url: "https://example.com/2", snippet: `A deep dive into ${query} with expert analysis and recent developments.` },
          { title: `Latest updates on ${query}`, url: "https://example.com/3", snippet: `The most recent news and information regarding ${query}.` },
        ],
        total: 3,
        query,
      });
    }

    case "get_weather": {
      const location = String(params["location"] ?? "Unknown");
      const units = String(params["units"] ?? "celsius");
      const temp = units === "fahrenheit" ? Math.floor(60 + Math.random() * 30) : Math.floor(15 + Math.random() * 20);
      return JSON.stringify({
        location,
        temperature: temp,
        units,
        condition: ["Partly cloudy", "Sunny", "Overcast", "Light rain"][Math.floor(Math.random() * 4)],
        humidity: Math.floor(40 + Math.random() * 50),
        windSpeed: Math.floor(5 + Math.random() * 25),
      });
    }

    case "code_execute": {
      const code = String(params["code"] ?? "");
      const lang = String(params["language"] ?? "python");
      return JSON.stringify({
        stdout: `Executed ${lang} code: ${code.slice(0, 80)}...`,
        stderr: "",
        exitCode: 0,
        executionTimeMs: Math.floor(50 + Math.random() * 500),
      });
    }

    case "read_file": {
      const path = String(params["path"] ?? "/unknown");
      return JSON.stringify({
        path,
        content: `Contents of ${path}:\n\nThis is simulated file content for demonstration purposes.\nLine 2 of the file.\nLine 3 of the file.`,
        size: 256,
        encoding: "utf-8",
      });
    }

    case "list_directory": {
      const path = String(params["path"] ?? "/");
      return JSON.stringify({
        path,
        entries: [
          { name: "README.md", type: "file", size: 2048 },
          { name: "src", type: "directory" },
          { name: "package.json", type: "file", size: 1024 },
          { name: "tsconfig.json", type: "file", size: 512 },
        ],
      });
    }

    case "write_file": {
      const path = String(params["path"] ?? "/unknown");
      return JSON.stringify({ success: true, path, bytesWritten: String(params["content"] ?? "").length });
    }

    default:
      return JSON.stringify({ result: `Tool '${toolName}' executed with params: ${JSON.stringify(params)}` });
  }
}

class MCPConnectorManager {
  private servers: Map<string, MCPServer> = new Map();
  private listeners: Array<() => void> = [];

  subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((l) => l());
  }

  getServers(): MCPServer[] {
    return Array.from(this.servers.values());
  }

  getServer(id: string): MCPServer | undefined {
    return this.servers.get(id);
  }

  getAllTools(): MCPTool[] {
    const tools: MCPTool[] = [];
    for (const server of this.servers.values()) {
      if (server.status === "connected") {
        tools.push(...server.tools);
      }
    }
    return tools;
  }

  addServer(name: string, url: string, transport: "sse" | "jsonrpc" = "jsonrpc"): string {
    const id = makeId();
    const server: MCPServer = {
      id,
      name,
      url,
      transport,
      status: "disconnected",
      tools: [],
    };
    this.servers.set(id, server);
    this.notify();
    return id;
  }

  async connectServer(id: string): Promise<void> {
    const server = this.servers.get(id);
    if (!server) throw new Error("Server not found");

    this.servers.set(id, { ...server, status: "connecting", errorMessage: undefined });
    this.notify();

    // Simulate connection + introspection
    await sleep(1500 + Math.random() * 1000);

    // Simulate occasional failures
    if (Math.random() < 0.08) {
      this.servers.set(id, {
        ...server,
        status: "error",
        errorMessage: "Connection refused. Check the server URL and ensure the MCP server is running.",
      });
      this.notify();
      return;
    }

    const tools = getToolsForUrl(server.url);

    this.servers.set(id, {
      ...server,
      status: "connected",
      tools,
      lastConnectedAt: Date.now(),
      errorMessage: undefined,
    });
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

  async executeTool(
    toolName: string,
    params: Record<string, unknown>
  ): Promise<MCPCallResult> {
    // Find which server has this tool
    for (const server of this.servers.values()) {
      if (server.status === "connected" && server.tools.some((t) => t.name === toolName)) {
        try {
          const content = await simulateToolExecution(toolName, params);
          return { success: true, content };
        } catch (e) {
          return {
            success: false,
            content: "",
            error: e instanceof Error ? e.message : "Unknown error",
          };
        }
      }
    }
    return { success: false, content: "", error: `Tool '${toolName}' not found in any connected server` };
  }
}

export const mcpConnector = new MCPConnectorManager();
