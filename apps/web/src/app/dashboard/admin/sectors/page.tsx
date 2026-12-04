'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/form-controls';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useAdminAllSectorsQuery } from '@/lib/queries/admin';

export default function AdminSectorsPage(): React.ReactElement {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const sectorsQuery = useAdminAllSectorsQuery();

  const [slug, setSlug] = React.useState('');
  const [name, setName] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [icon, setIcon] = React.useState('ship');
  const [creating, setCreating] = React.useState(false);

  const [catNameBySector, setCatNameBySector] = React.useState<Record<string, string>>({});

  const handleCreateSector = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest('/sectors', {
        method: 'POST',
        body: JSON.stringify({
          slug: slug.trim(),
          name: name.trim(),
          description: description.trim(),
          icon: icon.trim(),
          profileSchema: {
            version: 1,
            fields: [
              {
                key: 'operationalOverview',
                label: 'Primary Operational Asset / Capacity',
                type: 'text',
                required: true,
              },
            ],
          },
        }),
      });
      setSlug('');
      setName('');
      setDescription('');
      await queryClient.invalidateQueries({ queryKey: ['sectors'] });
      notify({ variant: 'success', title: 'New Blue Economy sector registered' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Create sector failed',
        description: err instanceof ApiError ? err.message : 'Unable to register sector.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleAddCategory = async (sectorId: string): Promise<void> => {
    const catName = (catNameBySector[sectorId] ?? '').trim();
    if (catName.length < 2) return;
    const catSlug = catName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    try {
      await apiRequest(`/sectors/${sectorId}/categories`, {
        method: 'POST',
        body: JSON.stringify({ slug: catSlug, name: catName }),
      });
      setCatNameBySector((prev) => ({ ...prev, [sectorId]: '' }));
      await queryClient.invalidateQueries({ queryKey: ['sectors'] });
      notify({ variant: 'success', title: 'Category added' });
    } catch (err) {
      notify({
        variant: 'error',
        title: 'Failed to add category',
        description: err instanceof ApiError ? err.message : 'Unable to add category.',
      });
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-navy-900">
            Sector Registry Management
          </h1>
          <p className="mt-1 text-sm text-coastal-muted">
            Add new Blue Economy sectors and categories dynamically without redeploying code.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-ocean-600" />
              Register New Sector
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateSector} className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="sec-slug">Slug *</Label>
                <Input
                  id="sec-slug"
                  required
                  placeholder="maritime-transport-logistics"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="sec-name">Sector Name *</Label>
                <Input
                  id="sec-name"
                  required
                  placeholder="Maritime Transport & Logistics"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="sec-icon">Icon Identifier</Label>
                <Input id="sec-icon" value={icon} onChange={(e) => setIcon(e.target.value)} />
              </div>
              <div className="sm:col-span-3">
                <Label htmlFor="sec-desc">Description *</Label>
                <Textarea
                  id="sec-desc"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="sm:col-span-3">
                <Button type="submit" variant="primary" disabled={creating}>
                  {creating ? 'Registering...' : 'Register Sector'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {sectorsQuery.isLoading ? (
          <LoadingState label="Loading sectors..." />
        ) : sectorsQuery.isError ? (
          <ErrorState
            message={
              sectorsQuery.error instanceof Error ? sectorsQuery.error.message : 'Unable to load'
            }
            onRetry={() => void sectorsQuery.refetch()}
          />
        ) : (
          <div className="space-y-4">
            {(sectorsQuery.data ?? []).map((s) => (
              <Card key={s.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base">{s.name}</CardTitle>
                      <CardDescription>Slug: {s.slug}</CardDescription>
                    </div>
                    <Badge variant="teal">{s.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {s.categories.map((c) => (
                      <Badge key={c.id} variant="neutral">
                        {c.name}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex max-w-md gap-2 pt-2">
                    <Input
                      placeholder="New category name..."
                      value={catNameBySector[s.id] ?? ''}
                      onChange={(e) =>
                        setCatNameBySector((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleAddCategory(s.id)}
                    >
                      Add Category
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}

