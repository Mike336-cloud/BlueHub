'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PublicFooter } from '@/components/layout/public-footer';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/form-controls';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest, type SessionUser } from '@/lib/api-client';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_ACCOUNTS = [
  { label: 'Fisheries Demo Owner (Pwani)', email: 'pwani.owner@bluehub.local' },
  { label: 'Tourism Demo Owner (Diani)', email: 'diani.owner@bluehub.local' },
  { label: 'Demo Investor (Blue Coast)', email: 'investor.demo@bluehub.local' },
  { label: 'Demo Admin', email: 'admin.demo@bluehub.local' },
];

export default function LoginPage(): React.ReactElement {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues): Promise<void> => {
    setServerError(null);
    try {
      const result = await apiRequest<{ user: SessionUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      notify({
        variant: 'success',
        title: 'Signed in',
        description: `Welcome back, ${result.user.profile?.fullName ?? result.user.email}.`,
      });
      router.push(result.user.onboardingCompleted ? '/dashboard' : '/onboarding');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Login failed.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto flex w-full max-w-4xl flex-1 items-center px-4 py-12 sm:px-6">
        <div className="grid w-full gap-6 md:grid-cols-5">
          <Card className="md:col-span-3">
            <CardHeader>
              <CardTitle className="text-2xl">Sign in to BlueHub</CardTitle>
              <CardDescription>
                Sessions use secure HTTP-only cookies without browser localStorage tokens.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {serverError ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    {serverError}
                  </div>
                ) : null}

                <div>
                  <Label htmlFor="email">Email Address</Label>
                  <Input id="email" type="email" {...register('email')} />
                  {errors.email ? (
                    <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                  ) : null}
                </div>

                <div>
                  <Label htmlFor="password">Password</Label>
                  <Input id="password" type="password" {...register('password')} />
                  {errors.password ? (
                    <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
                  ) : null}
                </div>

                <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? 'Signing in...' : 'Sign In'}
                </Button>

                <p className="text-center text-sm text-coastal-muted">
                  New to BlueHub?{' '}
                  <Link href="/register" className="font-medium text-ocean-600 hover:underline">
                    Register an account
                  </Link>
                </p>
              </form>
            </CardContent>
          </Card>

          <Card className="bg-ocean-50/40 md:col-span-2">
            <CardHeader>
              <Badge variant="warning" className="w-fit">
                Synthetic Demo Accounts
              </Badge>
              <CardTitle className="text-base">Quick Fill Local Seeded Users</CardTitle>
              <CardDescription>
                Password for all synthetic demo accounts:{' '}
                <code className="rounded bg-white px-1.5 py-0.5 text-xs">BlueHubDemo!2026</code>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <Button
                  key={acct.email}
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full justify-start text-left"
                  onClick={() => {
                    setValue('email', acct.email);
                    setValue('password', 'BlueHubDemo!2026');
                  }}
                >
                  {acct.label}
                </Button>
              ))}
            </CardContent>
          </Card>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

