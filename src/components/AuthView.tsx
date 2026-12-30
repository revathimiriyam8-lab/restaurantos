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

