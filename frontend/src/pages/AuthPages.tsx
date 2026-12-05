import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { AuthLayout } from '@/components/AuthLayout';
import { Button } from '@/components/ui/button';
import { ErrorNote, Field, Input } from '@/components/ui/primitives';

const pw = z.string().min(10, 'Use at least 10 characters').max(128);

export function RegisterPage() {
  const { register: signUp } = useAuth(); const nav = useNavigate(); const [error, setError] = useState<unknown>(null);
  const cfg = useQuery({ queryKey: ['auth-config'], queryFn: () => api<{ allowRegistration: boolean }>('/auth/config'), retry: false, staleTime: 60_000 });
  const schema = z.object({ organizationName: z.string().trim().min(2, 'Required'), name: z.string().trim().min(1, 'Required'), email: z.string().trim().pipe(z.email('Enter a valid email')), password: pw, accept: z.literal(true, { error: 'You must accept to continue' }) });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  if (cfg.data?.allowRegistration === false) {
    return (
      <AuthLayout title="Invite-only access" subtitle="Public registration is disabled by the administrator.">
        <p className="text-sm text-muted-foreground">Ask your administrator to create an account and send you a temporary password privately.</p>
        <Link to="/login"><Button className="w-full">Back to sign in</Button></Link>
      </AuthLayout>
    );
  }
  return (
    <AuthLayout title="Create your organization" subtitle="You will be the administrator.">
      <form className="space-y-3" noValidate onSubmit={handleSubmit(async (v) => { setError(null); try { await signUp({ organizationName: v.organizationName, name: v.name, email: v.email, password: v.password }); nav('/dashboard', { replace: true }); } catch (e) { setError(e); } })}>
        <ErrorNote error={error} />
        <Field label="Organization name" error={errors.organizationName?.message}>{(id) => <Input id={id} {...register('organizationName')} />}</Field>
        <Field label="Your name" error={errors.name?.message}>{(id) => <Input id={id} autoComplete="name" {...register('name')} />}</Field>
        <Field label="Email" error={errors.email?.message}>{(id) => <Input id={id} type="email" autoComplete="username" {...register('email')} />}</Field>
        <Field label="Password" hint="At least 10 characters" error={errors.password?.message}>{(id) => <Input id={id} type="password" autoComplete="new-password" {...register('password')} />}</Field>
        <label className="flex items-start gap-2 text-xs"><input type="checkbox" className="mt-0.5" {...register('accept')} /><span>I agree to the terms and privacy policy, and I will only upload recordings I am authorized to process.</span></label>
        {errors.accept && <p role="alert" className="text-xs text-destructive">{errors.accept.message}</p>}
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
      <p className="text-center text-xs">Already registered? <Link className="text-primary hover:underline" to="/login">Sign in</Link></p>
    </AuthLayout>
  );
}

export function ForgotPasswordPage() {
  const [done, setDone] = useState<{ message: string; devResetLink?: string } | null>(null); const [error, setError] = useState<unknown>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string }>({ resolver: zodResolver(z.object({ email: z.string().trim().pipe(z.email('Enter a valid email')) })) });
  return (
    <AuthLayout title="Reset your password" subtitle="We will prepare a single-use link that expires in 30 minutes.">
      {done ? (
        <div className="space-y-3 text-sm"><p>{done.message}</p>
          {done.devResetLink && <p className="break-all rounded-md bg-muted p-2 text-xs">Development only: <a className="text-primary underline" href={done.devResetLink}>open reset link</a></p>}
          <p className="text-xs text-muted-foreground">Email delivery is not configured in this build. Ask your administrator for a reset link.</p></div>
      ) : (
        <form className="space-y-4" noValidate onSubmit={handleSubmit(async (v) => { setError(null); try { setDone(await api('/auth/forgot-password', { method: 'POST', body: v })); } catch (e) { setError(e); } })}>
          <ErrorNote error={error} />
          <Field label="Email" error={errors.email?.message}>{(id) => <Input id={id} type="email" {...register('email')} />}</Field>
          <Button type="submit" className="w-full" loading={isSubmitting}>Continue</Button>
        </form>
      )}
      <p className="text-center text-xs"><Link className="text-primary hover:underline" to="/login">Back to sign in</Link></p>
    </AuthLayout>
  );
}

export function ResetPasswordPage() {
  const [sp] = useSearchParams(); const nav = useNavigate(); const [error, setError] = useState<unknown>(null);
  const schema = z.object({ password: pw, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });
  const token = sp.get('token') ?? '';
  return (
    <AuthLayout title="Choose a new password">
      <form className="space-y-4" noValidate onSubmit={handleSubmit(async (v) => { setError(null); try { await api('/auth/reset-password', { method: 'POST', body: { token, password: v.password } }); toast.success('Password updated. Please sign in.'); nav('/login'); } catch (e) { setError(e); } })}>
        <ErrorNote error={error} />
        {!token && <ErrorNote error={new Error('This reset link is missing its token.')} />}
        <Field label="New password" hint="At least 10 characters" error={errors.password?.message}>{(id) => <Input id={id} type="password" autoComplete="new-password" {...register('password')} />}</Field>
        <Field label="Confirm password" error={errors.confirm?.message}>{(id) => <Input id={id} type="password" autoComplete="new-password" {...register('confirm')} />}</Field>
        <Button type="submit" className="w-full" loading={isSubmitting} disabled={!token}>Update password</Button>
      </form>
    </AuthLayout>
  );
}
