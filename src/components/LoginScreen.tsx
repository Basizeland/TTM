import { useState, type FormEvent } from 'react';

interface LoginScreenProps {
  login: (username: string, password: string) => Promise<void>;
}

export function LoginScreen({ login }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(username, password);
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center p-4">
      <div className="card shadow-lift w-full max-w-sm p-6 sm:p-8 animate-rise">
        <div className="text-center mb-6">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-abyss-900 flex items-center justify-center mb-3 shadow-lift bg-[radial-gradient(80px_40px_at_30%_0%,rgb(44_188_192/0.4),transparent_70%)]">
            <svg className="w-8 h-8 text-lagoon-300" viewBox="0 0 24 24" fill="currentColor">
              <path d="M4.5 12c2.2-3.4 5.6-5.3 9-5.3 2.3 0 4.2.8 5.7 2.3l-1.9 3 1.9 3c-1.5 1.5-3.4 2.3-5.7 2.3-3.4 0-6.8-1.9-9-5.3z" />
              <circle cx="15.8" cy="10.5" r="1.1" className="text-abyss-950" fill="currentColor" />
              <path d="M4.5 12 2 9v6l2.5-3z" />
            </svg>
          </div>
          <h1 className="font-display text-2xl font-bold text-abyss-900 tracking-tight">Eastwood Aquarium</h1>
          <p className="text-abyss-900/50 text-sm">Quarantine tracker staff sign-in</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-username" className="label">Username</label>
            <input
              id="login-username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              autoComplete="username"
              required
              autoFocus
              className="input"
            />
          </div>
          <div>
            <label htmlFor="login-password" className="label">Password</label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              className="input"
            />
          </div>
          {error && <div role="alert" className="bg-coral-50 border border-coral-200 text-coral-700 rounded-xl p-3 text-sm">{error}</div>}
          <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </main>
  );
}
