import type {
  AiBusinessIntelligenceOutput,
  AiDueDiligenceOutput,
  AiPerformanceInsight,
  AiQuestionAnswerOutput,
  AiReadinessNarrative,
  DeterministicBusinessIntelligence,
  PrioritizedRecommendation,
  StructuredInsight,
} from '@bluehub/shared';
import {
  computeBusinessIntelligence,
  type ComputedWhatIfScenario,
} from './business-intelligence.calculator';
import type { SingleBusinessAiContext } from './context-builder.service';

function formatAmount(value: number | null, currency: string): string {
  if (value === null) return 'Not available';
  return `${currency} ${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function buildDeterministicStructuredInsights(
  ctx: SingleBusinessAiContext,
  intel: DeterministicBusinessIntelligence,
): StructuredInsight[] {
  const { business, analytics } = ctx;
  const nowIso = new Date().toISOString();
  const insights: StructuredInsight[] = [];

  insights.push({
    title: 'Operating Margin & Revenue Trajectory',
    insightType: 'PERFORMANCE',
    summary:
      analytics.totalRevenue !== null
        ? `Recorded ${formatAmount(analytics.totalRevenue, analytics.currency)} revenue and ${formatAmount(analytics.operatingSurplus, analytics.currency)} surplus across ${analytics.totalRecords} entries.`
        : 'Revenue and surplus totals are currently unavailable due to incomplete or mixed-currency records.',
    finding:
      intel.revenueChangePercent !== null && intel.previousMonth && intel.latestMonth
        ? `Month-over-month sales moved ${intel.revenueChangePercent >= 0 ? '+' : ''}${intel.revenueChangePercent}% from ${intel.previousMonth} to ${intel.latestMonth}; operating margin sits at ${intel.latestSurplusMarginPercent ?? analytics.surplusMarginPercent ?? 'N/A'}%.`
        : `Enterprise currently has ${analytics.dataQuality.monthsWithSales} month(s) of recorded sales.`,
    evidence: [
      `Total revenue: ${formatAmount(analytics.totalRevenue, analytics.currency)}`,
      `Total expenses: ${formatAmount(analytics.totalExpenses, analytics.currency)}`,
      `Operating surplus: ${formatAmount(analytics.operatingSurplus, analytics.currency)}`,
    ],
    businessImpact:
      analytics.operatingSurplus !== null && analytics.operatingSurplus < 0
        ? 'Negative operating surplus indicates cash outflow risk unless margins improve.'
        : 'Consistent positive margin tracking strengthens cash-flow visibility for partners.',
    recommendedAction:
      analytics.dataQuality.monthsWithSales < 3
        ? 'Log monthly sales and expenses for at least 3 continuous months to unlock trend comparison.'
        : 'Review monthly margin stability and keep logging both cash inflows and operating expenses.',
    confidence: analytics.dataQuality.monthsWithSales >= 3 ? 'HIGH' : 'LOW',
    limitations: analytics.dataQuality.missingDataNotices,
    createdAt: nowIso,
  });

  if (intel.topExpenseCategories[0]) {
    const topCost = intel.topExpenseCategories[0];
    insights.push({
      title: `Primary Expense Driver: ${topCost.category}`,
      insightType: 'COST_DRIVER',
      summary: `${topCost.category} accounts for ${topCost.sharePercent}% of total recorded expenses.`,
      finding: `Across ${topCost.count} expense entry/entries, "${topCost.category}" totaled ${formatAmount(topCost.total, analytics.currency)}.`,
      evidence: intel.topExpenseCategories
        .slice(0, 3)
        .map((c) => `${c.category}: ${formatAmount(c.total, analytics.currency)} (${c.sharePercent}%)`),
      businessImpact: 'Concentrated cost drivers have the largest leverage on monthly operating surplus.',
      recommendedAction: `Audit supplier invoices and unit efficiency inside "${topCost.category}" before scaling volume.`,
      confidence: analytics.recordCounts.EXPENSE >= 3 ? 'MEDIUM' : 'LOW',
      limitations: ['Depends on accurate expense categorization in recorded business entries.'],
      createdAt: nowIso,
    });
  }

  insights.push({
    title: intel.forecast.available ? 'Short-Term Trend Forecast' : 'Forecast Data Requirement Notice',
    insightType: 'FORECAST',
    summary: intel.forecast.available
      ? `Next-month linear projection: ${formatAmount(intel.forecast.nextMonthProjectedRevenue, analytics.currency)} revenue vs ${formatAmount(intel.forecast.nextMonthProjectedExpenses, analytics.currency)} expenses.`
      : intel.forecast.insufficientReason ?? 'Insufficient historical months for a forecast.',
    finding: intel.forecast.available
      ? `Based on ${intel.forecast.basedOnMonths} months, trend-projected surplus is ${formatAmount(intel.forecast.nextMonthProjectedSurplus, analytics.currency)} (band: ${formatAmount(intel.forecast.revenueLowEstimate, analytics.currency)} – ${formatAmount(intel.forecast.revenueHighEstimate, analytics.currency)}).`
      : 'Statistical extrapolation was withheld because operating history is under 3 monthly sales cycles or spans mixed currencies.',
    evidence: [
      `Sales months recorded: ${analytics.dataQuality.monthsWithSales}`,
      `Method: ${intel.forecast.method}`,
    ],
    businessImpact: 'Provides baseline planning ranges while highlighting seasonality uncertainty.',
    recommendedAction: intel.forecast.available
      ? 'Test downside expense or demand shifts in Forecasts & Scenarios before committing capital.'
      : 'Add historical sales and expense months via Records or CSV Import.',
    confidence: intel.forecast.available ? 'MEDIUM' : 'INSUFFICIENT_DATA',
    limitations: intel.forecast.limitations,
    createdAt: nowIso,
  });

  insights.push({
    title: 'Investment Readiness & Profile Quality',
    insightType: 'READINESS',
    summary: `Profile completeness is ${intel.readiness.completenessPercent}% (${ctx.completeness.completedCount}/${ctx.completeness.totalCount} fields).`,
    finding:
      intel.readiness.missingProfileItems.length + intel.readiness.missingOperationalItems.length > 0
        ? `Identified ${intel.readiness.missingProfileItems.length} profile gap(s) and ${intel.readiness.missingOperationalItems.length} operational gap(s) for ${business.name}.`
        : 'Core, sector, and operational profile sections are populated.',
    evidence: [
      `Completeness score: ${intel.readiness.completenessPercent}%`,
      `Minimum 3-month track record: ${intel.readiness.hasMinimumFinancialTrackRecord ? 'Met' : 'Not yet met'}`,
      `Operational records logged: ${analytics.recordCounts.OPERATIONAL}`,
    ],
    businessImpact: 'Complete, evidence-backed profiles reduce friction during investor due diligence.',
    recommendedAction:
      intel.readiness.missingProfileItems[0]
        ? `Complete missing item: ${intel.readiness.missingProfileItems[0]}`
        : 'Generate an updated Investment-Readiness Report and organize supporting receipts.',
    confidence: 'HIGH',
    limitations: ['Profile completeness does not substitute for external financial audits or licensing verification.'],
    createdAt: nowIso,
  });

  return insights;
}

export function buildDeterministicRecommendations(
  ctx: SingleBusinessAiContext,
  intel: DeterministicBusinessIntelligence,
): PrioritizedRecommendation[] {
  const recs: PrioritizedRecommendation[] = [];
  const { analytics, business } = ctx;

  if (analytics.hasMixedCurrencies) {
    recs.push({
      priority: 'HIGH',
      title: 'Standardize Ledger Currency',
      observedIssueOrOpportunity: `Multiple currencies (${analytics.currenciesPresent.join(', ')}) prevent normalized totals.`,
      supportingData: [`Currencies present: ${analytics.currenciesPresent.join(', ')}`],
      whyItMatters: 'Analytics and investors cannot reliably evaluate margins without unified currency records.',
      suggestedAction: 'Review non-KES entries in Records and standardize reporting currency.',
      assumptionsAndGaps: 'Assumes single-currency KES reporting aligns with local accounting.',
    });
  }

  if (intel.unusualActivityAlerts.length > 0 && !analytics.hasMixedCurrencies) {
    recs.push({
      priority: 'HIGH',
      title: 'Investigate Activity Variance & Margin Pressure',
      observedIssueOrOpportunity: intel.unusualActivityAlerts[0]!,
      supportingData: intel.unusualActivityAlerts.slice(0, 3),
      whyItMatters: 'Sudden expense jumps or deficit months erode working capital.',
      suggestedAction: 'Inspect invoices during flagged months and validate whether spikes came from one-off stock purchases or recurring cost increases.',
      assumptionsAndGaps: 'Requires transaction-level descriptions and supplier receipts to isolate root cause.',
    });
  }

  if (intel.topExpenseCategories[0]) {
    const top = intel.topExpenseCategories[0];
    recs.push({
      priority: 'MEDIUM',
      title: `Review "${top.category}" Cost Efficiency`,
      observedIssueOrOpportunity: `"${top.category}" represents ${top.sharePercent}% of total expenses.`,
      supportingData: [`Category total: ${formatAmount(top.total, analytics.currency)} across ${top.count} entries`],
      whyItMatters: 'Small efficiency gains in your largest cost pool meaningfully improve operating surplus.',
      suggestedAction: `Benchmark unit costs or supplier terms within "${top.category}" over the next cycle.`,
      assumptionsAndGaps: 'Assumes expense categories accurately group recurring operational outlays.',
    });
  }

  if (!intel.readiness.hasOperationalRecords) {
    recs.push({
      priority: 'MEDIUM',
      title: 'Log Operational Output & Inventory Indicators',
      observedIssueOrOpportunity: 'Zero OPERATIONAL records logged alongside financial transactions.',
      supportingData: [`OPERATIONAL count: ${analytics.recordCounts.OPERATIONAL}`, `INVENTORY count: ${analytics.recordCounts.INVENTORY}`],
      whyItMatters: `In ${business.sectorName}, capacity utilization and throughput help validate revenue sustainability.`,
      suggestedAction: 'Add monthly OPERATIONAL metrics (e.g., kg processed or guest trips) via Records or CSV Import.',
      assumptionsAndGaps: 'Non-financial capacity records rely on consistent owner logging.',
    });
  }

  if (intel.readiness.missingProfileItems.length > 0) {
    recs.push({
      priority: 'LOW',
      title: 'Close Remaining Profile & Investor-Readiness Gaps',
      observedIssueOrOpportunity: `${intel.readiness.missingProfileItems.length} profile field(s) remain unpopulated.`,
      supportingData: intel.readiness.missingProfileItems.slice(0, 4),
      whyItMatters: 'Permitted investors inspect sector attributes and funding purpose before initiating conversations.',
      suggestedAction: 'Update missing Business Profile attributes and review Sharing & Privacy toggles.',
      assumptionsAndGaps: 'Completeness indicates field presence, not external third-party verification.',
    });
  }

  return recs.slice(0, 5);
}

export function buildFallbackPerformanceInsight(
  ctx: SingleBusinessAiContext,
  computedIntel?: DeterministicBusinessIntelligence,
): AiBusinessIntelligenceOutput {
  const intel = computedIntel ?? computeBusinessIntelligence(ctx);
  const { business, analytics, completeness, identifiedDataGaps } = ctx;
  const facts: string[] = [
    `Sector & location: ${business.sectorName} (${business.categoryName}) operating in ${business.county}${business.town ? `, ${business.town}` : ''}.`,
    `Profile completeness is ${completeness.scorePercent}% (${completeness.completedCount} of ${completeness.totalCount} fields populated).`,
    `Recorded ${analytics.totalRecords} total entries (${analytics.recordCounts.SALE} sales, ${analytics.recordCounts.EXPENSE} expenses, ${analytics.recordCounts.OPERATIONAL} operational, ${analytics.recordCounts.INVENTORY} inventory).`,
  ];

  if (analytics.totalRevenue !== null) {
    facts.push(`Deterministic total revenue: ${formatAmount(analytics.totalRevenue, analytics.currency)}.`);
  }
  if (analytics.totalExpenses !== null) {
    facts.push(`Deterministic total expenses: ${formatAmount(analytics.totalExpenses, analytics.currency)}.`);
  }
  if (analytics.operatingSurplus !== null) {
    facts.push(
      `Deterministic operating surplus: ${formatAmount(analytics.operatingSurplus, analytics.currency)}${analytics.surplusMarginPercent !== null ? ` (${analytics.surplusMarginPercent}% margin)` : ''}.`,
    );
  }

  const observations: string[] = [
    '[Deterministic Fallback Summary — Live LLM provider unavailable or unconfigured]',
  ];
  if (intel.revenueChangePercent !== null && intel.previousMonth && intel.latestMonth) {
    observations.push(
      `Month-over-month recorded sales changed ${intel.revenueChangePercent >= 0 ? '+' : ''}${intel.revenueChangePercent}% from ${intel.previousMonth} to ${intel.latestMonth}.`,
    );
  } else {
    observations.push(
      'Fewer than two months of financial records are available; multi-month trend direction cannot be assessed yet.',
    );
  }

  const structuredInsights = buildDeterministicStructuredInsights(ctx, intel);
  const prioritizedRecommendations = buildDeterministicRecommendations(ctx, intel);

  return {
    executiveSummary:
      `[Deterministic Fallback] ${business.name} has ${analytics.totalRecords} recorded entries` +
      (analytics.periodStart && analytics.periodEnd
        ? ` spanning ${analytics.periodStart} to ${analytics.periodEnd}`
        : '') +
      `. Profile completeness stands at ${completeness.scorePercent}%. Live LLM commentary is unavailable because no AI API key is configured or the provider is unreachable.`,
    recordedFactHighlights: facts,
    aiObservations: observations,
    unusualPatterns:
      intel.unusualActivityAlerts.length > 0
        ? intel.unusualActivityAlerts
        : ['No deficit months or mixed-currency anomalies detected in the supplied ledger.'],
    missingDataAndUncertainty:
      identifiedDataGaps.length > 0
        ? identifiedDataGaps
        : ['No critical profile or financial record gaps flagged for the current period.'],
    operationalFocusAreas: prioritizedRecommendations.map((r) => `${r.title}: ${r.suggestedAction}`),
    structuredInsights,
    prioritizedRecommendations,
    forecastInterpretation: intel.forecast.available
      ? `[Deterministic Fallback] Linear trend across ${intel.forecast.basedOnMonths} months projects next-month revenue around ${formatAmount(intel.forecast.nextMonthProjectedRevenue, analytics.currency)} and surplus around ${formatAmount(intel.forecast.nextMonthProjectedSurplus, analytics.currency)}, subject to coastal seasonality.`
      : `[Deterministic Fallback] ${intel.forecast.insufficientReason ?? 'Forecast withheld due to insufficient monthly history.'}`,
    readinessGuidance: `[Deterministic Fallback] Completeness sits at ${intel.readiness.completenessPercent}%. Focus next on preparing ${intel.readiness.documentPreparationChecklist[0] ?? 'reconciled revenue and expense documentation'}.`,
  };
}

export function buildFallbackScenarioInterpretation(
  ctx: SingleBusinessAiContext,
  scenario: ComputedWhatIfScenario,
): { aiCommentary: string; structuredInsight: StructuredInsight } {
  const currency = scenario.currency;
  const commentary = scenario.available
    ? `[Deterministic Fallback] Applying your sensitivity inputs to ${ctx.business.name}'s recent monthly baseline changes monthly operating surplus from ${formatAmount(scenario.baselineMonthlySurplus, currency)} to ${formatAmount(scenario.scenarioMonthlySurplus, currency)} (${scenario.deltaMonthlySurplus !== null && scenario.deltaMonthlySurplus >= 0 ? '+' : ''}${formatAmount(scenario.deltaMonthlySurplus, currency)} per month), or ${formatAmount(scenario.projectedHorizonSurplus, currency)} across ${scenario.horizonMonths} month(s).`
    : `[Deterministic Fallback] ${scenario.insufficientReason ?? 'Cannot run simulation without single-currency monthly baseline records.'}`;

  return {
    aiCommentary: commentary,
    structuredInsight: {
      title: scenario.available ? `${scenario.horizonMonths}-Month What-If Sensitivity` : 'Scenario Baseline Required',
      insightType: 'FORECAST',
      summary: commentary,
      finding: scenario.available
        ? `Scenario monthly revenue ${formatAmount(scenario.scenarioMonthlyRevenue, currency)} vs expenses ${formatAmount(scenario.scenarioMonthlyExpenses, currency)}.`
        : scenario.insufficientReason ?? 'Insufficient data for baseline.',
      evidence: scenario.assumptions,
      businessImpact: scenario.available
        ? `Estimated horizon surplus across ${scenario.horizonMonths} month(s): ${formatAmount(scenario.projectedHorizonSurplus, currency)}.`
        : 'Baseline financial entries are needed to quantify margin sensitivity.',
      recommendedAction: scenario.available
        ? 'Validate whether supplier contracts or pricing assumptions support these percentage shifts.'
        : 'Record at least one complete month of SALES and EXPENSE entries.',
      confidence: scenario.available ? 'MEDIUM' : 'INSUFFICIENT_DATA',
      limitations: scenario.limitations,
      createdAt: new Date().toISOString(),
    },
  };
}

