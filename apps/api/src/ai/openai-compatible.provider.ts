import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AiJsonRequest, AiProvider, AiProviderInfo } from './ai-provider.interface';

function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1]?.trim() ?? trimmed;
}

@Injectable()
export class OpenAiCompatibleProvider implements AiProvider {
  private readonly logger = new Logger(OpenAiCompatibleProvider.name);

  constructor(private readonly configService: ConfigService) { }

  private getApiKey(): string {
    return (this.configService.get<string>('AI_API_KEY') ?? '').trim();
  }

  private getProviderName(): string {
    return (this.configService.get<string>('AI_PROVIDER') ?? 'openai').trim().toLowerCase() || 'openai';
  }

  private getModelName(providerName: string): string {
    const configured = (this.configService.get<string>('AI_MODEL') ?? '').trim();
    if (configured) return configured;
    return providerName === 'gemini' ? 'gemini-3.5-flash-lite' : 'gpt-4o-mini';
  }

  private getBaseUrl(providerName: string): string {
    const raw = (this.configService.get<string>('AI_BASE_URL') ?? '').trim();
    if (providerName === 'gemini' && (!raw || raw === 'https://api.openai.com/v1')) {
      return 'https://generativelanguage.googleapis.com/v1beta';
    }
    return (raw || 'https://api.openai.com/v1').replace(/\/+$/, '');
  }

  getProviderInfo(): AiProviderInfo {
    const apiKey = this.getApiKey();
    const providerName = this.getProviderName();
    return {
      providerName,
      modelName: this.getModelName(providerName),
      configured: apiKey.length > 0,
    };
  }

  isConfigured(): boolean {
    return this.getApiKey().length > 0;
  }

  private async fetchWithTransientRetry(
    url: string,
    init: RequestInit,
    providerLabel: string,
  ): Promise<Response> {
    let response = await fetch(url, init);
    if (response.status === 503) {
      this.logger.warn(`${providerLabel} returned transient HTTP 503; retrying once after 1200ms.`);
      await new Promise((resolve) => setTimeout(resolve, 1200));
      response = await fetch(url, { ...init, signal: AbortSignal.timeout(30000) });
    }
    return response;
  }

  private async callGemini(
    apiKey: string,
    modelName: string,
    baseUrl: string,
    systemPrompt: string,
    userPrompt: string,
  ): Promise<string> {
    const url = `${baseUrl}/models/${encodeURIComponent(modelName)}:generateContent`;
    const response = await this.fetchWithTransientRetry(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
        signal: AbortSignal.timeout(30000),
      },
      'Gemini AI provider',
    );

    if (!response.ok) {
      this.logger.warn(`Gemini AI provider returned HTTP ${response.status}`);
      throw new Error(`AI provider request failed with status ${response.status}.`);
    }

    const json = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
    };
    const rawContent = json.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text ?? '')
      .join('')
      .trim();

    if (!rawContent) {
      throw new Error('AI provider returned an empty response.');
    }
    return rawContent;
  }

  private async callOpenAiCompatible(
    apiKey: string,
    modelName: string,
    baseUrl: string,
    systemPrompt: string,
    userPrompt: string,
  ): Promise<string> {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: modelName,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (!response.ok) {
      this.logger.warn(`AI provider returned HTTP ${response.status}`);
      throw new Error(`AI provider request failed with status ${response.status}.`);
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = json.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error('AI provider returned an empty response.');
    }
    return rawContent;
  }

  async generateStructuredJson<T>(request: AiJsonRequest<T>): Promise<T> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('AI provider API key is not configured.');
    }

    const info = this.getProviderInfo();
    const baseUrl = this.getBaseUrl(info.providerName);

    const rawContent =
      info.providerName === 'gemini'
        ? await this.callGemini(
            apiKey,
            info.modelName,
            baseUrl,
            request.systemPrompt,
            request.userPrompt,
          )
        : await this.callOpenAiCompatible(
            apiKey,
            info.modelName,
            baseUrl,
            request.systemPrompt,
            request.userPrompt,
          );

    const parsedJson = JSON.parse(extractJsonString(rawContent)) as unknown;
    const validated = request.schema.safeParse(parsedJson);
    if (!validated.success) {
      const issueSummary = validated.error.issues
        .slice(0, 4)
        .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
        .join('; ');
      this.logger.warn(`AI provider schema mismatch: ${issueSummary}`);
      throw new Error('AI provider response failed strict schema validation.');
    }

    return validated.data;
  }
}

