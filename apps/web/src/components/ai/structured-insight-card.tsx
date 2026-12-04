'use client';

import * as React from 'react';
import type { StructuredInsight } from '@bluehub/shared';
import { AlertTriangle, ArrowRightCircle, CheckCircle2, Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

function confidenceVariant(
  confidence: StructuredInsight['confidence'],
): 'teal' | 'ocean' | 'warning' | 'danger' {
  if (confidence === 'HIGH') return 'teal';
  if (confidence === 'MEDIUM') return 'ocean';
  if (confidence === 'LOW') return 'warning';
  return 'danger';
}

export function StructuredInsightCard({
  insight,
}: {
  insight: StructuredInsight;
}): React.ReactElement {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <CardTitle className="text-base text-navy-900">{insight.title}</CardTitle>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="ocean">{insight.insightType.replace(/_/g, ' ')}</Badge>
            <Badge variant={confidenceVariant(insight.confidence)}>
              Confidence: {insight.confidence.replace(/_/g, ' ')}
            </Badge>
          </div>
        </div>
        <p className="mt-1 text-sm text-slate-600">{insight.summary}</p>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="rounded-lg border border-coastal-border bg-slate-50/70 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-navy-900">
            Observed Finding
          </p>
          <p className="mt-1 text-slate-800">{insight.finding}</p>
        </div>

        {insight.evidence.length > 0 ? (
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-coastal-muted">
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" />
              Supporting Evidence
            </p>
            <ul className="mt-1 space-y-1 text-xs text-slate-700">
              {insight.evidence.map((ev) => (
                <li key={ev}>• {ev}</li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="grid gap-3 border-t border-coastal-border pt-3 sm:grid-cols-2">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-coastal-muted">
              <Info className="h-3.5 w-3.5 text-ocean-600" />
              Why It Matters / Business Impact
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-700">
              {insight.businessImpact}
            </p>
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-navy-900">
              <ArrowRightCircle className="h-3.5 w-3.5 text-teal-600" />
              Recommended Action
            </p>
            <p className="mt-1 text-xs leading-relaxed text-navy-900">
              {insight.recommendedAction}
            </p>
          </div>
        </div>

        {insight.limitations.length > 0 ? (
          <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 p-2.5 text-xs text-amber-900">
            <p className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              Assumptions & Limitations
            </p>
            <ul className="mt-1 space-y-0.5 pl-4 list-disc">
              {insight.limitations.map((lim) => (
                <li key={lim}>{lim}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

