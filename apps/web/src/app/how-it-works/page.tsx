import * as React from 'react';
import { ArrowRight, Database, FileSpreadsheet, Shield, UserCheck } from 'lucide-react';
import Link from 'next/link';
import { PublicFooter } from '@/components/layout/public-footer';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const STEPS = [
  {
    icon: UserCheck,
    title: '1. Role-Specific Onboarding',
    body: 'Register as a Coastal Business Owner or Investor. Business owners choose a sector from the registry and complete tailored profile fields.',
  },
  {
    icon: FileSpreadsheet,
    title: '2. Structured Records & CSV Imports',
    body: 'Log sales, expenses, and operational records in KES or upload CSV files with transparent row-by-row validation and error summaries.',
  },
  {
    icon: Database,
    title: '3. Deterministic Analytics & Readiness',
    body: 'Inspect verified calculations of revenue, expenses, operating surplus, and profile gaps—never altered or invented by AI.',
  },
  {
    icon: Shield,
    title: '4. Permissioned Investor Discovery',
    body: 'Enterprises stay PRIVATE by default, opt into DISCOVERABLE summaries when ready, and grant or revoke specific data scopes per investor.',
  },
];

export default function HowItWorksPage(): React.ReactElement {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-14 sm:px-6 lg:px-8">
        <Badge variant="teal">Workflow & Privacy Model</Badge>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
          How BlueHub Works
        </h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          Every workflow is engineered around verifiable financial calculations and backend-enforced
          data sharing permissions.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <Card key={step.title}>
                <CardHeader>
                  <Icon className="mb-2 h-6 w-6 text-ocean-600" />
                  <CardTitle>{step.title}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-slate-600">{step.body}</CardContent>
              </Card>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/register?role=BUSINESS_OWNER">
            <Button variant="primary">
              Get Started <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/login">
            <Button variant="outline">Log In to Existing Account</Button>
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

