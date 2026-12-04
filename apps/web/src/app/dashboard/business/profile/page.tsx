'use client';

import * as React from 'react';
import {
  BUSINESS_STAGES,
  KENYA_COASTAL_COUNTIES,
  validateSectorProfilePayload,
} from '@bluehub/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DynamicSectorFields } from '@/components/businesses/dynamic-sector-fields';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select, Textarea } from '@/components/ui/form-controls';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import {
  useBusinessCompletenessQuery,
  useMyBusinessesQuery,
} from '@/lib/queries/business';
import { useSectorsQuery } from '@/lib/queries/sectors';

const coreSchema = z.object({
  name: z.string().min(2),
  description: z.string().min(20),
  categoryId: z.string().min(1),
  yearEstablished: z.string().optional(),
  stage: z.enum(['IDEA', 'EARLY', 'GROWTH', 'ESTABLISHED']),
  county: z.string().min(2),
  town: z.string().optional(),
  productsServicesText: z.string().min(2),
  targetCustomers: z.string().optional(),
  websiteUrl: z.string().optional(),
  contactEmail: z.string().optional(),
  contactPhone: z.string().optional(),
  operationalCapacity: z.string().optional(),
  employeeCount: z.string().optional(),
});

type CoreFormValues = z.infer<typeof coreSchema>;

