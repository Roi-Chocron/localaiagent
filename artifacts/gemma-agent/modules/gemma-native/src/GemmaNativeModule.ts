import { EventEmitter, NativeModule, requireNativeModule } from "expo-modules-core";

export interface GenerateResult {
  type: "text" | "tool_call";
  data: string | ToolCallData;
}

export interface ToolCallData {
  name: string;
  parameters: Record<string, unknown>;
}

export interface LoadProgressEvent {
  progress: number;
  status: string;
}

export interface TokenEvent {
  token: string;
  done: boolean;
}

export interface ToolCallEvent {
  name: string;
  parameters: Record<string, unknown>;
}

export interface ErrorEvent {
  message: string;
}

export interface CompleteEvent {
  text: string;
}

export type GemmaNativeModuleEvents = {
  onLoadProgress: LoadProgressEvent;
  onToken: TokenEvent;
  onToolCall: ToolCallEvent;
  onError: ErrorEvent;
  onComplete: CompleteEvent;
};

declare class GemmaNativeModule extends NativeModule<GemmaNativeModuleEvents> {
  loadModel(
    modelPath: string,
    maxTokens: number,
    temperature: number,
    topK: number
  ): Promise<boolean>;

  generateResponse(
    prompt: string,
    toolSchemasJson: string
  ): Promise<GenerateResult>;

  releaseModel(): Promise<boolean>;

  isModelLoaded(): boolean;

  getDefaultModelPath(): string;
}

let _module: GemmaNativeModule | null = null;
let _emitter: EventEmitter<GemmaNativeModuleEvents> | null = null;

export function getNativeModule(): GemmaNativeModule | null {
  if (_module) return _module;
  try {
    _module = requireNativeModule<GemmaNativeModule>("GemmaNative");
    return _module;
  } catch {
    return null;
  }
}

export function getEmitter(): EventEmitter<GemmaNativeModuleEvents> | null {
  if (_emitter) return _emitter;
  const mod = getNativeModule();
  if (!mod) return null;
  _emitter = new EventEmitter(mod);
  return _emitter;
}

export const isNativeAvailable = (): boolean => getNativeModule() !== null;
