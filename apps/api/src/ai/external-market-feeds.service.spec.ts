import { ExternalMarketFeedsService } from './external-market-feeds.service';

describe('ExternalMarketFeedsService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('parses Open-Meteo Marine and World Bank Kenya JSON responses and caches cleanly', async () => {
    const fetchMock = jest.fn(async (url: string | URL | Request) => {
      const target = String(url);
      if (target.includes('marine-api.open-meteo.com')) {
        return {
          ok: true,
          json: async () => ({
            hourly: {
              time: ['2026-12-04T12:00'],
              wave_height: [1.35],
              wave_period: [8.4],
              sea_surface_temperature: [27.6],
            },
          }),
        } as Response;
      }
      if (target.includes('ER.FSH.AQUA.MT')) {
        return {
          ok: true,
          json: async () => [
            { page: 1 },
            [
              { date: '2022', value: 21540 },
              { date: '2021', value: 19800 },
            ],
          ],
        } as Response;
      }
      return {
        ok: true,
        json: async () => [
          { page: 1 },
          [
            { date: '2020', value: 567800 },
            { date: '2019', value: 2048800 },
          ],
        ],
      } as Response;
    });

    global.fetch = fetchMock as unknown as typeof fetch;

    const svc = new ExternalMarketFeedsService();
    const res = await svc.fetchMarketContext();

    expect(res.integrated).toBe(true);
    expect(res.status).toBe('LIVE');
    expect(res.coastalMarineConditions).toHaveLength(4);
    expect(res.coastalMarineConditions[0]?.waveHeightMeters).toBe(1.35);
    expect(res.kenyaSectorIndicators).toHaveLength(2);
    expect(res.kenyaSectorIndicators[0]?.latestValue).toBe(21540);

    // Second call uses cache (no additional fetch calls)
    const callCountAfterFirst = fetchMock.mock.calls.length;
    await svc.fetchMarketContext(false);
    expect(fetchMock.mock.calls.length).toBe(callCountAfterFirst);
  });

  it('degrades gracefully to UNAVAILABLE when external endpoints fail', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Network down')) as unknown as typeof fetch;

    const svc = new ExternalMarketFeedsService();
    const res = await svc.fetchMarketContext(true);

    expect(res.integrated).toBe(false);
    expect(res.status).toBe('UNAVAILABLE');
    expect(res.coastalMarineConditions).toEqual([]);
    expect(res.kenyaSectorIndicators).toEqual([]);
  });
});

