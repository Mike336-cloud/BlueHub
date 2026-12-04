import { Injectable, Logger } from '@nestjs/common';

export interface CoastalMarineConditionItem {
  hub: string;
  waveHeightMeters: number | null;
  wavePeriodSeconds: number | null;
  seaSurfaceTempC: number | null;
  observedAt: string;
  source: string;
}

export interface KenyaMacroIndicatorItem {
  indicatorCode: string;
  label: string;
  unit: string;
  latestYear: string | null;
  latestValue: number | null;
  previousYear: string | null;
  previousValue: number | null;
  source: string;
  sourceUrl: string;
}

export interface ExternalMarketDataView {
  integrated: boolean;
  status: 'LIVE' | 'PARTIAL' | 'UNAVAILABLE' | 'FUTURE_INTEGRATION_POINT';
  fetchedAt: string;
  coastalMarineConditions: CoastalMarineConditionItem[];
  kenyaSectorIndicators: KenyaMacroIndicatorItem[];
  plannedSources: string[];
  note: string;
}

/**
 * General city/port reference hubs along Kenya's coast.
 * Deliberately uses broad coastal town references — never productive fishing coordinates.
 */
const COASTAL_REFERENCE_HUBS: Array<{ hub: string; lat: number; lon: number }> = [
  { hub: 'Mombasa Coastal Hub', lat: -4.05, lon: 39.72 },
  { hub: 'Kilifi Creek Hub', lat: -3.63, lon: 39.88 },
  { hub: 'Diani / Kwale Hub', lat: -4.28, lon: 39.61 },
  { hub: 'Lamu Archipelago Hub', lat: -2.27, lon: 40.92 },
];

const WORLD_BANK_INDICATORS: Array<{ code: string; label: string; unit: string }> = [
  { code: 'ER.FSH.AQUA.MT', label: 'Kenya Aquaculture Production', unit: 'metric tons' },
  { code: 'ST.INT.ARVL', label: 'Kenya International Tourism Arrivals', unit: 'arrivals' },
];

const PLANNED_INSTITUTIONAL_SOURCES = [
  'Kenya Marine and Fisheries Research Institute (KMFRI) county catch & mariculture bulletins (requires institutional feed)',
  'Kenya National Bureau of Statistics (KNBS) coastal bed-nights & Blue Economy abstracts (periodic publications)',
  'Kenya Maritime Authority / Port logistics datasets',
];

@Injectable()
export class ExternalMarketFeedsService {
  private readonly logger = new Logger(ExternalMarketFeedsService.name);
  private readonly cacheTtlMs = 30 * 60 * 1000;
  private cached: { expiresAt: number; data: ExternalMarketDataView } | null = null;

  private async fetchCoastalHub(entry: {
    hub: string;
    lat: number;
    lon: number;
  }): Promise<CoastalMarineConditionItem | null> {
    const url =
      `https://marine-api.open-meteo.com/v1/marine` +
      `?latitude=${entry.lat}&longitude=${entry.lon}` +
      `&hourly=wave_height,wave_period,sea_surface_temperature` +
      `&timezone=Africa%2FNairobi&forecast_days=1`;

    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) {
      throw new Error(`Open-Meteo returned HTTP ${res.status}`);
    }
    const json = (await res.json()) as {
      hourly?: {
        time?: string[];
        wave_height?: Array<number | null>;
        wave_period?: Array<number | null>;
        sea_surface_temperature?: Array<number | null>;
      };
    };

    const times = json.hourly?.time ?? [];
    if (times.length === 0) return null;

    // Select current Nairobi local hour slot safely
    const nowHourPrefix = new Date(Date.now() + 3 * 3600 * 1000).toISOString().slice(0, 13);
    let idx = times.findIndex((t) => t.startsWith(nowHourPrefix));
    if (idx < 0) idx = 0;

