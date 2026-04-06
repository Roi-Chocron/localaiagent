# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### Gemma 4 MCP Agent (`artifacts/gemma-agent`)
- **Type**: Expo mobile app
- **Preview path**: `/`
- **Description**: On-device AI agent powered by Gemma 4 with Model Context Protocol (MCP) tool support
- **Key files**:
  - `lib/Gemma4Manager.ts` — On-device inference manager (AICore simulation with realistic streaming + function calling)
  - `lib/MCPConnector.ts` — MCP client managing server connections, tool discovery (SSE & JSON-RPC), and tool execution
  - `contexts/AgentContext.tsx` — Global agent state (messages, servers, model status)
  - `app/(tabs)/index.tsx` — Chat screen with glassmorphism UI and real-time thought chain
  - `app/(tabs)/servers.tsx` — MCP server management dashboard
  - `app/(tabs)/settings.tsx` — Model configuration, system prompt, privacy settings
  - `components/ThoughtChain.tsx` — Animated thought step visualization
  - `components/ChatBubble.tsx` — Glassmorphism chat messages with thought chain embed
  - `constants/colors.ts` — Dark/light theme with purple/cyan palette

### Architecture Notes
- All LLM inference is on-device (simulated AICore framework)
- MCP tool parameters sent externally; responses processed on-device
- Data persisted via AsyncStorage (no backend required)
- Supports SSE and JSON-RPC MCP transports
- Tool introspection on server connect (automatic capability discovery)
