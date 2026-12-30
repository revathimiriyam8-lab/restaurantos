import React, { useState } from 'react';
import { ArrowLeft, ChefHat, Shield, Store, Users } from 'lucide-react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { UserPublic, UserRole } from '../types';
import { inputClass, labelClass, PrimaryButton } from './ui';

const DEMO_ROLES: Array<{
  role: UserRole;
  title: string;
  person: string;
  detail: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}> = [
  { role: 'owner', title: 'Owner', person: 'Clara Hendrick', detail: 'Full access, reports, permissions, and backups', icon: Shield },
  { role: 'manager', title: 'Manager', person: 'Julian Osei', detail: 'Floor, menu, inventory, staff, shifts, and expenses', icon: Store },
  { role: 'kitchen', title: 'Kitchen staff', person: 'Marta Kowalczyk', detail: 'Kitchen display, tickets, recipes, and stock', icon: ChefHat },
  { role: 'service', title: 'Service staff', person: 'Elena Morris', detail: 'Tables, reservations, orders, and menu lookup', icon: Users },
];

export function AuthView({
  initialMode,
  onBack,
  onAuthenticated,
}: {
  initialMode: 'login' | 'register' | 'demo';
  onBack: () => void;
  onAuthenticated: (user: UserPublic) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register' | 'demo'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('owner');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDemo(selectedRole: UserRole) {
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserPublic }>('/api/auth/demo', {
        method: 'POST',
        body: JSON.stringify({ role: selectedRole }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start demo session.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    try {
      const endpoint = mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const res = await apiRequest<{ token: string; user: UserPublic }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, password, role }),
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f3ede3] flex flex-col lg:flex-row">
      {/* Left warm editorial panel */}
      <aside className="lg:w-[44%] bg-[#45343e] text-[#f8f4ee] p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 caption-1 text-[#dfd6da] hover:text-[#fcfaf7] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            Back to overview
          </button>
          <p className="text-2xl font-bold tracking-tight text-[#fcfaf7] mt-10">RestaurantOS</p>
          <h1 className="heading-3 text-[#fcfaf7] mt-4 max-w-md">
            Calm control from first reservation to final ledger close
          </h1>
          <p className="body-3 text-[#dfd6da] mt-4 max-w-md">
            Sign in with a local staff account, create a new profile, or step directly into one of four simulated roles for Alder & Fig Kitchen.
          </p>
        </div>

        <div className="mt-10 pt-6 border-t border-[#5f4a56] text-xs text-[#dfd6da] space-y-1">
          <p className="font-semibold text-[#fcfaf7]">Simulated local persistence</p>
          <p>Passwords are salted and hashed with scrypt on the local server. Orders and payments are simulated records only.</p>
        </div>
      </aside>

      {/* Right form panel */}
      <main className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-lg rounded-2xl border border-[#ddd3c3] bg-[#fcfaf7] p-6 sm:p-8">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#ebe3d6] mb-6" role="tablist">
            {([
              { id: 'demo', label: 'Demo roles' },
              { id: 'login', label: 'Sign in' },
              { id: 'register', label: 'Register' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => { setMode(tab.id); setError(null); }}
                className={`py-2 px-3 rounded-lg button-sm transition-all duration-200 cursor-pointer whitespace-nowrap ${
                  mode === tab.id
                    ? 'bg-[#fcfaf7] text-[#241b20] shadow-xs'
                    : 'text-[#53424c] hover:text-[#241b20]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="mb-5 rounded-lg border border-[#d9aaaa] bg-[#f9e6e6] px-4 py-3 caption-1 text-[#8c2d2d]">
              {error}
            </div>
          )}

          {mode === 'demo' ? (
            <div>
              <h2 className="heading-5 text-[#241b20]">Choose a role to preview</h2>
              <p className="body-6 text-[#6d5b65] mt-1">
                Navigation and permissions adapt automatically for each restaurant team role.
              </p>
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DEMO_ROLES.map(({ role: r, title, person, detail, icon: Icon }) => (
                  <button
                    key={r}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemo(r)}
                    className="text-left rounded-xl border border-[#ddd3c3] bg-[#f8f4ee] p-4 hover:border-[#a4512d] hover:bg-[#fcfaf7] active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between">
                      <Icon className="w-5 h-5 text-[#45343e]" strokeWidth={1.75} />
                      <span className="caption-5 text-[#8f4323]">Enter →</span>
                    </div>
                    <p className="title-3 text-[#241b20] mt-3">{title}</p>
                    <p className="caption-4 text-[#53424c] mt-0.5">{person}</p>
                    <p className="caption-5 text-[#6d5b65] mt-2">{detail}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <h2 className="heading-5 text-[#241b20]">
                  {mode === 'register' ? 'Create staff account' : 'Sign in to RestaurantOS'}
                </h2>
                <p className="body-6 text-[#6d5b65] mt-1">
                  {mode === 'register'
                    ? 'Accounts are stored securely in local JSON storage with scrypt password hashing.'
                    : 'Use the email and password you registered locally.'}
                </p>
              </div>

              {mode === 'register' && (
                <>
                  <div>
                    <label htmlFor="auth-name" className={labelClass}>Full name</label>
                    <input
                      id="auth-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nadia Benali"
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="auth-role" className={labelClass}>Role</label>
                      <select
                        id="auth-role"
                        value={role}
                        onChange={(e) => setRole(e.target.value as UserRole)}
                        className={inputClass}
                      >
                        <option value="owner">Owner</option>
                        <option value="manager">Manager</option>
                        <option value="kitchen">Kitchen staff</option>
                        <option value="service">Service staff</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="auth-phone" className={labelClass}>Phone (optional)</label>
                      <input
                        id="auth-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="(503) 555-0190"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label htmlFor="auth-email" className={labelClass}>Email address</label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@alderandfig.example"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="auth-password" className={labelClass}>Password</label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className={inputClass}
                />
              </div>

              <PrimaryButton type="submit" variant="primary" disabled={loading} className="w-full py-2.5 button-md">
                {loading
                  ? 'Working...'
                  : mode === 'register'
                  ? 'Create account & enter'
                  : 'Sign in'}
              </PrimaryButton>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