export function buildFallbackBusinessQa(
  ctx: SingleBusinessAiContext,
  intel: DeterministicBusinessIntelligence,
  question: string,
): AiQuestionAnswerOutput {
  const { business, analytics } = ctx;
  const lower = question.toLowerCase();
  let answer = `[Deterministic Fallback] Based on ${business.name}'s stored records (${analytics.totalRecords} entries, ${intel.readiness.completenessPercent}% profile completeness): Total revenue is ${formatAmount(analytics.totalRevenue, analytics.currency)}, total expenses are ${formatAmount(analytics.totalExpenses, analytics.currency)}, and operating surplus is ${formatAmount(analytics.operatingSurplus, analytics.currency)}.`;

  if (lower.includes('expense') || lower.includes('cost')) {
    answer = intel.topExpenseCategories[0]
      ? `[Deterministic Fallback] Largest recorded expense category is "${intel.topExpenseCategories[0].category}" (${intel.topExpenseCategories[0].sharePercent}% of total expenses, ${formatAmount(intel.topExpenseCategories[0].total, analytics.currency)}).${intel.expenseChangePercent !== null ? ` Recent month-over-month expenses changed ${intel.expenseChangePercent >= 0 ? '+' : ''}${intel.expenseChangePercent}%.` : ''}`
      : '[Deterministic Fallback] No categorized expense entries were found in your current ledger.';
  } else if (lower.includes('investor') || lower.includes('readiness') || lower.includes('prepare')) {
    answer = `[Deterministic Fallback] Readiness checklist for ${business.name}: Completeness is ${intel.readiness.completenessPercent}%. Key preparation items: ${intel.readiness.documentPreparationChecklist.slice(0, 2).join(' | ')}`;
  } else if (lower.includes('trend') || lower.includes('forecast') || lower.includes('revenue')) {
    answer = intel.revenueChangePercent !== null
      ? `[Deterministic Fallback] Latest month sales changed ${intel.revenueChangePercent >= 0 ? '+' : ''}${intel.revenueChangePercent}% (${intel.previousMonth} to ${intel.latestMonth}). ${intel.forecast.available ? `Linear trend estimates next month at ${formatAmount(intel.forecast.nextMonthProjectedRevenue, analytics.currency)}.` : intel.forecast.insufficientReason ?? ''}`
      : '[Deterministic Fallback] Multi-month sales history is insufficient to establish a directional trend yet.';
  }

  return {
    answer,
    confidence: analytics.totalRecords >= 4 ? 'MEDIUM' : 'LOW',
    evidenceUsed: [
      `Revenue: ${formatAmount(analytics.totalRevenue, analytics.currency)}`,
      `Expenses: ${formatAmount(analytics.totalExpenses, analytics.currency)}`,
      `Completeness: ${intel.readiness.completenessPercent}%`,
    ],
    dataGapsAndLimits: ctx.identifiedDataGaps.slice(0, 6),
    suggestedNextQuestions: [
      'Which expense category should I review first to improve operating margin?',
      'What information is missing before approaching coastal investors?',
      'What trends appear in my recent monthly records?',
    ],
    structuredInsight: buildDeterministicStructuredInsights(ctx, intel)[0]!,
  };
}

