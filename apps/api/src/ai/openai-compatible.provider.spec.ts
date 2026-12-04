import { aiPerformanceInsightSchema } from '@bluehub/shared';
import type { ConfigService } from '@nestjs/config';
import { OpenAiCompatibleProvider } from './openai-compatible.provider';

function makeConfig(values: Record<string, string | undefined>): ConfigService {
  return {
    get: <T>(key: string): T | undefined => values[key] as T | undefined,
  } as unknown as ConfigService;
}

describe('OpenAiCompatibleProvider', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('reports unconfigured cleanly when AI_API_KEY is empty', async () => {
    const provider = new OpenAiCompatibleProvider(
      makeConfig({ AI_PROVIDER: 'openai', AI_MODEL: 'gpt-4o-mini', AI_API_KEY: '   ' }),
    );
    expect(provider.isConfigured()).toBe(false);
    await expect(
      provider.generateStructuredJson({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: aiPerformanceInsightSchema,
      }),
    ).rejects.toThrow(/not configured/i);
  });

  it('calls OpenAI chat/completions and validates structured JSON response', async () => {
    const payload = {
      executiveSummary: 'Revenue increased across 3 months.',
      recordedFactHighlights: ['Revenue: KES 300,000'],
      aiObservations: ['Steady margin'],
      unusualPatterns: ['None'],
      missingDataAndUncertainty: ['Missing operational logs'],
      operationalFocusAreas: ['Track cold-chain utilization'],
    };

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify(payload) } }],
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const provider = new OpenAiCompatibleProvider(
      makeConfig({
        AI_PROVIDER: 'openai',
        AI_MODEL: 'gpt-4o-mini',
        AI_API_KEY: 'test-key-not-real',
      }),
    );

    const res = await provider.generateStructuredJson({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      schema: aiPerformanceInsightSchema,
    });

    expect(res.executiveSummary).toBe('Revenue increased across 3 months.');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.openai.com/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-key-not-real',
        }),
      }),
    );
  });

  it('calls Gemini generateContent using header key and parses fenced JSON cleanly', async () => {
    const payload = {
      executiveSummary: 'Gemini summary based on context.',
      recordedFactHighlights: ['Revenue: KES 100,000'],
      aiObservations: ['Consistent cashflow'],
      unusualPatterns: ['None'],
      missingDataAndUncertainty: ['No inventory records'],
      operationalFocusAreas: ['Add inventory snapshots'],
    };

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: 'internal reasoning' },
                { text: `\`\`\`json\n${JSON.stringify(payload)}\n\`\`\`` },
              ],
            },
          },
        ],
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const provider = new OpenAiCompatibleProvider(
      makeConfig({
        AI_PROVIDER: 'gemini',
        AI_MODEL: 'gemini-3.5-flash-lite',
        AI_API_KEY: 'test-gemini-key',
      }),
    );

    const res = await provider.generateStructuredJson({
      systemPrompt: 'sys',
      userPrompt: 'usr',
      schema: aiPerformanceInsightSchema,
    });

    expect(res.executiveSummary).toBe('Gemini summary based on context.');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'x-goog-api-key': 'test-gemini-key',
        }),
      }),
    );
  });

  it('throws on invalid schema or non-200 HTTP status', async () => {
    global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 429 }) as unknown as typeof fetch;
    const provider = new OpenAiCompatibleProvider(
      makeConfig({ AI_PROVIDER: 'openai', AI_API_KEY: 'test-key' }),
    );
    await expect(
      provider.generateStructuredJson({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: aiPerformanceInsightSchema,
      }),
    ).rejects.toThrow(/status 429/);

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ choices: [{ message: { content: '{"bad":"shape"}' } }] }),
    }) as unknown as typeof fetch;
    await expect(
      provider.generateStructuredJson({
        systemPrompt: 'sys',
        userPrompt: 'usr',
        schema: aiPerformanceInsightSchema,
      }),
    ).rejects.toThrow(/strict schema validation/);
  });
});

