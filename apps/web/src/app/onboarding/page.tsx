'use client';

import * as React from 'react';
import {
  BUSINESS_STAGES,
  KENYA_COASTAL_COUNTIES,
  validateSectorProfilePayload,
} from '@bluehub/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DynamicSectorFields } from '@/components/businesses/dynamic-sector-fields';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { useSessionQuery } from '@/components/providers/app-providers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select, Textarea } from '@/components/ui/form-controls';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useSectorsQuery } from '@/lib/queries/sectors';

const businessOnboardingSchema = z.object({
  name: z.string().min(2, 'Business name is required'),
  description: z.string().min(20, 'Please enter at least 20 characters describing your enterprise'),
  sectorId: z.string().min(1, 'Select a Blue Economy sector'),
  categoryId: z.string().min(1, 'Select a business category'),
  county: z.string().min(2, 'County is required'),
  town: z.string().optional(),
  stage: z.enum(['IDEA', 'EARLY', 'GROWTH', 'ESTABLISHED']),
  yearEstablished: z.string().optional(),
  productsServicesText: z.string().min(2, 'Enter at least one product or service'),
  operationalCapacity: z.string().optional(),
});

type BusinessOnboardingValues = z.infer<typeof businessOnboardingSchema>;

const investorOnboardingSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  organizationName: z.string().min(2, 'Organization or fund name is required'),
  investorType: z.string().min(2, 'Investor type is required'),
  county: z.string().optional(),
  town: z.string().optional(),
  bio: z.string().min(10, 'Add a short investment or partnership focus summary'),
});

type InvestorOnboardingValues = z.infer<typeof investorOnboardingSchema>;

