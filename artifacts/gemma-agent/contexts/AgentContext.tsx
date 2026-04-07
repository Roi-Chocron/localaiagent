import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { gemma4Manager, type ConversationMessage, type ThoughtStep } from "@/lib/Gemma4Manager";
import { mcpConnector, type MCPServer } from "@/lib/MCPConnector";
import { isNativeAvailable } from "gemma-native";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  thoughtSteps?: ThoughtStep[];
  timestamp: number;
  isStreaming?: boolean;
}

interface AgentContextValue {
  messages: ChatMessage[];
  isLoading: boolean;
  // Download phase (only on native Android builds)
  isDownloadPhase: boolean;
  // Model loading phase (after download is done or on simulation)
  isModelLoading: boolean;
  modelLoadProgress: number;
  servers: MCPServer[];
  sendMessage: (text: string) => Promise<void>;
  clearMessages: () => void;
  addServer: (name: string, url: string, transport: "sse" | "jsonrpc" | "simulated", authToken?: string) => void;
  connectServer: (id: string) => Promise<void>;
  disconnectServer: (id: string) => Promise<void>;
  removeServer: (id: string) => Promise<void>;
  /** Called by ModelDownloader when the .task file is ready on-device. */
  onModelDownloaded: (localFilePath: string) => void;
}

const AgentContext = createContext<AgentContextValue | null>(null);

const MESSAGES_KEY = "gemma_agent_messages";
const SERVERS_KEY = "gemma_agent_servers";

function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isModelLoading, setIsModelLoading] = useState(false);
  const [modelLoadProgress, setModelLoadProgress] = useState(0);
  const [servers, setServers] = useState<MCPServer[]>([]);
  const [isDownloadPhase, setIsDownloadPhase] = useState(false);
  const conversationRef = useRef<ConversationMessage[]>([]);
  const modelInitialisedRef = useRef(false);

  // Load persisted data
  useEffect(() => {
    const loadData = async () => {
      try {
        const [savedMessages, savedServers] = await Promise.all([
          AsyncStorage.getItem(MESSAGES_KEY),
          AsyncStorage.getItem(SERVERS_KEY),
        ]);
        if (savedMessages) {
          const parsed: ChatMessage[] = JSON.parse(savedMessages);
          setMessages(parsed);
          conversationRef.current = parsed.map((m) => ({
            role: m.role,
            content: m.content,
          }));
        }
        if (savedServers) {
          const savedServerList: MCPServer[] = JSON.parse(savedServers);
          savedServerList.forEach((s) => {
            mcpConnector.addServer(s.name, s.url, s.transport, s.authToken);
          });
        }
      } catch (_) {}
    };
    loadData();
  }, []);

  // Subscribe to MCP server changes
  useEffect(() => {
    const unsubscribe = mcpConnector.subscribe(() => {
      const newServers = mcpConnector.getServers();
      setServers([...newServers]);
      const tools = mcpConnector.getAllTools();
      gemma4Manager.setAvailableTools(tools);
      AsyncStorage.setItem(
        SERVERS_KEY,
        JSON.stringify(
          newServers.map((s) => ({
            name: s.name,
            url: s.url,
            transport: s.transport,
            authToken: s.authToken,
          }))
        )
      ).catch(() => {});
    });
    return unsubscribe;
  }, []);

  // Decide initial boot phase
  useEffect(() => {
    if (isNativeAvailable()) {
      // Real native build: wait for ModelDownloader to supply the file path
      setIsDownloadPhase(true);
    } else {
      // Expo Go / web: skip download, run simulated loading immediately
      startModelLoad(undefined);
    }
  }, []);

  /** Internal: starts loading the LLM (with an optional explicit file path). */
  const startModelLoad = useCallback(async (filePath: string | undefined) => {
    if (modelInitialisedRef.current) return;
    modelInitialisedRef.current = true;

    setIsModelLoading(true);
    setModelLoadProgress(0);

    try {
      await gemma4Manager.loadModel(
        (progress) => setModelLoadProgress(progress),
        filePath
      );
    } catch (e) {
      console.error("Model load error:", e);
    } finally {
      setIsModelLoading(false);
    }
  }, []);

  /**
   * Called by ModelDownloader once the .task file exists at `localFilePath`.
   * Transitions the app from download phase → model loading phase.
   */
  const onModelDownloaded = useCallback(
    (localFilePath: string) => {
      setIsDownloadPhase(false);
      startModelLoad(localFilePath);
    },
    [startModelLoad]
  );

  const persistMessages = useCallback(async (msgs: ChatMessage[]) => {
    try {
      await AsyncStorage.setItem(MESSAGES_KEY, JSON.stringify(msgs));
    } catch (_) {}
  }, []);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return;

      const userMsg: ChatMessage = {
        id: makeId(),
        role: "user",
        content: text.trim(),
        timestamp: Date.now(),
      };

      const assistantId = makeId();
      const assistantMsg: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        thoughtSteps: [],
        timestamp: Date.now(),
        isStreaming: true,
      };

      const newMessages = [...messages, userMsg, assistantMsg];
      setMessages(newMessages);
      conversationRef.current.push({ role: "user", content: text.trim() });
      setIsLoading(true);

      try {
        await gemma4Manager.generateResponse(
          conversationRef.current,
          text.trim(),
          (step) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, thoughtSteps: [...(m.thoughtSteps ?? []), step] }
                  : m
              )
            );
          },
          (token) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, content: m.content + token } : m
              )
            );
          },
          async (toolName, params) => {
            const result = await mcpConnector.executeTool(toolName, params);
            return result.content || result.error || "No result";
          }
        );

        setMessages((prev) => {
          const updated = prev.map((m) =>
            m.id === assistantId ? { ...m, isStreaming: false } : m
          );
          const finalMsg = updated.find((m) => m.id === assistantId);
          if (finalMsg) {
            conversationRef.current.push({
              role: "assistant",
              content: finalMsg.content,
            });
          }
          persistMessages(updated);
          return updated;
        });
      } catch {
        setMessages((prev) => {
          const updated = prev.map((m) =>
            m.id === assistantId
              ? { ...m, content: "Sorry, I encountered an error. Please try again.", isStreaming: false }
              : m
          );
          persistMessages(updated);
          return updated;
        });
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, messages, persistMessages]
  );

  const clearMessages = useCallback(() => {
    setMessages([]);
    conversationRef.current = [];
    AsyncStorage.removeItem(MESSAGES_KEY).catch(() => {});
  }, []);

  const addServer = useCallback(
    (name: string, url: string, transport: "sse" | "jsonrpc" | "simulated", authToken?: string) => {
      mcpConnector.addServer(name, url, transport, authToken);
    },
    []
  );

  const connectServer = useCallback(async (id: string) => {
    await mcpConnector.connectServer(id);
  }, []);

  const disconnectServer = useCallback(async (id: string) => {
    await mcpConnector.disconnectServer(id);
  }, []);

  const removeServer = useCallback(async (id: string) => {
    await mcpConnector.removeServer(id);
  }, []);

  return (
    <AgentContext.Provider
      value={{
        messages,
        isLoading,
        isDownloadPhase,
        isModelLoading,
        modelLoadProgress,
        servers,
        sendMessage,
        clearMessages,
        addServer,
        connectServer,
        disconnectServer,
        removeServer,
        onModelDownloaded,
      }}
    >
      {children}
    </AgentContext.Provider>
  );
}

export function useAgent(): AgentContextValue {
  const ctx = useContext(AgentContext);
  if (!ctx) throw new Error("useAgent must be used inside AgentProvider");
  return ctx;
}
