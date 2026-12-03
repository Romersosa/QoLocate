import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, BarChart3, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck, Users } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { useAuth } from '@/hooks/useAuth';
import { Reveal } from '@/components/landing/Reveal';

const schema = z.object({
  email: z.string().min(1, 'Please enter your email').email('Please enter a valid email'),
  password: z.string().min(1, 'Please enter your password'),
});

type FormValues = z.infer<typeof schema>;

const HIGHLIGHTS = [
  { icon: BarChart3, text: 'Edit city scores and rerun the data pipeline' },
  { icon: Users, text: 'Manage user accounts and roles' },
  { icon: ShieldCheck, text: 'Every admin action is recorded in the activity log' },
];

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    setError('');
    try {
      await login(values.email, values.password);
      navigate('/dashboard');
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
            'Login failed';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="landing grid min-h-svh bg-white lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-forest p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -top-40 -right-32 size-[460px] rounded-full bg-mint/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 size-[420px] rounded-full bg-leaf/25 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 75%)',
          }}
        />

        <Link to="/" className="relative flex items-center gap-2.5">
          <img src="/qolocate-logo.png" alt="" className="size-10" />
          <span className="text-lg font-extrabold tracking-tight">QoLocate</span>
        </Link>

        <div className="relative my-auto max-w-md">
          <Reveal variant="blur">
            <p className="text-xs font-bold tracking-[0.2em] text-mint uppercase">Admin portal</p>
          </Reveal>
          <Reveal variant="blur" delay={100}>
            <h1 className="mt-4 text-4xl leading-[1.1] font-extrabold tracking-tight xl:text-5xl">
              Keep Metro Manila&apos;s city data <span className="text-mint">accurate.</span>
            </h1>
          </Reveal>
          <Reveal variant="blur" delay={200}>
            <p className="mt-5 leading-relaxed text-white/65">
              The admin panel manages the scores, barangays, users and resident feedback behind the
              QoLocate app.
            </p>
          </Reveal>
          <div className="mt-10 space-y-4">
            {HIGHLIGHTS.map((h, i) => (
              <Reveal key={h.text} variant="left" delay={300 + i * 100}>
                <div className="flex items-center gap-3.5 text-sm text-white/80">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-mint ring-1 ring-white/10">
                    <h.icon className="size-4" />
                  </span>
                  {h.text}
                </div>
              </Reveal>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-white/40">© 2026 QoLocate · STI College Novaliches</p>
      </aside>

      {/* Form */}
      <main className="flex flex-col px-6 py-8 sm:px-12">
        <Link
          to="/"
          className="inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-sage transition-colors hover:bg-cream hover:text-ink"
        >
          <ArrowLeft className="size-4" />
          Back to QoLocate
        </Link>

        <Reveal className="mx-auto my-auto w-full max-w-sm py-10">
          <img src="/qolocate-logo.png" alt="" className="mb-6 size-14 lg:hidden" />
          <h2 className="text-3xl font-extrabold tracking-tight text-ink">Welcome back</h2>
          <p className="mt-2 text-sm text-sage">Sign in with your administrator account.</p>

          {error && (
            <Alert variant="destructive" className="mt-6">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="mt-8 space-y-5">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-ink">Email</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-sage" />
                        <Input
                          {...field}
                          type="email"
                          autoComplete="email"
                          placeholder="admin@example.com"
                          className="h-12 rounded-xl bg-cream/60 pl-10 focus-visible:border-leaf focus-visible:ring-leaf/20"
                        />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-ink">Password</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-sage" />
                        <Input
                          {...field}
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          placeholder="Enter your password"
                          className="h-12 rounded-xl bg-cream/60 pr-11 pl-10 focus-visible:border-leaf focus-visible:ring-leaf/20"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-sage hover:bg-ink/5 hover:text-ink"
                        >
                          {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button
                type="submit"
                disabled={loading}
                className="h-12 w-full rounded-xl bg-forest text-base font-bold text-white hover:bg-forest-2"
              >
                {loading && <Loader2 className="animate-spin" />}
                Sign in
              </Button>
            </form>
          </Form>

          <p className="mt-8 text-center text-xs leading-relaxed text-sage">
            This area is for QoLocate administrators only. Looking for the app?{' '}
            <Link to="/" className="font-semibold text-leaf hover:underline">
              Visit the QoLocate site
            </Link>
            .
          </p>
        </Reveal>
      </main>
    </div>
  );
}
