export const STRUCTURED_INSIGHT_SHAPE = [
  'Each object inside structuredInsights / structuredInsight MUST contain:',
  '{',
  '  "title": string (3..200 chars),',
  '  "insightType": one of "PERFORMANCE" | "COST_DRIVER" | "RECOMMENDATION" | "FORECAST" | "READINESS" | "OPPORTUNITY_MATCH" | "COMPARISON" | "DUE_DILIGENCE" | "CONNECTION" | "MARKET_TREND" | "CROSS_SECTOR" | "ECOSYSTEM" | "ADMIN_PLATFORM",',
  '  "summary": string (concise finding overview),',
  '  "finding": string (specific observation backed by context),',
  '  "evidence": string[] (exact figures/fields from supplied context, max 8),',
  '  "businessImpact": string (why this matters),',
  '  "recommendedAction": string (practical next step),',
  '  "confidence": one of "HIGH" | "MEDIUM" | "LOW" | "INSUFFICIENT_DATA",',
  '  "limitations": string[] (assumptions or missing data, max 8)',
  '}',
].join('\n');

export const QA_JSON_SHAPE = [
  'Return valid JSON matching:',
  '{',
  '  "answer": string (min 10 chars),',
  '  "confidence": "HIGH" | "MEDIUM" | "LOW" | "INSUFFICIENT_DATA",',
  '  "evidenceUsed": string[],',
  '  "dataGapsAndLimits": string[],',
  '  "suggestedNextQuestions": string[] (max 5),',
  '  "structuredInsight": <single StructuredInsight object>',
  '}',
  STRUCTURED_INSIGHT_SHAPE,
].join('\n');

export const DUE_DILIGENCE_JSON_SHAPE = [
  'Return valid JSON matching:',
  '{',
  '  "answer": string,',
  '  "confidence": "HIGH" | "MEDIUM" | "LOW" | "INSUFFICIENT_DATA",',
  '  "evidenceUsed": string[],',
  '  "dataGapsAndLimits": string[],',
  '  "suggestedNextQuestions": string[],',
  '  "verifiedPlatformFacts": string[],',
  '  "businessDeclaredClaims": string[],',
  '  "missingOrUnsharedEvidence": string[],',
  '  "recommendedVerificationQuestions": string[],',
  '  "structuredInsight": <single StructuredInsight object with insightType="DUE_DILIGENCE">',
  '}',
  STRUCTURED_INSIGHT_SHAPE,
].join('\n');

export const NARRATIVE_LIST_JSON_SHAPE = [
  'Return valid JSON matching:',
  '{',
  '  "overviewSummary": string (10..1500 chars),',
  '  "structuredInsights": <array of 1..6 StructuredInsight objects>',
  '}',
  STRUCTURED_INSIGHT_SHAPE,
].join('\n');

export const PERFORMANCE_JSON_SHAPE = [
  'Return valid JSON matching:',
  '{',
  '  "executiveSummary": string,',
  '  "recordedFactHighlights": string[],',
  '  "aiObservations": string[],',
  '  "unusualPatterns": string[],',
  '  "missingDataAndUncertainty": string[],',
  '  "operationalFocusAreas": string[],',
  '  "structuredInsights": <array of 1..6 StructuredInsight objects>,',
  '  "prioritizedRecommendations": [{ "priority": "HIGH" | "MEDIUM" | "LOW", "title": string, "observedIssueOrOpportunity": string, "supportingData": string[], "whyItMatters": string, "suggestedAction": string, "assumptionsAndGaps": string }],',
  '  "forecastInterpretation": string,',
  '  "readinessGuidance": string',
  '}',
  STRUCTURED_INSIGHT_SHAPE,
].join('\n');

