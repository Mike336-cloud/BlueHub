'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DashboardShell } from '@/components/layout/dashboard-shell';
import { useSessionQuery } from '@/components/providers/app-providers';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/form-controls';
import { useToast } from '@/components/ui/toast';
import { ApiError, apiRequest } from '@/lib/api-client';

const profileSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  phone: z.string().optional(),
  county: z.string().optional(),
  town: z.string().optional(),
  bio: z.string().max(500).optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function DashboardSettingsPage(): React.ReactElement {
  const { data: session } = useSessionQuery();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    reset,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
  });

  React.useEffect(() => {
    if (session?.user.profile) {
      reset({
        fullName: session.user.profile.fullName,
        phone: session.user.profile.phone ?? '',
        county: session.user.profile.county ?? '',
        town: session.user.profile.town ?? '',
        bio: session.user.profile.bio ?? '',
      });
    }
  }, [session, reset]);

  const onSubmit = async (values: ProfileFormValues): Promise<void> => {
    setServerError(null);
    try {
      await apiRequest('/users/me/profile', {
        method: 'PATCH',
        body: JSON.stringify(values),
      });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      notify({
        variant: 'success',
        title: 'Profile updated',
        description: 'Your personal account details have been saved.',
      });
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : 'Unable to save profile.');
    }
  };

  return (
    <DashboardShell>
      <div className="mx-auto max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-navy-900">Profile Settings</h1>
        <p className="mt-1 text-sm text-coastal-muted">
          Update your contact and regional details associated with your BlueHub account.
        </p>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-base">Personal Details</CardTitle>
            <CardDescription>{session?.user.email}</CardDescription>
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
                <Label htmlFor="fullName">Full Name *</Label>
                <Input id="fullName" {...register('fullName')} />
                {errors.fullName ? (
                  <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
                ) : null}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="phone">Phone</Label>
                  <Input id="phone" {...register('phone')} />
                </div>
                <div>
                  <Label htmlFor="county">County</Label>
                  <Input id="county" {...register('county')} />
                </div>
                <div>
                  <Label htmlFor="town">Town</Label>
                  <Input id="town" {...register('town')} />
                </div>
              </div>

              <div>
                <Label htmlFor="bio">Bio</Label>
                <Textarea id="bio" {...register('bio')} />
              </div>

              <Button type="submit" variant="primary" disabled={isSubmitting}>
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}

