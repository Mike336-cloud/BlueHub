'use client';

import * as React from 'react';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Compass,
  FileCheck2,
  Fish,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react';
import Link from 'next/link';
import { PublicFooter } from '@/components/layout/public-footer';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { useSectorsQuery } from '@/lib/queries/sectors';

function SectorIcon({ icon }: { icon: string }): React.ReactElement {
  if (icon === 'fish') return <Fish className="h-6 w-6 text-ocean-600" />;
  if (icon === 'compass') return <Compass className="h-6 w-6 text-teal-600" />;
  return <Building2 className="h-6 w-6 text-navy-800" />;
}

export default function HomePage(): React.ReactElement {
  const { data: sectors, isLoading, isError, error, refetch } = useSectorsQuery();

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="bg-navy-900 text-white">
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="max-w-3xl">
              <Badge variant="teal" className="mb-4 bg-teal-500/20 text-teal-100">
                Kenya Coastal Blue Economy Prototype
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
                Unlocking the Potential of the Blue Economy.
              </h1>
              <p className="mt-5 text-lg leading-relaxed text-slate-200">
                BlueHub connects coastal businesses, markets and investors through intelligent
                business insights and investment opportunities.
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <Link href="/sectors">
                  <Button variant="teal" size="lg">
                    Explore Opportunities
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/register?role=BUSINESS_OWNER">
                  <Button
                    variant="outline"
                    size="lg"
                    className="border-slate-500 bg-transparent text-white hover:bg-navy-800 hover:text-white"
                  >
                    Register Your Business
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Problem Statement */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
              Turning fragmented coastal records into investment readiness
            </h2>
            <p className="mt-3 text-slate-600">
              Across Mombasa, Kilifi, Kwale, Lamu, Tana River, and Taita-Taveta, promising Blue
              Economy enterprises often operate with disconnected records while impact investors
              struggle to discover verified, permissioned opportunities.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader>
                <BarChart3 className="mb-2 h-6 w-6 text-ocean-600" />
                <CardTitle>Deterministic Performance Tracking</CardTitle>
                <CardDescription>
                  Record or import CSV sales, expenses, and operational metrics in KES with
                  transparent error checks and automated surplus analytics.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <FileCheck2 className="mb-2 h-6 w-6 text-teal-600" />
                <CardTitle>AI-Assisted Readiness Summaries</CardTitle>
                <CardDescription>
                  Receive grounded insights and informational investment-readiness reports that flag
                  missing data without fabricating numbers.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <LockKeyhole className="mb-2 h-6 w-6 text-navy-800" />
                <CardTitle>Consent-Driven Investor Sharing</CardTitle>
                <CardDescription>
                  Keep sensitive records private by default, opt into discovery when ready, and
                  grant or revoke investor access at any time.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </section>

        {/* Sector Overview (Live Registry) */}
        <section className="border-y border-coastal-border bg-white py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-navy-900 sm:text-3xl">
                  Built for multiple Blue Economy sectors
                </h2>
                <p className="mt-2 max-w-2xl text-slate-600">
                  Driven by a central sector registry so future maritime, logistics, and marine
                  environment industries can onboard without rebuilding the platform.
                </p>
              </div>
              <Link href="/sectors">
                <Button variant="outline">View Sector Schemas</Button>
              </Link>
            </div>

            <div className="mt-8">
              {isLoading ? (
                <LoadingState label="Loading active Blue Economy sectors..." />
              ) : isError ? (
                <ErrorState
                  message={
                    error instanceof Error
                      ? error.message
                      : 'Could not reach the BlueHub sector registry.'
                  }
                  onRetry={() => void refetch()}
                />
              ) : (
                <div className="grid gap-6 md:grid-cols-2">
                  {(sectors ?? []).map((sector) => (
                    <Card key={sector.id} className="flex flex-col justify-between">
                      <CardHeader>
                        <div className="flex items-center justify-between">
                          <div className="rounded-lg bg-ocean-50 p-2.5">
                            <SectorIcon icon={sector.icon} />
                          </div>
                          <Badge variant="ocean">
                            {sector.categories.length} categories
                          </Badge>
                        </div>
                        <CardTitle className="mt-3">{sector.name}</CardTitle>
                        <CardDescription>{sector.description}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="flex flex-wrap gap-2">
                          {sector.categories.map((cat) => (
                            <Badge key={cat.id} variant="neutral">
                              {cat.name}
                            </Badge>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* How It Works + Benefits */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-2">
            <Card className="border-ocean-100 bg-ocean-50/40">
              <CardHeader>
                <Badge variant="ocean" className="w-fit">
                  For Coastal Enterprises
                </Badge>
                <CardTitle className="mt-2 text-xl">
                  Organize records, understand margins, and prepare for growth
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-700">
                <p>• Complete a tailored profile driven by your Blue Economy sector.</p>
                <p>• Log sales, expenses, and operational metrics or import CSV spreadsheets.</p>
                <p>• Track revenue trends and operating surplus calculated deterministically.</p>
                <p>• Generate informational investment-readiness reports and manage sharing.</p>
                <div className="pt-3">
                  <Link href="/register?role=BUSINESS_OWNER">
                    <Button variant="primary">Register as Business Owner</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            <Card className="border-teal-100 bg-teal-50/40">
              <CardHeader>
                <Badge variant="teal" className="w-fit">
                  For Investors & Partners
                </Badge>
                <CardTitle className="mt-2 text-xl">
                  Discover opted-in coastal businesses with clear permissions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-slate-700">
                <p>• Filter enterprises by sector, coastal county, stage, and funding ask.</p>
                <p>• Inspect authorized profile summaries and explicitly shared metrics.</p>
                <p>• Bookmark promising enterprises and initiate connection requests.</p>
                <p>• Browse sector procurement and partnership opportunities.</p>
                <div className="pt-3">
                  <Link href="/register?role=INVESTOR">
                    <Button variant="teal">Register as Investor</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Clearly Labelled Demonstration Environment Overview */}
        <section className="border-t border-coastal-border bg-white py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold text-navy-900">
                  Prototype Demonstration Scope
                </h2>
                <p className="text-sm text-coastal-muted">
                  Synthetic demonstration dataset seeded for local evaluation (not real-world
                  market statistics).
                </p>
              </div>
              <Badge variant="warning">
                <ShieldCheck className="h-3.5 w-3.5" />
                Synthetic Demo Data Labelled
              </Badge>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
                    Prototype Sectors (Demo)
                  </p>
                  <p className="mt-1 text-2xl font-bold text-navy-900">2 Active</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Fisheries/Mariculture & Coastal Tourism
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
                    Seeded Demo Enterprises
                  </p>
                  <p className="mt-1 text-2xl font-bold text-navy-900">4 Fictional</p>
                  <p className="mt-1 text-xs text-slate-600">
                    3 Discoverable, 1 Private isolation demo
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
                    Coastal Focus Counties
                  </p>
                  <p className="mt-1 text-2xl font-bold text-navy-900">6 Counties</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Mombasa, Kilifi, Kwale, Lamu, Tana River, Taita-Taveta
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs font-medium uppercase tracking-wide text-coastal-muted">
                    Default Currency
                  </p>
                  <p className="mt-1 text-2xl font-bold text-navy-900">KES</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Multi-currency extensible architecture
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-navy-900 py-14 text-white">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center lg:px-8">
            <div>
              <h2 className="text-2xl font-bold">
                Ready to explore BlueHub&apos;s coastal intelligence workspace?
              </h2>
              <p className="mt-1 text-sm text-slate-300">
                Create an account or sign in with local demonstration credentials.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/login">
                <Button variant="teal">Sign In</Button>
              </Link>
              <Link href="/register">
                <Button
                  variant="outline"
                  className="border-slate-500 bg-transparent text-white hover:bg-navy-800 hover:text-white"
                >
                  Create Account
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}