export default function OnboardingPage(): React.ReactElement {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { data: session, isLoading: sessionLoading } = useSessionQuery();
  const {
    data: sectors,
    isLoading: sectorsLoading,
    isError: sectorsError,
    refetch: refetchSectors,
  } = useSectorsQuery();

  const [sectorData, setSectorData] = React.useState<Record<string, unknown>>({});
  const [sectorErrors, setSectorErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);

  const businessForm = useForm<BusinessOnboardingValues>({
    resolver: zodResolver(businessOnboardingSchema),
    defaultValues: {
      county: 'Mombasa',
      stage: 'EARLY',
      sectorId: '',
      categoryId: '',
    },
  });

  const [selectedInvestorSectors, setSelectedInvestorSectors] = React.useState<string[]>([]);

  const investorForm = useForm<InvestorOnboardingValues>({
    resolver: zodResolver(investorOnboardingSchema),
    defaultValues: {
      fullName: session?.user.profile?.fullName ?? '',
      organizationName: '',
      investorType: 'Impact Fund',
      county: session?.user.profile?.county ?? 'Mombasa',
      town: session?.user.profile?.town ?? '',
      bio: session?.user.profile?.bio ?? '',
    },
  });

  React.useEffect(() => {
    if (!sessionLoading && !session) {
      router.replace('/login');
      return;
    }
    if (session?.user.onboardingCompleted || session?.user.role === 'ADMIN') {
      router.replace('/dashboard');
    }
  }, [session, sessionLoading, router]);

  React.useEffect(() => {
    if (session?.user.profile) {
      investorForm.reset({
        fullName: session.user.profile.fullName,
        organizationName: investorForm.getValues('organizationName') || '',
        investorType: investorForm.getValues('investorType') || 'Impact Fund',
        county: session.user.profile.county ?? 'Mombasa',
        town: session.user.profile.town ?? '',
        bio: session.user.profile.bio ?? '',
      });
    }
  }, [session, investorForm]);

  const selectedSectorId = businessForm.watch('sectorId');
  const selectedSector = React.useMemo(
    () => sectors?.find((s) => s.id === selectedSectorId) ?? null,
    [sectors, selectedSectorId],
  );

  React.useEffect(() => {
    if (sectors && sectors.length > 0 && !selectedSectorId) {
      const firstSector = sectors[0]!;
      businessForm.setValue('sectorId', firstSector.id);
      if (firstSector.categories[0]) {
        businessForm.setValue('categoryId', firstSector.categories[0].id);
      }
    }
  }, [sectors, selectedSectorId, businessForm]);

  const handleBusinessSubmit = async (values: BusinessOnboardingValues): Promise<void> => {
    setSubmitError(null);
    setSectorErrors({});

    if (selectedSector) {
      const check = validateSectorProfilePayload(selectedSector.profileSchema, sectorData);
      if (!check.valid) {
        setSectorErrors(check.errors);
        return;
      }
    }

    try {
      const productsServices = values.productsServicesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await apiRequest('/businesses', {
        method: 'POST',
        body: JSON.stringify({
          name: values.name,
          description: values.description,
          sectorId: values.sectorId,
          categoryId: values.categoryId,
          county: values.county,
          town: values.town || undefined,
          stage: values.stage,
          yearEstablished: values.yearEstablished ? Number(values.yearEstablished) : undefined,
          productsServices,
          operationalCapacity: values.operationalCapacity || undefined,
          sectorData: Object.keys(sectorData).length > 0 ? sectorData : undefined,
        }),
      });

      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      notify({
        variant: 'success',
        title: 'Enterprise profile created',
        description: 'Your business dashboard is ready.',
      });
      router.push('/dashboard');
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setSectorErrors(err.fieldErrors);
      }
      setSubmitError(err instanceof ApiError ? err.message : 'Failed to create enterprise.');
    }
  };

  const handleInvestorSubmit = async (values: InvestorOnboardingValues): Promise<void> => {
    setSubmitError(null);
    try {
      await apiRequest('/users/me/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: values.fullName,
          county: values.county,
          town: values.town,
          bio: values.bio,
        }),
      });
      await apiRequest('/investors/me', {
        method: 'PUT',
        body: JSON.stringify({
          organizationName: values.organizationName,
          investorType: values.investorType,
          county: values.county,
          bio: values.bio,
          preferredSectorIds: selectedInvestorSectors,
          preferredCounties: values.county ? [values.county] : [],
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      notify({
        variant: 'success',
        title: 'Investor onboarding complete',
        description: 'Welcome to your BlueHub investor discovery workspace.',
      });
      router.push('/dashboard');
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Unable to complete onboarding.');
    }
  };

  if (sessionLoading || !session) {
    return (
      <div className="min-h-screen bg-coastal-bg">
        <PublicNavbar />
        <div className="mx-auto max-w-3xl px-4 py-12">
          <LoadingState label="Checking onboarding status..." />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-coastal-bg">
      <PublicNavbar />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Badge variant="ocean">{session.user.role}</Badge>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy-900">
          Complete Your Onboarding
        </h1>

        {session.user.role === 'BUSINESS_OWNER' ? (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Register Your Blue Economy Enterprise</CardTitle>
              <CardDescription>
                Select a sector to dynamically load its tailored profile attributes. Private by
                default.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {sectorsLoading ? (
                <LoadingState label="Loading sector registry..." />
              ) : sectorsError ? (
                <ErrorState
                  message="Could not load sectors."
                  onRetry={() => void refetchSectors()}
                />
              ) : (
                <form
                  onSubmit={businessForm.handleSubmit(handleBusinessSubmit)}
                  className="space-y-5"
                >
                  {submitError ? (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                    >
                      {submitError}
                    </div>
                  ) : null}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="sectorId">Blue Economy Sector *</Label>
                      <Select
                        id="sectorId"
                        {...businessForm.register('sectorId', {
                          onChange: (e) => {
                            const next = sectors?.find((s) => s.id === e.target.value);
                            businessForm.setValue(
                              'categoryId',
                              next?.categories[0]?.id ?? '',
                            );
                            setSectorData({});
                            setSectorErrors({});
                          },
                        })}
                      >
                        {(sectors ?? []).map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div>
                      <Label htmlFor="categoryId">Business Category *</Label>
                      <Select id="categoryId" {...businessForm.register('categoryId')}>
                        {(selectedSector?.categories ?? []).map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="name">Business Name *</Label>
                    <Input
                      id="name"
                      {...businessForm.register('name')}
                      placeholder="e.g. Kilifi Reef Aquaculture Ltd"
                    />
                    {businessForm.formState.errors.name ? (
                      <p className="mt-1 text-xs text-red-600">
                        {businessForm.formState.errors.name.message}
                      </p>
                    ) : null}
                  </div>

                  <div>
                    <Label htmlFor="description">Business Description *</Label>
                    <Textarea
                      id="description"
                      {...businessForm.register('description')}
                      placeholder="Describe operations, target customers, and coastal footprint..."
                    />
                    {businessForm.formState.errors.description ? (
                      <p className="mt-1 text-xs text-red-600">
                        {businessForm.formState.errors.description.message}
                      </p>
                    ) : null}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <Label htmlFor="county">County *</Label>
                      <Select id="county" {...businessForm.register('county')}>
                        {KENYA_COASTAL_COUNTIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="town">Town / General Area</Label>
                      <Input id="town" {...businessForm.register('town')} placeholder="Watamu" />
                    </div>
                    <div>
                      <Label htmlFor="stage">Stage *</Label>
                      <Select id="stage" {...businessForm.register('stage')}>
                        {BUSINESS_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="productsServicesText">
                        Products & Services (comma-separated) *
                      </Label>
                      <Input
                        id="productsServicesText"
                        {...businessForm.register('productsServicesText')}
                        placeholder="Chilled Snapper, Solar Ice"
                      />
                    </div>
                    <div>
                      <Label htmlFor="operationalCapacity">Operational Capacity</Label>
                      <Input
                        id="operationalCapacity"
                        {...businessForm.register('operationalCapacity')}
                        placeholder="e.g. 5 tonnes/month"
                      />
                    </div>
                  </div>

                  {selectedSector ? (
                    <div className="rounded-xl border border-ocean-100 bg-ocean-50/40 p-5">
                      <h3 className="text-sm font-semibold text-navy-900">
                        {selectedSector.name} — Sector Profile Attributes
                      </h3>
                      <p className="mb-4 text-xs text-coastal-muted">
                        Loaded dynamically from the central Sector Registry.
                      </p>
                      <DynamicSectorFields
                        fields={selectedSector.profileSchema.fields}
                        values={sectorData}
                        errors={sectorErrors}
                        onChange={(key, val) =>
                          setSectorData((prev) => ({ ...prev, [key]: val }))
                        }
                      />
                    </div>
                  ) : null}

                  <Button
                    type="submit"
                    variant="primary"
                    disabled={businessForm.formState.isSubmitting}
                  >
                    {businessForm.formState.isSubmitting
                      ? 'Saving enterprise...'
                      : 'Create Business Profile & Enter Dashboard'}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        ) : (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Investor Profile Setup</CardTitle>
              <CardDescription>
                Confirm your contact profile to activate your investor discovery dashboard.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={investorForm.handleSubmit(handleInvestorSubmit)}
                className="space-y-4"
              >
                {submitError ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    {submitError}
                  </div>
                ) : null}

                <div>
                  <Label htmlFor="inv-fullName">Full Name *</Label>
                  <Input id="inv-fullName" {...investorForm.register('fullName')} />
                  {investorForm.formState.errors.fullName ? (
                    <p className="mt-1 text-xs text-red-600">
                      {investorForm.formState.errors.fullName.message}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="inv-org">Organization / Fund Name *</Label>
                    <Input
                      id="inv-org"
                      {...investorForm.register('organizationName')}
                      placeholder="e.g. Blue Coast Impact Ventures"
                    />
                    {investorForm.formState.errors.organizationName ? (
                      <p className="mt-1 text-xs text-red-600">
                        {investorForm.formState.errors.organizationName.message}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <Label htmlFor="inv-type">Investor Type *</Label>
                    <Select id="inv-type" {...investorForm.register('investorType')}>
                      <option value="Impact Fund">Impact Fund</option>
                      <option value="Angel Investor">Angel Investor</option>
                      <option value="Development Finance">Development Finance</option>
                      <option value="Strategic Corporate Partner">Strategic Corporate Partner</option>
                      <option value="Commercial Lender">Commercial Lender</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label>Sectors of Interest</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(sectors ?? []).map((sec) => {
                      const active = selectedInvestorSectors.includes(sec.id);
                      return (
                        <label
                          key={sec.id}
                          className="flex cursor-pointer items-center gap-2 rounded-lg border border-coastal-border bg-white px-3 py-2 text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() =>
                              setSelectedInvestorSectors((prev) =>
                                prev.includes(sec.id)
                                  ? prev.filter((id) => id !== sec.id)
                                  : [...prev, sec.id],
                              )
                            }
                          />
                          {sec.name}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="inv-county">Primary County</Label>
                    <Input id="inv-county" {...investorForm.register('county')} />
                  </div>
                  <div>
                    <Label htmlFor="inv-town">Town / City</Label>
                    <Input id="inv-town" {...investorForm.register('town')} />
                  </div>
                </div>

                <div>
                  <Label htmlFor="inv-bio">Investment / Partnership Focus *</Label>
                  <Textarea
                    id="inv-bio"
                    {...investorForm.register('bio')}
                    placeholder="e.g. Impact capital supporting cold-chain logistics and eco-tourism along Kenya's coast."
                  />
                  {investorForm.formState.errors.bio ? (
                    <p className="mt-1 text-xs text-red-600">
                      {investorForm.formState.errors.bio.message}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  variant="teal"
                  disabled={investorForm.formState.isSubmitting}
                >
                  {investorForm.formState.isSubmitting
                    ? 'Completing onboarding...'
                    : 'Complete Onboarding & Open Dashboard'}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