export function buildFallbackDueDiligenceQa(params: {
  businessName: string;
  verifiedFacts: string[];
  declaredClaims: string[];
  missingEvidence: string[];
  verificationQuestions: string[];
}): AiDueDiligenceOutput {
  return {
    answer: `[Deterministic Fallback] Available permitted data for ${params.businessName}: ${params.verifiedFacts.slice(0, 3).join('; ') || 'No platform-calculated financial metrics shared yet.'} Note: owner-declared profile items remain self-reported until independently verified.`,
    confidence: params.verifiedFacts.length >= 2 ? 'MEDIUM' : 'LOW',
    evidenceUsed: [...params.verifiedFacts.slice(0, 3), ...params.declaredClaims.slice(0, 2)],
    dataGapsAndLimits: params.missingEvidence,
    suggestedNextQuestions: params.verificationQuestions.slice(0, 4),
    structuredInsight: {
      title: `Due Diligence Snapshot: ${params.businessName}`,
      insightType: 'DUE_DILIGENCE',
      summary: `Summary based strictly on permitted scopes for ${params.businessName}.`,
      finding:
        params.missingEvidence.length > 0
          ? `${params.missingEvidence.length} information gap(s) or unshared scope(s) identified.`
          : 'All permitted summary categories are populated.',
      evidence: params.verifiedFacts.slice(0, 4),
      businessImpact: 'Separates verified platform records from unverified owner claims prior to capital commitment.',
      recommendedAction: params.verificationQuestions[0] ?? 'Request missing documentation via BlueHub connection workflow.',
      confidence: params.verifiedFacts.length >= 2 ? 'MEDIUM' : 'LOW',
      limitations: ['Does not represent audited statements or investment advice.'],
      createdAt: new Date().toISOString(),
    },
    verifiedPlatformFacts: params.verifiedFacts,
    businessDeclaredClaims: params.declaredClaims,
    missingOrUnsharedEvidence: params.missingEvidence,
    recommendedVerificationQuestions: params.verificationQuestions,
  };
}

