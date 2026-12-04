'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PublicFooter } from '@/components/layout/public-footer';
import { PublicNavbar } from '@/components/layout/public-navbar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select, Textarea } from '@/components/ui/form-controls';
import { useToast } from '@/components/ui/toast';

const contactSchema = z.object({
  fullName: z.string().min(2, 'Please enter your name'),
  email: z.string().email('Please enter a valid email address'),
  topic: z.enum(['Enterprise Onboarding', 'Investor Access', 'Sector Partnership', 'General']),
  message: z.string().min(15, 'Please share at least 15 characters describing your enquiry'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export default function ContactPage(): React.ReactElement {
  const { notify } = useToast();
  const [submitted, setSubmitted] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { topic: 'Enterprise Onboarding' },
  });

  const onSubmit = async (values: ContactFormValues): Promise<void> => {
    setSubmitted(true);
    notify({
      variant: 'success',
      title: 'Enquiry recorded (Prototype Preview)',
      description: `Thank you, ${values.fullName}. In this local prototype, no external email was transmitted.`,
    });
    reset();
  };

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-14 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight text-navy-900">Contact BlueHub</h1>
        <p className="mt-2 text-slate-600">
          Questions about onboarding coastal businesses, sector schemas, or investor discovery? Send
          an enquiry below.
        </p>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Platform Enquiry</CardTitle>
            <CardDescription>
              Prototype mode: submissions validate locally and confirm receipt without sending
              external emails.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {submitted ? (
              <div className="rounded-lg border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-5 w-5 text-teal-600" />
                  Enquiry received in prototype mode
                </div>
                <p className="mt-1 text-teal-800">
                  You can submit another message or continue exploring the platform.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => setSubmitted(false)}
                >
                  Send Another Enquiry
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div>
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input id="fullName" {...register('fullName')} placeholder="Amina Hassan" />
                  {errors.fullName ? (
                    <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>
                  ) : null}
                </div>

                <div>
                  <Label htmlFor="email">Email Address</Label>
                  <Input
                    id="email"
                    type="email"
                    {...register('email')}
                    placeholder="you@coastalenterprise.ke"
                  />
                  {errors.email ? (
                    <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
                  ) : null}
                </div>

                <div>
                  <Label htmlFor="topic">Topic</Label>
                  <Select id="topic" {...register('topic')}>
                    <option value="Enterprise Onboarding">Enterprise Onboarding</option>
                    <option value="Investor Access">Investor Access</option>
                    <option value="Sector Partnership">Sector Partnership</option>
                    <option value="General">General</option>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="message">Message</Label>
                  <Textarea
                    id="message"
                    {...register('message')}
                    placeholder="How can BlueHub support your coastal Blue Economy initiative?"
                  />
                  {errors.message ? (
                    <p className="mt-1 text-xs text-red-600">{errors.message.message}</p>
                  ) : null}
                </div>

                <Button type="submit" variant="primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Sending...' : 'Submit Enquiry'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}