    return {
      hub: entry.hub,
      waveHeightMeters: json.hourly?.wave_height?.[idx] ?? null,
      wavePeriodSeconds: json.hourly?.wave_period?.[idx] ?? null,
      seaSurfaceTempC: json.hourly?.sea_surface_temperature?.[idx] ?? null,
      observedAt: times[idx] ?? new Date().toISOString(),
      source: 'Open-Meteo Marine API',
    };
  }

  private async fetchWorldBankIndicator(spec: {
    code: string;
    label: string;
    unit: string;
  }): Promise<KenyaMacroIndicatorItem> {
    const url = `https://api.worldbank.org/v2/country/KEN/indicator/${encodeURIComponent(spec.code)}?format=json&per_page=15`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) {
      throw new Error(`World Bank API returned HTTP ${res.status}`);
    }

    const json = (await res.json()) as unknown;
    const rows =
      Array.isArray(json) && Array.isArray(json[1])
        ? (json[1] as Array<{ date?: string; value?: number | null }>)
        : [];

    const validRows = rows.filter(
      (r) => typeof r.value === 'number' && Number.isFinite(r.value) && typeof r.date === 'string',
    );
    const latest = validRows[0];
    const previous = validRows[1];

    return {
      indicatorCode: spec.code,
      label: spec.label,
      unit: spec.unit,
      latestYear: latest?.date ?? null,
      latestValue: latest?.value !== undefined && latest.value !== null ? Math.round(latest.value * 100) / 100 : null,
      previousYear: previous?.date ?? null,
      previousValue: previous?.value !== undefined && previous.value !== null ? Math.round(previous.value * 100) / 100 : null,
      source: 'World Bank Open Data API v2',
      sourceUrl: `https://data.worldbank.org/indicator/${spec.code}?locations=KE`,
    };
  }

  async fetchMarketContext(forceRefresh = false): Promise<ExternalMarketDataView> {
    if (!forceRefresh && this.cached && Date.now() < this.cached.expiresAt) {
      return this.cached.data;
    }

    const marinePromises = COASTAL_REFERENCE_HUBS.map((hub) => this.fetchCoastalHub(hub));
    const wbPromises = WORLD_BANK_INDICATORS.map((ind) => this.fetchWorldBankIndicator(ind));

    const [marineSettled, wbSettled] = await Promise.all([
      Promise.allSettled(marinePromises),
      Promise.allSettled(wbPromises),
    ]);

    const coastalMarineConditions: CoastalMarineConditionItem[] = [];
    for (const r of marineSettled) {
      if (r.status === 'fulfilled' && r.value) {
        coastalMarineConditions.push(r.value);
      } else if (r.status === 'rejected') {
        this.logger.warn(`Marine feed error: ${String(r.reason)}`);
      }
    }

    const kenyaSectorIndicators: KenyaMacroIndicatorItem[] = [];
    for (const r of wbSettled) {
      if (r.status === 'fulfilled' && r.value.latestValue !== null) {
        kenyaSectorIndicators.push(r.value);
      } else if (r.status === 'rejected') {
        this.logger.warn(`World Bank feed error: ${String(r.reason)}`);
      }
    }

    const totalExpected = COASTAL_REFERENCE_HUBS.length + WORLD_BANK_INDICATORS.length;
    const totalSucceeded = coastalMarineConditions.length + kenyaSectorIndicators.length;

    let status: ExternalMarketDataView['status'] = 'UNAVAILABLE';
    if (totalSucceeded === totalExpected) {
      status = 'LIVE';
    } else if (totalSucceeded > 0) {
      status = 'PARTIAL';
    }

    const data: ExternalMarketDataView = {
      integrated: totalSucceeded > 0,
      status,
      fetchedAt: new Date().toISOString(),
      coastalMarineConditions,
      kenyaSectorIndicators,
      plannedSources: PLANNED_INSTITUTIONAL_SOURCES,
      note:
        totalSucceeded > 0
          ? 'Live public feeds connected: Open-Meteo Marine (broad coastal hub coordinates only; no sensitive fishing locations) and World Bank Open Data v2 (source and year stamped).'
          : 'External public APIs are temporarily unreachable; platform analytics remain fully available with zero fabricated external statistics.',
    };

    if (totalSucceeded > 0) {
      this.cached = { expiresAt: Date.now() + this.cacheTtlMs, data };
    }
    return data;
  }
}

