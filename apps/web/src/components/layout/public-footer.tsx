import * as React from 'react';
import Link from 'next/link';
import { BrandLogo } from './brand-logo';

export function PublicFooter(): React.ReactElement {
  return (
    <footer className="border-t border-coastal-border bg-navy-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <BrandLogo darkText={false} />
            <p className="mt-4 max-w-md text-sm text-slate-400">
              Connecting Blue Economy Businesses to Intelligence, Markets and Investment across
              Kenya&apos;s coastal counties and beyond.
            </p>
            <p className="mt-3 text-xs text-slate-500">
              Prototype Notice: Seeded enterprise metrics and opportunities are synthetic
              demonstration data (`isDemoData: true`) and not verified external market figures.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">Platform</h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/sectors" className="hover:text-teal-400">
                  Explore Sectors
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-teal-400">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-teal-400">
                  About BlueHub
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-teal-400">
                  Contact & Enquiries
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
              Get Started
            </h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/register?role=BUSINESS_OWNER" className="hover:text-teal-400">
                  Business Registration
                </Link>
              </li>
              <li>
                <Link href="/register?role=INVESTOR" className="hover:text-teal-400">
                  Investor Registration
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-teal-400">
                  Account Login
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-800 pt-6 text-xs text-slate-500">
          © {new Date().getFullYear()} BlueHub Prototype. Built for coastal Blue Economy
          intelligence and permissioned investment discovery.
        </div>
      </div>
    </footer>
  );
}

