'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bookmark,
  Briefcase,
  Building2,
  Compass,
  FileCheck2,
  FileSpreadsheet,
  Handshake,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  Receipt,
  ScrollText,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSessionQuery } from '@/components/providers/app-providers';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import { BrandLogo } from './brand-logo';

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const BUSINESS_OWNER_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/business/profile', label: 'Business Profile', icon: Building2 },
  { href: '/dashboard/business/records', label: 'Records', icon: Receipt },
  { href: '/dashboard/business/imports', label: 'CSV Import', icon: FileSpreadsheet },
  { href: '/dashboard/business/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/dashboard/business/intelligence', label: 'AI Insights', icon: Sparkles },
  { href: '/dashboard/business/reports', label: 'Readiness Reports', icon: FileCheck2 },
  { href: '/dashboard/business/sharing', label: 'Sharing & Privacy', icon: LockKeyhole },
  { href: '/dashboard/business/connections', label: 'Connections', icon: Handshake },
  { href: '/dashboard/opportunities', label: 'Opportunities', icon: Briefcase },
  { href: '/dashboard/settings', label: 'Account Settings', icon: Settings },
];

const INVESTOR_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/investor/discover', label: 'Discover Businesses', icon: Search },
  { href: '/dashboard/investor/intelligence', label: 'Investor Intelligence', icon: Sparkles },
  { href: '/dashboard/investor/saved', label: 'Saved Businesses', icon: Bookmark },
  { href: '/dashboard/investor/connections', label: 'Connection Requests', icon: Handshake },
  { href: '/dashboard/opportunities', label: 'Opportunities', icon: Briefcase },
  { href: '/dashboard/investor/preferences', label: 'Preferences', icon: SlidersHorizontal },
  { href: '/dashboard/settings', label: 'Account Settings', icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { href: '/dashboard', label: 'Platform Overview', icon: LayoutDashboard },
  { href: '/dashboard/admin/intelligence', label: 'Blue Economy AI', icon: Sparkles },
  { href: '/dashboard/admin/users', label: 'Users', icon: Users },
  { href: '/dashboard/admin/businesses', label: 'Businesses', icon: Building2 },
  { href: '/dashboard/admin/sectors', label: 'Sectors', icon: Compass },
  { href: '/dashboard/admin/opportunities', label: 'Opportunities', icon: Briefcase },
  { href: '/dashboard/admin/audit', label: 'Audit Logs', icon: ScrollText },
  { href: '/dashboard/settings', label: 'Account Settings', icon: Settings },
];

export function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const { data: session, isLoading } = useSessionQuery();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [loggingOut, setLoggingOut] = React.useState(false);

  React.useEffect(() => {
    if (!isLoading && !session) {
      router.replace('/login');
      return;
    }
    if (
      session &&
      !session.user.onboardingCompleted &&
      session.user.role !== 'ADMIN'
    ) {
      router.replace('/onboarding');
    }
  }, [session, isLoading, router]);

  const handleLogout = async (): Promise<void> => {
    setLoggingOut(true);
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
      queryClient.setQueryData(['auth', 'me'], null);
      notify({ variant: 'info', title: 'Signed out' });
      router.push('/login');
    } finally {
      setLoggingOut(false);
    }
  };

  if (isLoading || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-coastal-bg p-6">
        <div className="w-full max-w-md">
          <LoadingState label="Loading BlueHub workspace..." />
        </div>
      </div>
    );
  }

  const navItems =
    session.user.role === 'BUSINESS_OWNER'
      ? BUSINESS_OWNER_NAV
      : session.user.role === 'INVESTOR'
        ? INVESTOR_NAV
        : ADMIN_NAV;

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-navy-950 p-4 text-slate-200">
      <div>
        <div className="px-2 py-2">
          <BrandLogo href="/dashboard" darkText={false} />
        </div>

        <nav aria-label="Dashboard navigation" className="mt-8 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-ocean-600 text-white'
                    : 'text-slate-300 hover:bg-navy-800 hover:text-white',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-800 pt-4">
        <div className="px-3 pb-3">
          <p className="truncate text-sm font-medium text-white">
            {session.user.profile?.fullName ?? session.user.email}
          </p>
          <p className="truncate text-xs text-slate-400">{session.user.email}</p>
          <Badge variant="teal" className="mt-2">
            {session.user.role}
          </Badge>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={loggingOut}
          onClick={() => void handleLogout()}
          className="w-full justify-start text-slate-300 hover:bg-navy-800 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          {loggingOut ? 'Signing out...' : 'Sign Out'}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-coastal-bg">
      <aside className="hidden w-64 shrink-0 lg:block">{navContent}</aside>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{navContent}</div>
          <button
            type="button"
            aria-label="Close navigation drawer"
            onClick={() => setSidebarOpen(false)}
            className="flex-1 bg-navy-950/50"
          />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-coastal-border bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label="Toggle sidebar"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <span className="text-sm font-medium text-slate-600">
              BlueHub Coastal Workspace
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant="ocean">{session.user.role}</Badge>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
