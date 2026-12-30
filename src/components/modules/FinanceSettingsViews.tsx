import React, { useState } from 'react';
import { Download, Plus, Printer, Trash2 } from 'lucide-react';
import type {
  BackupEntry,
  ExpenseCategory,
  ExpenseRecord,
  ModuleId,
  RestaurantSettings,
  UserPublic,
  UserRole,
  WorkspaceBootstrap,
} from '../../types';
import { apiRequest, calcShiftHours, downloadAuthenticatedFile, formatCurrency, formatShortDate, getTodayISO, humanizeLabel } from '../../lib/api';
import { inputClass, labelClass, Modal, PrimaryButton, StatusLabel } from '../ui';

const EXPENSE_CATS: ExpenseCategory[] = [
  'Food & Beverage', 'Labor', 'Utilities', 'Rent', 'Equipment', 'Marketing', 'Maintenance', 'Supplies',
];

export function ExpensesView({
  data,
  onUpdate,
  notify,
}: {
  data: WorkspaceBootstrap;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const sym = data.settings.currencySymbol;
  const [catFilter, setCatFilter] = useState('all');
  const [modal, setModal] = useState(false);

  const [date, setDate] = useState(getTodayISO());
  const [category, setCategory] = useState<ExpenseCategory>('Food & Beverage');
  const [vendor, setVendor] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Card simulated');
  const [status, setStatus] = useState<'paid_simulated' | 'pending'>('paid_simulated');

  const filtered = data.expenses.filter((e) => catFilter === 'all' || e.category === catFilter);
  const totalAmount = filtered.reduce((sum, e) => sum + e.amount, 0);
  const pendingAmount = data.expenses.filter((e) => e.status === 'pending').reduce((sum, e) => sum + e.amount, 0);

  async function saveExpense(e: React.FormEvent) {
    e.preventDefault();
    try {
      const created = await apiRequest<ExpenseRecord>('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({
          date, category, vendor: vendor.trim(), description: description.trim(),
          amount: Number(amount), paymentMethod, status,
        }),
      });
      onUpdate({ expenses: [created, ...data.expenses] });
      setModal(false);
      setVendor(''); setDescription(''); setAmount('');
      notify('success', `Recorded expense for ${created.vendor}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save expense.');
    }
  }

  async function togglePaid(exp: ExpenseRecord) {
    try {
