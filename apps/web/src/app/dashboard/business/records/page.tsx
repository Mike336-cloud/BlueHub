'use client';

import * as React from 'react';
import { RECORD_TYPES, type RecordType } from '@bluehub/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Archive, Pencil, Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Label, Select } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import {
  type FinancialRecordItem,
  useBusinessRecordsQuery,
  useMyBusinessesQuery,
} from '@/lib/queries/business';
import { formatCurrency, formatShortDate } from '@/lib/utils';

const recordFormSchema = z.object({
  recordType: z.enum(['SALE', 'EXPENSE', 'OPERATIONAL', 'INVENTORY']),
  amount: z.coerce.number().min(0, 'Amount must be 0 or greater'),
  currency: z.string().length(3, 'Use 3-letter currency code (e.g. KES)').default('KES'),
  recordDate: z.string().min(10, 'Select a valid date'),
  category: z.string().max(100).optional(),
  description: z.string().min(2, 'Enter a description').max(500),
});

type RecordFormValues = z.infer<typeof recordFormSchema>;

export default function BusinessRecordsPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { data: businesses, isLoading: bizLoading } = useMyBusinessesQuery();
  const business = businesses?.[0];

  const [page, setPage] = React.useState(1);
  const [recordTypeFilter, setRecordTypeFilter] = React.useState('');
  const [searchFilter, setSearchFilter] = React.useState('');
  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');
  const [editingRecord, setEditingRecord] = React.useState<FinancialRecordItem | null>(null);
  const [archivingRecord, setArchivingRecord] = React.useState<FinancialRecordItem | null>(null);
  const [archivingBusy, setArchivingBusy] = React.useState(false);

  const recordsQuery = useBusinessRecordsQuery(business?.id, {
    page,
    limit: 15,
    recordType: recordTypeFilter || undefined,
    search: searchFilter || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const form = useForm<RecordFormValues>({
    resolver: zodResolver(recordFormSchema),
    defaultValues: {
      recordType: 'SALE',
      currency: 'KES',
      recordDate: new Date().toISOString().slice(0, 10),
    },
  });

  React.useEffect(() => {
    if (editingRecord) {
      form.reset({
        recordType: editingRecord.recordType,
        amount: editingRecord.amount,
        currency: editingRecord.currency,
        recordDate: editingRecord.recordDate,
        category: editingRecord.category ?? '',
        description: editingRecord.description,
      });
    }
  }, [editingRecord, form]);

  const onSubmit = async (values: RecordFormValues): Promise<void> => {
    if (!business) return;
    try {
      if (editingRecord) {
        await apiRequest(`/businesses/${business.id}/records/${editingRecord.id}`, {
          method: 'PATCH',
          body: JSON.stringify(values),
        });
        notify({ variant: 'success', title: 'Record updated' });
        setEditingRecord(null);
      } else {
        await apiRequest(`/businesses/${business.id}/records`, {
          method: 'POST',
          body: JSON.stringify(values),
        });
        notify({ variant: 'success', title: 'Record added' });
      }
      form.reset({
        recordType: 'SALE',
        amount: 0,
        currency: 'KES',
        recordDate: new Date().toISOString().slice(0, 10),
        category: '',
        description: '',
      });
      await queryClient.invalidateQueries({ queryKey: ['businesses', business.id] });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Unable to save record.',
      });
    }
  };

  const handleArchive = async (): Promise<void> => {
    if (!business || !archivingRecord) return;
    setArchivingBusy(true);
    try {
      await apiRequest(`/businesses/${business.id}/records/${archivingRecord.id}`, {
        method: 'DELETE',
      });
      notify({ variant: 'info', title: 'Record archived' });
      setArchivingRecord(null);
      await queryClient.invalidateQueries({ queryKey: ['businesses', business.id] });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Archive failed',
        description: err instanceof ApiError ? err.message : 'Unable to archive record.',
      });
    } finally {
      setArchivingBusy(false);
    }
  };

  const typeBadgeVariant = (t: RecordType) => {
    if (t === 'SALE') return 'teal';
    if (t === 'EXPENSE') return 'warning';
    if (t === 'OPERATIONAL') return 'ocean';
    return 'neutral';
  };

  return (
    <DashboardShell>
      {bizLoading ? (
        <LoadingState label="Loading enterprise..." />
      ) : !business ? (
        <EmptyState title="No business found" description="Create a business profile first." />
      ) : (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Business Records & Ledger
            </h1>
            <p className="mt-1 text-sm text-coastal-muted">
              Record sales, expenses, operational outputs, and inventory values in KES.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4 text-ocean-600" />
                {editingRecord ? 'Edit Business Record' : 'Add Business Record'}
              </CardTitle>
              <CardDescription>
                All figures feed deterministic analytics automatically.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-6">
                <div>
                  <Label htmlFor="recordType">Type *</Label>
                  <Select id="recordType" {...form.register('recordType')}>
                    {RECORD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <Label htmlFor="recordDate">Date *</Label>
                  <Input id="recordDate" type="date" {...form.register('recordDate')} />
                </div>

                <div>
                  <Label htmlFor="amount">Amount *</Label>
                  <Input id="amount" type="number" step="0.01" min={0} {...form.register('amount')} />
                  {form.formState.errors.amount ? (
                    <p className="mt-1 text-xs text-red-600">
                      {form.formState.errors.amount.message}
                    </p>
                  ) : null}
                </div>

                <div>
                  <Label htmlFor="currency">Currency</Label>
                  <Input id="currency" maxLength={3} {...form.register('currency')} />
                </div>

                <div className="sm:col-span-2">
                  <Label htmlFor="category">Category</Label>
                  <Input
                    id="category"
                    placeholder="e.g. Seafood Sales, Cold-Chain"
                    {...form.register('category')}
                  />
                </div>

                <div className="sm:col-span-4">
                  <Label htmlFor="description">Description *</Label>
                  <Input
                    id="description"
                    placeholder="Clear summary of transaction or operational metric"
                    {...form.register('description')}
                  />
                  {form.formState.errors.description ? (
                    <p className="mt-1 text-xs text-red-600">
                      {form.formState.errors.description.message}
                    </p>
                  ) : null}
                </div>

                <div className="flex items-end gap-2 sm:col-span-2">
                  <Button
                    type="submit"
                    variant="primary"
                    className="flex-1"
                    disabled={form.formState.isSubmitting}
                  >
                    {form.formState.isSubmitting
                      ? 'Saving...'
                      : editingRecord
                        ? 'Update Record'
                        : 'Add Record'}
                  </Button>
                  {editingRecord ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setEditingRecord(null);
                        form.reset({
                          recordType: 'SALE',
                          amount: 0,
                          currency: 'KES',
                          recordDate: new Date().toISOString().slice(0, 10),
                          category: '',
                          description: '',
                        });
                      }}
                    >
                      Cancel
                    </Button>
                  ) : null}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <CardTitle className="text-base">Historical Records</CardTitle>
                  <CardDescription>
                    {recordsQuery.data ? `${recordsQuery.data.meta.total} active records` : 'Filter ledger'}
                  </CardDescription>
                </div>
                <div className="grid gap-2 sm:grid-cols-4">
                  <Select
                    aria-label="Filter by record type"
                    value={recordTypeFilter}
                    onChange={(e) => {
                      setRecordTypeFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">All Types</option>
                    {RECORD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </Select>
                  <Input
                    aria-label="Filter start date"
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setPage(1);
                    }}
                  />
                  <Input
                    aria-label="Filter end date"
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setEndDate(e.target.value);
                      setPage(1);
                    }}
                  />
                  <Input
                    aria-label="Search description"
                    placeholder="Search description..."
                    value={searchFilter}
                    onChange={(e) => {
                      setSearchFilter(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {recordsQuery.isLoading ? (
                <LoadingState label="Loading financial records..." />
              ) : recordsQuery.isError ? (
                <ErrorState
                  message={
                    recordsQuery.error instanceof Error
                      ? recordsQuery.error.message
                      : 'Failed to load records'
                  }
                  onRetry={() => void recordsQuery.refetch()}
                />
              ) : !recordsQuery.data || recordsQuery.data.data.length === 0 ? (
                <EmptyState
                  title="No matching records"
                  description="Add a record above or import a CSV spreadsheet."
                />
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-coastal-border text-xs uppercase text-coastal-muted">
                        <tr>
                          <th className="py-3 pr-4">Date</th>
                          <th className="py-3 pr-4">Type</th>
                          <th className="py-3 pr-4">Category</th>
                          <th className="py-3 pr-4">Description</th>
                          <th className="py-3 pr-4 text-right">Amount</th>
                          <th className="py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-coastal-border">
                        {recordsQuery.data.data.map((row) => (
                          <tr key={row.id} className="hover:bg-slate-50">
                            <td className="whitespace-nowrap py-3 pr-4 text-slate-700">
                              {formatShortDate(row.recordDate)}
                            </td>
                            <td className="py-3 pr-4">
                              <Badge variant={typeBadgeVariant(row.recordType)}>
                                {row.recordType}
                              </Badge>
                            </td>
                            <td className="py-3 pr-4 text-slate-600">{row.category ?? '—'}</td>
                            <td className="py-3 pr-4 text-slate-800">
                              {row.description}{' '}
                              {row.isDemoData ? (
                                <Badge variant="warning" className="ml-1">
                                  Demo
                                </Badge>
                              ) : null}
                            </td>
                            <td className="whitespace-nowrap py-3 pr-4 text-right font-medium text-navy-900">
                              {row.recordType === 'OPERATIONAL' || row.recordType === 'INVENTORY'
                                ? row.amount.toLocaleString()
                                : formatCurrency(row.amount, row.currency)}
                            </td>
                            <td className="whitespace-nowrap py-3 text-right">
                              <div className="inline-flex gap-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Edit ${row.description}`}
                                  onClick={() => setEditingRecord(row)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  aria-label={`Archive ${row.description}`}
                                  onClick={() => setArchivingRecord(row)}
                                >
                                  <Archive className="h-4 w-4 text-red-600" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {recordsQuery.data.meta.totalPages > 1 ? (
                    <div className="mt-4 flex items-center justify-between border-t border-coastal-border pt-4 text-sm">
                      <span className="text-coastal-muted">
                        Page {recordsQuery.data.meta.page} of {recordsQuery.data.meta.totalPages}
                      </span>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Previous
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={page >= recordsQuery.data.meta.totalPages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>

          <ConfirmDialog
            open={Boolean(archivingRecord)}
            title="Archive business record?"
            description="Archiving excludes this record from active analytics while preserving the database audit trail."
            confirmLabel="Archive Record"
            isPending={archivingBusy}
            onConfirm={() => void handleArchive()}
            onCancel={() => setArchivingRecord(null)}
          />
        </div>
      )}
    </DashboardShell>
  );
}

