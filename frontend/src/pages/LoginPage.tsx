import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { api } from '@/lib/api';
import { AuthLayout } from '@/components/AuthLayout';
import { InstallAppButton } from '@/components/InstallAppButton';
import { Button } from '@/components/ui/button';
import { ErrorNote, Field, Input } from '@/components/ui/primitives';

const schema = z.object({ email: z.string().trim().pipe(z.email('Enter a valid email')), password: z.string().min(1, 'Enter your password') });
type Form = z.infer<typeof schema>;

export default function LoginPage() {
  const { me, login } = useAuth(); const nav = useNavigate(); const loc = useLocation();
  const [error, setError] = useState<unknown>(null);
  const cfg = useQuery({ queryKey: ['auth-config'], queryFn: () => api<{ allowRegistration: boolean }>('/auth/config'), retry: false, staleTime: 60_000 });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({ resolver: zodResolver(schema) });
  if (me) return <Navigate to="/dashboard" replace />;
  const onSubmit = async (v: Form) => {
    setError(null);
    try { await login(v.email, v.password); nav((loc.state as { from?: string } | null)?.from ?? '/dashboard', { replace: true }); } catch (e) { setError(e); }
  };
  const allowRegistration = cfg.data?.allowRegistration !== false;
  return (
    <AuthLayout title="Sign in" subtitle="Welcome back. Enter your details to continue.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <ErrorNote error={error} />
        <Field label="Email" error={errors.email?.message}>{(id) => <Input id={id} type="email" autoComplete="username" {...register('email')} />}</Field>
        <Field label="Password" error={errors.password?.message}>{(id) => <Input id={id} type="password" autoComplete="current-password" {...register('password')} />}</Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>Sign in</Button>
      </form>
      <div className="flex items-center justify-between text-xs">
        <Link className="text-primary hover:underline" to="/forgot-password">Forgot password?</Link>
        {allowRegistration
          ? <Link className="text-primary hover:underline" to="/register">Create an organization</Link>
          : <span className="text-muted-foreground">Invite-only access</span>}
      </div>
      <InstallAppButton compact />
    </AuthLayout>
  );
}