export function buildFallbackReadinessNarrative(
  ctx: SingleBusinessAiContext,
): AiReadinessNarrative {
  const { business, analytics, completeness, identifiedDataGaps } = ctx;

  const strengths: string[] = [];
  if (completeness.scorePercent >= 75) {
    strengths.push(
      `Strong profile completeness (${completeness.scorePercent}%) across core and ${business.sectorName} attributes.`,
    );
  }
  if (analytics.hasSufficientFinancialData && (analytics.operatingSurplus ?? 0) > 0) {
    strengths.push(
      `Positive deterministic operating surplus of ${formatAmount(analytics.operatingSurplus, analytics.currency)} across ${analytics.dataQuality.monthsWithSales} sales month(s).`,
    );
  }
  if (business.productsServices.length > 0) {
    strengths.push(`Defined offerings: ${business.productsServices.join(', ')}.`);
  }
  if (strengths.length === 0) {
    strengths.push('Enterprise profile established on BlueHub with initial coastal sector classification.');
  }

  const assessmentAreas: string[] = [
    'Independent verification of underlying receipts, bank statements, and tax compliance records.',
    'Review of coastal operational licensing, environmental compliance, and cold-chain/safety standards.',
  ];
  if (business.investmentProfile?.seekingFunding) {
    assessmentAreas.push(
      'Detailed capital deployment schedule and repayment/partnership terms aligned with cashflow seasonality.',
    );
  }

  return {
    overviewNarrative: `[Deterministic Readiness Summary] ${business.name} is a ${business.stage.toLowerCase()}-stage enterprise in ${business.county} operating within ${business.sectorName} (${business.categoryName}). This structured summary reflects only deterministic records currently stored in BlueHub.`,
    strengthsSupportedByData: strengths,
    identifiedInformationGaps:
      identifiedDataGaps.length > 0
        ? identifiedDataGaps
        : ['No major profile or record gaps detected in the current snapshot.'],
    areasRequiringFurtherAssessment: assessmentAreas,
    sectorContextCommentary: `Operating in ${business.sectorName} (${business.categoryName}) in ${business.county}. Operational capacity reported: ${business.operationalCapacity ?? 'Not yet specified'}.`,
  };
}

