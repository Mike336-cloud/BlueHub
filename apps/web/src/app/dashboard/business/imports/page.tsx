'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Download, Upload } from 'lucide-react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { API_BASE_URL, ApiError, apiRequest } from '@/lib/api-client';
import {
  type DataImportItem,
  useBusinessImportsQuery,
  useMyBusinessesQuery,
} from '@/lib/queries/business';
import { formatShortDate } from '@/lib/utils';

export default function BusinessImportsPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { data: businesses, isLoading: bizLoading } = useMyBusinessesQuery();
  const business = businesses?.[0];
  const importsQuery = useBusinessImportsQuery(business?.id);

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const [latestResult, setLatestResult] = React.useState<DataImportItem | null>(null);

  const handleDownloadTemplate = async (): Promise<void> => {
    if (!business) return;
    const res = await fetch(`${API_BASE_URL}/businesses/${business.id}/imports/template`, {
      credentials: 'include',
    });
    if (!res.ok) {
      notify({ variant: 'error', title: 'Template download failed' });
      return;
    }
    const text = await res.text();
    const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bluehub-records-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleUpload = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!business || !selectedFile) return;

    const formData = new FormData();
    formData.append('file', selectedFile);

    setUploading(true);
    try {
      const result = await apiRequest<DataImportItem>(
        `/businesses/${business.id}/imports`,
        {
          method: 'POST',
          body: formData,
        },
      );
      setLatestResult(result);
      setSelectedFile(null);
      await queryClient.invalidateQueries({ queryKey: ['businesses', business.id] });
      notify({
        variant: result.rejectedRows > 0 ? 'info' : 'success',
        title: `Import ${result.status.replace(/_/g, ' ').toLowerCase()}`,
        description: `${result.acceptedRows} accepted, ${result.rejectedRows} rejected.`,
      });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'CSV upload failed',
        description: err instanceof ApiError ? err.message : 'Unable to parse CSV file.',
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <DashboardShell>
      {bizLoading ? (
        <LoadingState label="Loading enterprise..." />
      ) : !business ? (
        <EmptyState title="No business found" description="Create a business profile first." />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-navy-900">
                CSV Records Import
              </h1>
              <p className="mt-1 text-sm text-coastal-muted">
                Upload `.csv` spreadsheets (max 2 MB / 2,000 rows). Invalid rows are flagged
                explicitly and never silently discarded.
              </p>
            </div>
            <Button type="button" variant="outline" onClick={() => void handleDownloadTemplate()}>
              <Download className="h-4 w-4" />
              Download CSV Template
            </Button>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Upload CSV Spreadsheet</CardTitle>
              <CardDescription>
                Required columns: <code>date</code> (YYYY-MM-DD), <code>recordType</code> (SALE,
                EXPENSE, OPERATIONAL, INVENTORY), <code>amount</code>, <code>description</code>.
                Optional: <code>currency</code> (default KES), <code>category</code>.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUpload} className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <input
                  type="file"
                  accept=".csv,text/csv"
                  aria-label="Select CSV file"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  className="block w-full rounded-lg border border-coastal-border bg-white p-2 text-sm text-slate-700 file:mr-4 file:rounded-md file:border-0 file:bg-ocean-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-ocean-600 hover:file:bg-ocean-100"
                />
                <Button type="submit" variant="primary" disabled={!selectedFile || uploading}>
                  <Upload className="h-4 w-4" />
                  {uploading ? 'Validating & Importing...' : 'Upload CSV'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {latestResult ? (
            <Card
              className={
                latestResult.rejectedRows > 0
                  ? 'border-amber-200 bg-amber-50/40'
                  : 'border-teal-200 bg-teal-50/40'
              }
            >
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2 text-base">
                    {latestResult.rejectedRows > 0 ? (
                      <AlertCircle className="h-5 w-5 text-amber-600" />
                    ) : (
                      <CheckCircle2 className="h-5 w-5 text-teal-600" />
                    )}
                    Latest Import Summary: {latestResult.fileName}
                  </CardTitle>
                  <Badge variant={latestResult.rejectedRows > 0 ? 'warning' : 'teal'}>
                    {latestResult.status}
                  </Badge>
                </div>
                <CardDescription>
                  Total Rows: {latestResult.totalRows} • Accepted: {latestResult.acceptedRows} •
                  Rejected: {latestResult.rejectedRows}
                </CardDescription>
              </CardHeader>
              {latestResult.rowErrors.length > 0 ? (
                <CardContent>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-900">
                    Rejected Rows & Validation Errors
                  </h4>
                  <div className="overflow-x-auto rounded-lg border border-amber-200 bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-amber-200 bg-amber-50 text-amber-900">
                        <tr>
                          <th className="p-2.5">Row #</th>
                          <th className="p-2.5">Validation Errors</th>
                          <th className="p-2.5">Raw Input</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-amber-100">
                        {latestResult.rowErrors.map((err) => (
                          <tr key={err.rowNumber}>
                            <td className="p-2.5 font-semibold text-navy-900">{err.rowNumber}</td>
                            <td className="p-2.5 text-red-700">{err.errors.join('; ')}</td>
                            <td className="p-2.5 font-mono text-slate-600">
                              {JSON.stringify(err.raw)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              ) : null}
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Import History</CardTitle>
            </CardHeader>
            <CardContent>
              {importsQuery.isLoading ? (
                <LoadingState label="Loading import history..." />
              ) : importsQuery.isError ? (
                <ErrorState
                  message={
                    importsQuery.error instanceof Error
                      ? importsQuery.error.message
                      : 'Unable to load import history'
                  }
                  onRetry={() => void importsQuery.refetch()}
                />
              ) : !importsQuery.data || importsQuery.data.data.length === 0 ? (
                <EmptyState
                  title="No CSV imports yet"
                  description="Upload a CSV spreadsheet above to inspect import summaries here."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-coastal-border text-xs uppercase text-coastal-muted">
                      <tr>
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 pr-4">File</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 pr-4">Accepted / Total</th>
                        <th className="py-2.5 text-right">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-coastal-border">
                      {importsQuery.data.data.map((imp) => (
                        <tr key={imp.id}>
                          <td className="py-2.5 pr-4 text-slate-600">
                            {formatShortDate(imp.createdAt)}
                          </td>
                          <td className="py-2.5 pr-4 font-medium text-navy-900">{imp.fileName}</td>
                          <td className="py-2.5 pr-4">
                            <Badge
                              variant={
                                imp.status === 'COMPLETED'
                                  ? 'teal'
                                  : imp.status === 'FAILED'
                                    ? 'danger'
                                    : 'warning'
                              }
                            >
                              {imp.status}
                            </Badge>
                          </td>
                          <td className="py-2.5 pr-4 text-slate-700">
                            {imp.acceptedRows} / {imp.totalRows} ({imp.rejectedRows} rejected)
                          </td>
                          <td className="py-2.5 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setLatestResult(imp)}
                            >
                              Inspect
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}

