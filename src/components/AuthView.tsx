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