export function buildFallbackNarrativeSummary(
  overviewSummary: string,
  structuredInsights: StructuredInsight[],
): { overviewSummary: string; structuredInsights: StructuredInsight[] } {
  return { overviewSummary, structuredInsights };
}

export function ensureUpgradedPerformanceFields(
  raw: AiPerformanceInsight & Partial<AiBusinessIntelligenceOutput>,
  ctx: SingleBusinessAiContext,
  intel: DeterministicBusinessIntelligence,
): AiBusinessIntelligenceOutput {
  const fallback = buildFallbackPerformanceInsight(ctx, intel);
  return {
    executiveSummary: raw.executiveSummary,
    recordedFactHighlights: raw.recordedFactHighlights,
    aiObservations: raw.aiObservations,
    unusualPatterns: raw.unusualPatterns,
    missingDataAndUncertainty: raw.missingDataAndUncertainty,
    operationalFocusAreas: raw.operationalFocusAreas,
    structuredInsights:
      raw.structuredInsights && raw.structuredInsights.length > 0
        ? raw.structuredInsights
        : fallback.structuredInsights,
    prioritizedRecommendations:
      raw.prioritizedRecommendations && raw.prioritizedRecommendations.length > 0
        ? raw.prioritizedRecommendations
        : fallback.prioritizedRecommendations,
    forecastInterpretation: raw.forecastInterpretation ?? fallback.forecastInterpretation,
    readinessGuidance: raw.readinessGuidance ?? fallback.readinessGuidance,
  };
}


