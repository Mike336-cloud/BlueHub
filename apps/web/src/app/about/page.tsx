import * as React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import Link from 'next/link';
import { PublicFooter } from '@/components/layout/public-footer';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function AboutPage(): React.ReactElement {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">
          About BlueHub
        </h1>
        <p className="mt-4 text-lg text-slate-600">
          BlueHub is an AI-powered Blue Economy business, market, and investment intelligence
          platform built to help coastal enterprises turn everyday operational records into
          credible, permissioned insights.
        </p>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-teal-600">
                <CheckCircle2 className="h-5 w-5" /> What BlueHub Is
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-700">
              <p>• A multi-sector business intelligence and investment-readiness ecosystem.</p>
              <p>• Powered by deterministic TypeScript financial calculations.</p>
              <p>• Privacy-first, with explicit business-controlled sharing grants.</p>
              <p>• Sector-agnostic by design, starting with Kenya&apos;s coastal counties.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-slate-700">
                <XCircle className="h-5 w-5 text-slate-500" /> What BlueHub Is Not
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-700">
              <p>• Not a fisheries-only tool or fish trading marketplace.</p>
              <p>• Not a crowdfunding platform or return-guarantee service.</p>
              <p>• Not an automated loan approval or credit-rating engine.</p>
              <p>• Never collects precise productive fishing GPS locations.</p>
            </CardContent>
          </Card>
        </div>

        <div className="mt-10 flex gap-3">
          <Link href="/sectors">
            <Button variant="ocean">Explore Active Sectors</Button>
          </Link>
          <Link href="/how-it-works">
            <Button variant="outline">How BlueHub Works</Button>
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

