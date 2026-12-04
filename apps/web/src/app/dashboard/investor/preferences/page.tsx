'use client';

import * as React from 'react';
import { BUSINESS_STAGES, KENYA_COASTAL_COUNTIES } from '@bluehub/shared';
import { useQueryClient } from '@tanstack/react-query';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select, Textarea } from '@/components/ui/form-controls';
import { LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useInvestorProfileQuery } from '@/lib/queries/investor';
import { useSectorsQuery } from '@/lib/queries/sectors';

export default function InvestorPreferencesPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const profileQuery = useInvestorProfileQuery();
  const { data: sectors } = useSectorsQuery();

  const [organizationName, setOrganizationName] = React.useState('');
  const [investorType, setInvestorType] = React.useState('Impact Fund');
  const [county, setCounty] = React.useState('Mombasa');
  const [bio, setBio] = React.useState('');
  const [preferredSectorIds, setPreferredSectorIds] = React.useState<string[]>([]);
  const [preferredCounties, setPreferredCounties] = React.useState<string[]>([]);
  const [preferredStages, setPreferredStages] = React.useState<string[]>([]);
  const [minTicketKes, setMinTicketKes] = React.useState('');
  const [maxTicketKes, setMaxTicketKes] = React.useState('');
  const [partnershipTypesText, setPartnershipTypesText] = React.useState('');
  const [investmentThesis, setInvestmentThesis] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const p = profileQuery.data;
    if (!p) return;
    setOrganizationName(p.organizationName);
    setInvestorType(p.investorType);
    setCounty(p.county ?? 'Mombasa');
    setBio(p.bio ?? '');
    setPreferredSectorIds(p.preferredSectors.map((s) => s.id));
    setPreferredCounties(p.preference?.preferredCounties ?? []);
    setPreferredStages(p.preference?.preferredStages ?? []);
    setMinTicketKes(
      p.preference?.minTicketKes !== null && p.preference?.minTicketKes !== undefined
        ? String(p.preference.minTicketKes)
        : '',
    );
    setMaxTicketKes(
      p.preference?.maxTicketKes !== null && p.preference?.maxTicketKes !== undefined
        ? String(p.preference.maxTicketKes)
        : '',
    );
    setPartnershipTypesText((p.preference?.partnershipTypes ?? []).join(', '));
    setInvestmentThesis(p.preference?.investmentThesis ?? '');
  }, [profileQuery.data]);

  const toggleItem = (
    item: string,
    setter: React.Dispatch<React.SetStateAction<string[]>>,
  ): void => {
    setter((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item],
    );
  };

  const handleSave = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/investors/me', {
        method: 'PUT',
        body: JSON.stringify({
          organizationName,
          investorType,
          county,
          bio,
          preferredSectorIds,
          preferredCounties,
          preferredStages,
          minTicketKes: minTicketKes ? Number(minTicketKes) : undefined,
          maxTicketKes: maxTicketKes ? Number(maxTicketKes) : undefined,
          partnershipTypes: partnershipTypesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          investmentThesis,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['investors', 'me'] });
      notify({ variant: 'success', title: 'Investor preferences saved' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof ApiError ? err.message : 'Unable to save preferences.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell>
      {profileQuery.isLoading ? (
        <LoadingState label="Loading investor preferences..." />
      ) : (
        <div className="mx-auto max-w-3xl space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-navy-900">
              Investor Profile & Preferences
            </h1>
            <p className="mt-1 text-sm text-coastal-muted">
              Specify your target Blue Economy sectors, coastal counties, stages, and ticket range.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Mandate & Criteria</CardTitle>
              <CardDescription>Used to tailor your discovery experience.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <Label htmlFor="orgName">Organization / Fund Name *</Label>
                    <Input
                      id="orgName"
                      required
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="invType">Investor Type *</Label>
                    <Select
                      id="invType"
                      value={investorType}
                      onChange={(e) => setInvestorType(e.target.value)}
                    >
                      <option value="Impact Fund">Impact Fund</option>
                      <option value="Angel Investor">Angel Investor</option>
                      <option value="Development Finance">Development Finance</option>
                      <option value="Strategic Corporate Partner">Strategic Corporate Partner</option>
                      <option value="Commercial Lender">Commercial Lender</option>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="bio">Mandate Summary</Label>
                  <Textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} />
                </div>

                <div>
                  <Label>Preferred Sectors</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(sectors ?? []).map((sec) => (
                      <label
                        key={sec.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-coastal-border px-3 py-1.5 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={preferredSectorIds.includes(sec.id)}
                          onChange={() => toggleItem(sec.id, setPreferredSectorIds)}
                        />
                        {sec.name}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <Label>Preferred Coastal Counties</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {KENYA_COASTAL_COUNTIES.map((c) => (
                      <label
                        key={c}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-coastal-border px-3 py-1.5 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={preferredCounties.includes(c)}
                          onChange={() => toggleItem(c, setPreferredCounties)}
                        />
                        {c}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <Label>Preferred Business Stages</Label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {BUSINESS_STAGES.map((st) => (
                      <label
                        key={st}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-coastal-border px-3 py-1.5 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={preferredStages.includes(st)}
                          onChange={() => toggleItem(st, setPreferredStages)}
                        />
                        {st}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="minTicket">Min Ticket (KES)</Label>
                    <Input
                      id="minTicket"
                      type="number"
                      min={0}
                      value={minTicketKes}
                      onChange={(e) => setMinTicketKes(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="maxTicket">Max Ticket (KES)</Label>
                    <Input
                      id="maxTicket"
                      type="number"
                      min={0}
                      value={maxTicketKes}
                      onChange={(e) => setMaxTicketKes(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="partnershipTypes">Partnership Instruments (comma-separated)</Label>
                  <Input
                    id="partnershipTypes"
                    value={partnershipTypesText}
                    onChange={(e) => setPartnershipTypesText(e.target.value)}
                    placeholder="Revenue-Based Financing, Equipment Leasing, Equity"
                  />
                </div>

                <div>
                  <Label htmlFor="thesis">Investment Thesis</Label>
                  <Textarea
                    id="thesis"
                    value={investmentThesis}
                    onChange={(e) => setInvestmentThesis(e.target.value)}
                  />
                </div>

                <Button type="submit" variant="teal" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Preferences'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </DashboardShell>
  );
}

