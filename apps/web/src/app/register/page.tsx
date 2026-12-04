'use client';

import * as React from 'react';
import { KENYA_COASTAL_COUNTIES } from '@bluehub/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Building2, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PublicFooter } from '@/components/layout/public-footer';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/form-controls';
import { LoadingState } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';
import { cn } from '@/lib/utils';

const registerSchema = z.object({
  role: z.enum(['BUSINESS_OWNER', 'INVESTOR']),
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  county: z.string().optional(),
  town: z.string().optional(),
  phone: z.string().optional(),
});

type RegisterFormValues = z.infer<typeof registerSchema>;

function RegisterFormContent(): React.ReactElement {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const initialRole =
    searchParams.get('role') === 'INVESTOR' ? 'INVESTOR' : 'BUSINESS_OWNER';

  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: initialRole,
      county: 'Mombasa',
    },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values: RegisterFormValues): Promise<void> => {
    setServerError(null);
    try {
      await apiRequest('/auth/register', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      notify({
        variant: 'success',
        title: 'Account created',
        description: 'Continue to complete your BlueHub onboarding.',
      });
      router.push('/onboarding');
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to register account.');
    }
  };

  return (
    <Card className="mx-auto w-full max-w-lg">
      <CardHeader>
        <CardTitle className="text-2xl">Create your BlueHub account</CardTitle>
        <CardDescription>
          Select your primary role to get started with business intelligence or investor discovery.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Account role">
            <button
              type="button"
              onClick={() => setValue('role', 'BUSINESS_OWNER')}
              className={cn(
                'flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-colors',
                selectedRole === 'BUSINESS_OWNER'
                  ? 'border-ocean-600 bg-ocean-50 text-navy-900'
                  : 'border-coastal-border bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              <Building2 className="h-5 w-5 text-ocean-600" />
              <span className="text-sm font-semibold">Business Owner</span>
              <span className="text-xs text-coastal-muted">Manage records & readiness</span>
            </button>

            <button
              type="button"
              onClick={() => setValue('role', 'INVESTOR')}
              className={cn(
                'flex flex-col items-start gap-1.5 rounded-xl border p-3.5 text-left transition-colors',
                selectedRole === 'INVESTOR'
                  ? 'border-teal-600 bg-teal-50 text-navy-900'
                  : 'border-coastal-border bg-white text-slate-600 hover:bg-slate-50',
              )}
            >
              <TrendingUp className="h-5 w-5 text-teal-600" />
              <span className="text-sm font-semibold">Investor / Partner</span>
              <span className="text-xs text-coastal-muted">Discover coastal ventures</span>
            </button>
          </div>

          {serverError ? (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {serverError}
            </div>
          ) : null}

          <div>
            <Label htmlFor="fullName">Full Name *</Label>
            <Input id="fullName" {...register('fullName')} placeholder="Juma Mwangi" />
            {errors.fullName ? (
              <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="email">Email Address *</Label>
            <Input id="email" type="email" {...register('email')} placeholder="you@company.ke" />
            {errors.email ? (
              <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="password">Password (min 8 characters) *</Label>
            <Input id="password" type="password" {...register('password')} />
            {errors.password ? (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="county">County</Label>
              <Select id="county" {...register('county')}>
                {KENYA_COASTAL_COUNTIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="Nairobi">Nairobi</option>
                <option value="Other">Other</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="town">Town / Area</Label>
              <Input id="town" {...register('town')} placeholder="e.g. Diani, Kilifi" />
            </div>
          </div>

          <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account...' : 'Create Account & Continue'}
          </Button>

          <p className="text-center text-sm text-coastal-muted">
            Already registered?{' '}
            <Link href="/login" className="font-medium text-ocean-600 hover:underline">
              Sign in here
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

export default function RegisterPage(): React.ReactElement {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="flex flex-1 items-center px-4 py-12 sm:px-6">
        <React.Suspense fallback={<LoadingState label="Loading registration..." />}>
          <RegisterFormContent />
        </React.Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}

