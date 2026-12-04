import type { z } from 'zod';

export const AI_PROVIDER_TOKEN = Symbol('AI_PROVIDER_TOKEN');

export interface AiProviderInfo {
  providerName: string;
  modelName: string;
  configured: boolean;
}

export interface AiJsonRequest<T> {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
}

export interface AiProvider {
  isConfigured(): boolean;
  getProviderInfo(): AiProviderInfo;
  generateStructuredJson<T>(request: AiJsonRequest<T>): Promise<T>;
}

