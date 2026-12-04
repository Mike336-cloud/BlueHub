'use client';

import * as React from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { Button } from './button';
import { Card, CardContent } from './card';

export function LoadingState({
  label = 'Loading data...',
}: {
  label?: string;
}): React.ReactElement {
  return (
    <div
      role="status"
      className="flex min-h-[180px] flex-col items-center justify-center gap-3 rounded-xl border border-coastal-border bg-white p-8 text-sm text-coastal-muted"
    >
      <Loader2 className="h-6 w-6 animate-spin text-ocean-600" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}): React.ReactElement {
  return (
    <Card className="border-dashed">
      <CardContent className="flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-3 rounded-full bg-ocean-50 p-3 text-ocean-600">
          <Inbox className="h-6 w-6" />
        </div>
        <h4 className="text-base font-semibold text-navy-900">{title}</h4>
        <p className="mt-1 max-w-md text-sm text-coastal-muted">{description}</p>
        {action ? <div className="mt-4">{action}</div> : null}
      </CardContent>
    </Card>
  );
}

export function ErrorState({
  title = 'Unable to load data',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}): React.ReactElement {
  return (
    <div
      role="alert"
      className="flex flex-col items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-5 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <h4 className="text-sm font-semibold text-red-900">{title}</h4>
          <p className="mt-0.5 text-sm text-red-700">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try Again
        </Button>
      ) : null}
    </div>
  );
}