export default function BusinessProfilePage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { data: businesses, isLoading, isError, error, refetch } = useMyBusinessesQuery();
  const { data: sectors } = useSectorsQuery();
  const business = businesses?.[0];
  const completenessQuery = useBusinessCompletenessQuery(business?.id);

  const [sectorData, setSectorData] = React.useState<Record<string, unknown>>({});
  const [sectorErrors, setSectorErrors] = React.useState<Record<string, string>>({});
  const [growthObjectives, setGrowthObjectives] = React.useState('');
  const [seekingFunding, setSeekingFunding] = React.useState(false);
  const [fundingAmountMin, setFundingAmountMin] = React.useState('');
  const [fundingAmountMax, setFundingAmountMax] = React.useState('');
  const [fundingPurpose, setFundingPurpose] = React.useState('');
  const [partnershipInterestsText, setPartnershipInterestsText] = React.useState('');
  const [savingProfile, setSavingProfile] = React.useState(false);

  const coreForm = useForm<CoreFormValues>({
    resolver: zodResolver(coreSchema),
  });

  React.useEffect(() => {
    if (!business) return;
    coreForm.reset({
      name: business.name,
      description: business.description,
      categoryId: business.categoryId,
      yearEstablished: business.yearEstablished ? String(business.yearEstablished) : '',
      stage: business.stage,
      county: business.county,
      town: business.town ?? '',
      productsServicesText: business.productsServices.join(', '),
      targetCustomers: business.targetCustomers ?? '',
      websiteUrl: business.websiteUrl ?? '',
      contactEmail: business.contactEmail ?? '',
      contactPhone: business.contactPhone ?? '',
      operationalCapacity: business.operationalCapacity ?? '',
      employeeCount:
        business.employeeCount !== null && business.employeeCount !== undefined
          ? String(business.employeeCount)
          : '',
    });
    setSectorData(business.profileData?.data ?? {});
    setGrowthObjectives(business.investmentProfile?.growthObjectives ?? '');
    setSeekingFunding(Boolean(business.investmentProfile?.seekingFunding));
    setFundingAmountMin(
      business.investmentProfile?.fundingAmountMin !== null &&
        business.investmentProfile?.fundingAmountMin !== undefined
        ? String(business.investmentProfile.fundingAmountMin)
        : '',
    );
    setFundingAmountMax(
      business.investmentProfile?.fundingAmountMax !== null &&
        business.investmentProfile?.fundingAmountMax !== undefined
        ? String(business.investmentProfile.fundingAmountMax)
        : '',
    );
    setFundingPurpose(business.investmentProfile?.fundingPurpose ?? '');
    setPartnershipInterestsText(
      (business.investmentProfile?.partnershipInterests ?? []).join(', '),
    );
  }, [business, coreForm]);

  const activeSector = React.useMemo(
    () => sectors?.find((s) => s.id === business?.sectorId) ?? null,
    [sectors, business?.sectorId],
  );

  const onSaveCore = async (values: CoreFormValues): Promise<void> => {
    if (!business) return;
    try {
      await apiRequest(`/businesses/${business.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: values.name,
          description: values.description,
          categoryId: values.categoryId,
          yearEstablished: values.yearEstablished ? Number(values.yearEstablished) : undefined,
          stage: values.stage,
          county: values.county,
          town: values.town || undefined,
          productsServices: values.productsServicesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          targetCustomers: values.targetCustomers || undefined,
          websiteUrl: values.websiteUrl || undefined,
          contactEmail: values.contactEmail || undefined,
          contactPhone: values.contactPhone || undefined,
          operationalCapacity: values.operationalCapacity || undefined,
          employeeCount: values.employeeCount ? Number(values.employeeCount) : undefined,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
      notify({ variant: 'success', title: 'Core profile saved' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Could not update profile.',
      });
    }
  };

  const onSaveSectorAndInvestment = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!business) return;
    setSectorErrors({});

    if (activeSector) {
      const check = validateSectorProfilePayload(activeSector.profileSchema, sectorData);
      if (!check.valid) {
        setSectorErrors(check.errors);
        return;
      }
    }

    setSavingProfile(true);
    try {
      await apiRequest(`/businesses/${business.id}/profile`, {
        method: 'PUT',
        body: JSON.stringify({
          sectorData,
          growthObjectives,
          seekingFunding,
          fundingAmountMin: fundingAmountMin ? Number(fundingAmountMin) : undefined,
          fundingAmountMax: fundingAmountMax ? Number(fundingAmountMax) : undefined,
          currency: 'KES',
          fundingPurpose,
          partnershipInterests: partnershipInterestsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['businesses'] });
      notify({ variant: 'success', title: 'Sector & funding profile updated' });
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setSectorErrors(err.fieldErrors);
      }
      notify({
        variant: 'error',
        title: 'Update failed',
        description: err instanceof ApiError ? err.message : 'Unable to save sector profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <DashboardShell>
      {isLoading ? (
        <LoadingState label="Loading business profile..." />
      ) : isError ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Failed to load profile'}
          onRetry={() => void refetch()}
        />
      ) : !business ? (
        <EmptyState title="No business found" description="Register an enterprise first." />
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-navy-900">
                Enterprise & Sector Profile
              </h1>
              <p className="mt-1 text-sm text-coastal-muted">
                {business.sector.name} • {business.category.name}
              </p>
            </div>
            {completenessQuery.data ? (
              <Badge variant={completenessQuery.data.scorePercent >= 80 ? 'teal' : 'warning'}>
                Profile Completeness: {completenessQuery.data.scorePercent}%
              </Badge>
            ) : null}
          </div>

          {completenessQuery.data &&
          (completenessQuery.data.missingCoreFields.length > 0 ||
            completenessQuery.data.missingSectorFields.length > 0 ||
            completenessQuery.data.missingInvestmentFields.length > 0) ? (
            <Card className="border-amber-200 bg-amber-50/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-amber-900">
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  Missing Profile Details
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                {[
                  ...completenessQuery.data.missingCoreFields,
                  ...completenessQuery.data.missingSectorFields,
                  ...completenessQuery.data.missingInvestmentFields,
                ].map((f) => (
                  <Badge key={f} variant="warning">
                    {f}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          ) : completenessQuery.data ? (
            <div className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
              <CheckCircle2 className="h-5 w-5 text-teal-600" />
              All core, sector, and investment profile fields are populated.
            </div>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Core Enterprise Information</CardTitle>
              <CardDescription>
                General profile fields shared across all Blue Economy sectors.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={coreForm.handleSubmit(onSaveCore)} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="name">Business Name *</Label>
                    <Input id="name" {...coreForm.register('name')} />
                  </div>
                  <div>
                    <Label htmlFor="categoryId">Business Category *</Label>
                    <Select id="categoryId" {...coreForm.register('categoryId')}>
                      {(activeSector?.categories ?? [business.category]).map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="description">Description *</Label>
                  <Textarea id="description" {...coreForm.register('description')} />
                </div>

                <div className="grid gap-4 sm:grid-cols-4">
                  <div>
                    <Label htmlFor="county">County *</Label>
                    <Select id="county" {...coreForm.register('county')}>
                      {KENYA_COASTAL_COUNTIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="town">Town</Label>
                    <Input id="town" {...coreForm.register('town')} />
                  </div>
                  <div>
                    <Label htmlFor="stage">Stage *</Label>
                    <Select id="stage" {...coreForm.register('stage')}>
                      {BUSINESS_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="yearEstablished">Year Established</Label>
                    <Input id="yearEstablished" type="number" {...coreForm.register('yearEstablished')} />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="productsServicesText">Products & Services *</Label>
                    <Input id="productsServicesText" {...coreForm.register('productsServicesText')} />
                  </div>
                  <div>
                    <Label htmlFor="targetCustomers">Target Customers</Label>
                    <Input id="targetCustomers" {...coreForm.register('targetCustomers')} />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-4">
                  <div>
                    <Label htmlFor="operationalCapacity">Operational Capacity</Label>
                    <Input id="operationalCapacity" {...coreForm.register('operationalCapacity')} />
                  </div>
                  <div>
                    <Label htmlFor="employeeCount">Employees</Label>
                    <Input id="employeeCount" type="number" {...coreForm.register('employeeCount')} />
                  </div>
                  <div>
                    <Label htmlFor="contactEmail">Business Email</Label>
                    <Input id="contactEmail" type="email" {...coreForm.register('contactEmail')} />
                  </div>
                  <div>
                    <Label htmlFor="contactPhone">Business Phone</Label>
                    <Input id="contactPhone" {...coreForm.register('contactPhone')} />
                  </div>
                </div>

                <Button type="submit" variant="primary" disabled={coreForm.formState.isSubmitting}>
                  {coreForm.formState.isSubmitting ? 'Saving...' : 'Save Core Profile'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sector Attributes & Funding Readiness</CardTitle>
              <CardDescription>
                Dynamic attributes configured by {business.sector.name}, plus growth and funding
                requirements in KES.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={onSaveSectorAndInvestment} className="space-y-6">
                <DynamicSectorFields
                  fields={
                    activeSector?.profileSchema.fields ??
                    business.sector.profileSchema.fields
                  }
                  values={sectorData}
                  errors={sectorErrors}
                  onChange={(k, v) => setSectorData((prev) => ({ ...prev, [k]: v }))}
                />

                <div className="space-y-4 border-t border-coastal-border pt-6">
                  <h4 className="text-sm font-semibold text-navy-900">
                    Growth Objectives & Capital / Partnership Needs
                  </h4>

                  <div>
                    <Label htmlFor="growthObjectives">Growth Objectives</Label>
                    <Textarea
                      id="growthObjectives"
                      value={growthObjectives}
                      onChange={(e) => setGrowthObjectives(e.target.value)}
                    />
                  </div>

                  <div className="flex items-center gap-3 rounded-lg border border-coastal-border bg-slate-50 p-3">
                    <input
                      id="seekingFunding"
                      type="checkbox"
                      checked={seekingFunding}
                      onChange={(e) => setSeekingFunding(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-ocean-600"
                    />
                    <Label htmlFor="seekingFunding">
                      Actively seeking financing or strategic investment
                    </Label>
                  </div>

                  {seekingFunding ? (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <Label htmlFor="fundingAmountMin">Minimum Funding Ask (KES)</Label>
                        <Input
                          id="fundingAmountMin"
                          type="number"
                          min={0}
                          value={fundingAmountMin}
                          onChange={(e) => setFundingAmountMin(e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="fundingAmountMax">Maximum Funding Ask (KES)</Label>
                        <Input
                          id="fundingAmountMax"
                          type="number"
                          min={0}
                          value={fundingAmountMax}
                          onChange={(e) => setFundingAmountMax(e.target.value)}
                        />
                      </div>
                    </div>
                  ) : null}

                  <div>
                    <Label htmlFor="fundingPurpose">Use of Funds / Expansion Plan</Label>
                    <Textarea
                      id="fundingPurpose"
                      value={fundingPurpose}
                      onChange={(e) => setFundingPurpose(e.target.value)}
                    />
                  </div>

                  <div>
                    <Label htmlFor="partnershipInterests">
                      Partnership Interests (comma-separated)
                    </Label>
                    <Input
                      id="partnershipInterests"
                      value={partnershipInterestsText}
                      onChange={(e) => setPartnershipInterestsText(e.target.value)}
                      placeholder="Equipment Leasing, Offtake Partnerships"
                    />
                  </div>
                </div>

                <Button type="submit" variant="teal" disabled={savingProfile}>
                  {savingProfile ? 'Saving...' : 'Save Sector & Investment Profile'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}

