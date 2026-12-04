'use client';

import * as React from 'react';
import { Compass, Fish, Layers } from 'lucide-react';
import Link from 'next/link';
import { PublicFooter } from '@/components/layout/public-footer';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { useSectorsQuery } from '@/lib/queries/sectors';

export default function SectorsPage(): React.ReactElement {
  const { data: sectors, isLoading, isError, error, refetch } = useSectorsQuery();

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <Badge variant="ocean">Central Sector Registry</Badge>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy-900">
              Supported Blue Economy Sectors
            </h1>
            <p className="mt-2 max-w-2xl text-slate-600">
              Each sector dynamically defines its business categories and profile schema fields
              without hardcoding industry logic across the platform.
            </p>
          </div>
          <Link href="/register?role=BUSINESS_OWNER">
            <Button variant="primary">Register Your Enterprise</Button>
          </Link>
        </div>

        <div className="mt-10 space-y-6">
          {isLoading ? (
            <LoadingState label="Fetching sector registry..." />
          ) : isError ? (
            <ErrorState
              message={error instanceof Error ? error.message : 'Failed to load sectors'}
              onRetry={() => void refetch()}
            />
          ) : !sectors || sectors.length === 0 ? (
            <EmptyState
              title="No active sectors available"
              description="Active Blue Economy sectors configured by administrators will appear here."
            />
          ) : (
            sectors.map((sector) => (
              <Card key={sector.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-ocean-50 p-2.5 text-ocean-600">
                        {sector.icon === 'fish' ? (
                          <Fish className="h-6 w-6" />
                        ) : sector.icon === 'compass' ? (
                          <Compass className="h-6 w-6 text-teal-600" />
                        ) : (
                          <Layers className="h-6 w-6" />
                        )}
                      </div>
                      <div>
                        <CardTitle>{sector.name}</CardTitle>
                        <p className="text-xs text-coastal-muted">Registry slug: {sector.slug}</p>
                      </div>
                    </div>
                    <Badge variant="teal">{sector.status}</Badge>
                  </div>
                  <CardDescription className="pt-2">{sector.description}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-6 border-t border-coastal-border pt-6 md:grid-cols-2">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-navy-900">
                      Business Categories ({sector.categories.length})
                    </h4>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {sector.categories.map((cat) => (
                        <Badge key={cat.id} variant="neutral">
                          {cat.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-navy-900">
                      Dynamic Profile Attributes ({sector.profileSchema.fields.length})
                    </h4>
                    <ul className="mt-3 space-y-1.5 text-sm text-slate-700">
                      {sector.profileSchema.fields.map((field) => (
                        <li key={field.key} className="flex items-center justify-between gap-2">
                          <span>{field.label}</span>
                          <span className="text-xs text-coastal-muted">
                            {field.type}
                            {field.required ? ' • required' : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

