import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, LockKeyhole, Mail, Sparkles, UserRound, Zap } from 'lucide-react';
import type { SupabaseClient } from '@supabase/supabase-js';

type Props = { supabase: SupabaseClient | null; onDemo: () => void };

export function AuthScreen({ supabase, onDemo }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (!supabase) {
      setError('Live authentication is not configured. Use the demo workspace or add the Supabase client settings.');
      return;
    }
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const fullName = String(form.get('full_name') ?? '').trim();
    setLoading(true);
    const result = mode === 'login'
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
    setLoading(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    if (mode === 'signup' && !result.data.session) setMessage('Account created. Check your email to verify your account, then sign in.');
  };

  return <main className="auth-shell"><section className="auth-visual"><div className="auth-brand"><span className="brand-mark"><Zap size={17} /></span><strong>TaskFlow</strong></div><div className="auth-visual-copy"><p className="eyebrow">Organize smarter. Collaborate better.</p><h1>Make space for<br /><em>meaningful work.</em></h1><p>TaskFlow brings your projects, people, and momentum into one calm workspace.</p></div><div className="auth-quote"><Sparkles size={15} /><span>“The clarity we needed to ship our best work.”</span><small>— Sarah Kim, product design</small></div></section><section className="auth-card-wrap"><div className="auth-card"><div className="auth-card-heading"><div className="auth-mobile-mark"><Zap size={17} /></div><p className="eyebrow">Welcome to TaskFlow</p><h2>{mode === 'login' ? 'Welcome back' : 'Create your workspace'}</h2><p>{mode === 'login' ? 'Sign in to pick up where you left off.' : 'Start organizing your team’s best work.'}</p></div><div className="auth-toggle"><button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Sign in</button><button className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Create account</button></div><form onSubmit={submit} className="auth-form">{mode === 'signup' && <label><span><UserRound size={14} /> Full name</span><input name="full_name" autoComplete="name" placeholder="Alex Morgan" required /></label>}<label><span><Mail size={14} /> Work email</span><input name="email" type="email" autoComplete="email" placeholder="you@company.com" required /></label><label><span><LockKeyhole size={14} /> Password</span><input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder="At least 8 characters" minLength={8} required /></label>{error && <p className="auth-error">{error}</p>}{message && <p className="auth-message"><CheckCircle2 size={15} />{message}</p>}<button className="primary-button auth-submit" disabled={loading}>{loading ? 'Connecting...' : mode === 'login' ? 'Sign in' : 'Create account'}<ArrowRight size={15} /></button></form><button className="demo-entry" onClick={onDemo}>Explore the demo workspace <ArrowRight size={14} /></button></div></section></main>;
}
