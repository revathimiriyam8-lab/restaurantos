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
      const next = exp.status === 'pending' ? 'paid_simulated' : 'pending';
      const updated = await apiRequest<ExpenseRecord>(`/api/expenses/${exp.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: next }),
      });
      onUpdate({ expenses: data.expenses.map((x) => (x.id === updated.id ? updated : x)) });
      notify('success', `Marked ${exp.vendor} as ${humanizeLabel(next)}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not update expense.');
    }
  }

  async function deleteExpense(id: string) {
    try {
      await apiRequest(`/api/expenses/${id}`, { method: 'DELETE' });
      onUpdate({ expenses: data.expenses.filter((e) => e.id !== id) });
      notify('success', 'Expense deleted.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not delete expense.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65] tabular-nums">
            Showing {formatCurrency(totalAmount, sym)} · Pending invoices {formatCurrency(pendingAmount, sym)}
          </p>
          <h1 className="heading-3 text-[#241b20] mt-1">Expense management</h1>
        </div>
        <div className="flex items-center gap-2">
          <PrimaryButton
            variant="secondary"
            onClick={() => downloadAuthenticatedFile('/api/export/expenses', 'restaurantos-expenses.csv').catch((e) => notify('error', e.message))}
          >
            <Download className="w-4 h-4" strokeWidth={1.75} />
            Export CSV
          </PrimaryButton>
          <PrimaryButton variant="accent" onClick={() => setModal(true)}>
            <Plus className="w-4 h-4" strokeWidth={2} />
            Record expense
          </PrimaryButton>
        </div>
      </div>

      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ebe3d6] overflow-x-auto max-w-full">
        {['all', ...EXPENSE_CATS].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`px-3 py-1.5 rounded-lg caption-3 whitespace-nowrap cursor-pointer ${
              catFilter === cat ? 'bg-[#fcfaf7] text-[#241b20] shadow-xs' : 'text-[#53424c]'
            }`}
          >
            {cat === 'all' ? 'All' : cat}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e8dfd1] bg-[#f8f4ee] caption-4 text-[#6d5b65]">
