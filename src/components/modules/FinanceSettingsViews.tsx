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
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Vendor / Description</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Amount</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e8dfd1] body-6">
              {filtered.map((exp) => (
                <tr key={exp.id} className="hover:bg-[#f8f4ee]">
                  <td className="py-3 px-4 tabular-nums text-[#53424c] whitespace-nowrap">{exp.date}</td>
                  <td className="py-3 px-4">
                    <p className="body-5 text-[#241b20]">{exp.vendor}</p>
                    <p className="caption-5 text-[#6d5b65]">{exp.description || exp.paymentMethod}</p>
                  </td>
                  <td className="py-3 px-4 text-[#53424c]">{exp.category}</td>
                  <td className="py-3 px-4">
                    <StatusLabel tone={exp.status === 'paid_simulated' ? 'olive' : 'amber'} label={exp.status === 'paid_simulated' ? 'Paid (sim)' : 'Pending'} />
                  </td>
                  <td className="py-3 px-4 text-right tabular-nums text-[#241b20] font-medium">{formatCurrency(exp.amount, sym)}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-3 caption-3">
                      <button type="button" onClick={() => togglePaid(exp)} className="text-[#45343e] hover:underline cursor-pointer">
                        {exp.status === 'pending' ? 'Mark paid' : 'Set pending'}
                      </button>
                      <button type="button" onClick={() => deleteExpense(exp.id)} className="text-[#8c2d2d] p-1 hover:bg-[#f9e6e6] rounded cursor-pointer" aria-label="Delete expense">
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modal} title="Record operational expense" onClose={() => setModal(false)}>
        <form onSubmit={saveExpense} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className={labelClass}>Date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputClass} /></div>
            <div>
              <label className={labelClass}>Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className={inputClass}>
                {EXPENSE_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2"><label className={labelClass}>Vendor</label><input value={vendor} onChange={(e) => setVendor(e.target.value)} required className={inputClass} /></div>
            <div className="sm:col-span-2"><label className={labelClass}>Description</label><input value={description} onChange={(e) => setDescription(e.target.value)} className={inputClass} /></div>
            <div><label className={labelClass}>Amount ({sym})</label><input type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required className={inputClass} /></div>
            <div>
              <label className={labelClass}>Payment status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as 'paid_simulated' | 'pending')} className={inputClass}>
                <option value="paid_simulated">Paid (simulated)</option>
                <option value="pending">Pending invoice</option>
              </select>
            </div>
            <div className="sm:col-span-2"><label className={labelClass}>Method</label><input value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputClass} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#e8dfd1]">
            <PrimaryButton type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</PrimaryButton>
            <PrimaryButton type="submit" variant="primary">Save expense</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ReportsView({
  data,
  notify,
}: {
  data: WorkspaceBootstrap;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const sym = data.settings.currencySymbol;
  const nonCancelled = data.orders.filter((o) => o.status !== 'cancelled');
  const settled = data.orders.filter((o) => o.paymentStatus === 'paid_simulated');
  const grossSales = nonCancelled.reduce((s, o) => s + o.subtotal, 0);
  const taxCollected = nonCancelled.reduce((s, o) => s + o.taxAmount, 0);
  const serviceCollected = nonCancelled.reduce((s, o) => s + o.serviceChargeAmount, 0);
  const totalRevenue = settled.reduce((s, o) => s + o.total, 0);
  const totalExpenses = data.expenses.reduce((s, e) => s + e.amount, 0);
  const invValuation = data.ingredients.reduce((s, i) => s + i.quantity * i.unitCost, 0);

  const staffById = new Map(data.staff.map((m) => [m.id, m]));
  const scheduledLabor = data.shifts.reduce((s, sh) => {
    const m = staffById.get(sh.staffId);
    return s + calcShiftHours(sh.startTime, sh.endTime) * (m?.hourlyRate ?? 0);
  }, 0);

  // Popular dishes
  const dishCounts = new Map<string, { name: string; qty: number; rev: number }>();
  for (const ord of nonCancelled) {
    for (const line of ord.items) {
      const prev = dishCounts.get(line.menuItemId) ?? { name: line.name, qty: 0, rev: 0 };
      prev.qty += line.quantity;
      prev.rev += line.unitPrice * line.quantity;
      dishCounts.set(line.menuItemId, prev);
    }
  }
  const topDishes = Array.from(dishCounts.values()).sort((a, b) => b.qty - a.qty).slice(0, 8);

  // Expense by category
  const expByCat = new Map<string, number>();
  for (const exp of data.expenses) {
    expByCat.set(exp.category, (expByCat.get(exp.category) ?? 0) + exp.amount);
  }
  const expRows = Array.from(expByCat.entries()).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6 print-surface">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65]">Calculated live from local JSON records · Simulated sales & payments only</p>
          <h1 className="heading-3 text-[#241b20] mt-1">Reports & analytics</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <PrimaryButton variant="secondary" onClick={() => downloadAuthenticatedFile('/api/export/orders', 'restaurantos-orders.csv').catch((e) => notify('error', e.message))}>
            <Download className="w-4 h-4" strokeWidth={1.75} /> Orders CSV
          </PrimaryButton>
          <PrimaryButton variant="secondary" onClick={() => downloadAuthenticatedFile('/api/export/inventory', 'restaurantos-inventory.csv').catch((e) => notify('error', e.message))}>
            <Download className="w-4 h-4" strokeWidth={1.75} /> Inventory CSV
          </PrimaryButton>
          <PrimaryButton variant="primary" onClick={() => window.print()}>
            <Printer className="w-4 h-4" strokeWidth={1.75} /> Print report
          </PrimaryButton>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-5">
          <p className="caption-4 text-[#6d5b65]">Settled sales (sim)</p>
          <p className="heading-4 text-[#241b20] tabular-nums mt-1">{formatCurrency(totalRevenue, sym)}</p>
          <p className="caption-5 text-[#6d5b65] mt-1">{settled.length} paid orders</p>
        </div>
        <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-5">
          <p className="caption-4 text-[#6d5b65]">Gross food & drink</p>
          <p className="heading-4 text-[#241b20] tabular-nums mt-1">{formatCurrency(grossSales, sym)}</p>
          <p className="caption-5 text-[#6d5b65] mt-1">Tax {formatCurrency(taxCollected, sym)} · Svc {formatCurrency(serviceCollected, sym)}</p>
        </div>
        <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-5">
          <p className="caption-4 text-[#6d5b65]">Recorded expenses</p>
          <p className="heading-4 text-[#241b20] tabular-nums mt-1">{formatCurrency(totalExpenses, sym)}</p>
          <p className="caption-5 text-[#6d5b65] mt-1">Scheduled labor {formatCurrency(scheduledLabor, sym)}</p>
        </div>
        <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-5">
          <p className="caption-4 text-[#6d5b65]">Inventory value on hand</p>
          <p className="heading-4 text-[#241b20] tabular-nums mt-1">{formatCurrency(invValuation, sym)}</p>
          <p className="caption-5 text-[#8f4323] mt-1">{data.ingredients.filter((i) => i.quantity <= i.reorderThreshold).length} items low stock</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e8dfd1] bg-[#f8f4ee]">
            <h2 className="title-2 text-[#241b20]">Popular menu items</h2>
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e8dfd1] caption-4 text-[#6d5b65]">
                <th className="py-2.5 px-4 font-medium">Dish</th>
                <th className="py-2.5 px-4 font-medium text-right">Units sold</th>
                <th className="py-2.5 px-4 font-medium text-right">Gross sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e8dfd1] body-6">
              {topDishes.map((d) => (
                <tr key={d.name}>
                  <td className="py-2.5 px-4 text-[#241b20]">{d.name}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-[#53424c]">{d.qty}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-[#241b20] font-medium">{formatCurrency(d.rev, sym)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#e8dfd1] bg-[#f8f4ee]">
            <h2 className="title-2 text-[#241b20]">Expense summary by category</h2>
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e8dfd1] caption-4 text-[#6d5b65]">
                <th className="py-2.5 px-4 font-medium">Category</th>
                <th className="py-2.5 px-4 font-medium text-right">Share</th>
                <th className="py-2.5 px-4 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e8dfd1] body-6">
              {expRows.map(([cat, val]) => (
                <tr key={cat}>
                  <td className="py-2.5 px-4 text-[#241b20]">{cat}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-[#53424c]">
                    {totalExpenses > 0 ? `${((val / totalExpenses) * 100).toFixed(1)}%` : '0%'}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-[#241b20] font-medium">{formatCurrency(val, sym)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

export function ProfileSettingsView({
  mode,
  data,
  onUpdate,
  notify,
}: {
  mode: 'profile' | 'settings';
  data: WorkspaceBootstrap;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const isOwner = data.user.role === 'owner';
  const [form, setForm] = useState<RestaurantSettings>(data.settings);
  const [userName, setUserName] = useState(data.user.name);
  const [userPhone, setUserPhone] = useState(data.user.phone);
  const [saving, setSaving] = useState(false);

  async function saveRestaurantSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiRequest<RestaurantSettings>('/api/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      onUpdate({ settings: updated });
      notify('success', 'Saved restaurant configuration.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  }

  async function saveUserProfile(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiRequest<{ user: UserPublic }>('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: userName.trim(), phone: userPhone.trim() }),
      });
      onUpdate({ user: res.user });
      notify('success', 'Updated your profile.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update profile.');
    }
  }

  async function createBackup() {
    try {
      const res = await apiRequest<{ entry: BackupEntry; backups: BackupEntry[] }>('/api/backups', { method: 'POST' });
      onUpdate({ backups: res.backups });
      notify('success', `Backup snapshot created (${res.entry.filename}).`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Backup failed.');
    }
  }

  const allModules: ModuleId[] = [
    'dashboard', 'orders', 'kitchen', 'tables', 'reservations', 'menu', 'recipes',
    'inventory', 'suppliers', 'staff', 'shifts', 'expenses', 'reports', 'profile', 'settings',
  ];

  if (mode === 'profile') {
    return (
      <div className="space-y-6 max-w-4xl">
        <div>
          <p className="caption-2 text-[#6d5b65]">Location details, business hours, and your signed in staff profile</p>
          <h1 className="heading-3 text-[#241b20] mt-1">Restaurant profile</h1>
        </div>

        <form onSubmit={saveUserProfile} className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-6 space-y-4">
          <h2 className="title-2 text-[#241b20]">Signed in account ({humanizeLabel(data.user.role)})</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className={labelClass}>Your name</label><input value={userName} onChange={(e) => setUserName(e.target.value)} required className={inputClass} /></div>
            <div><label className={labelClass}>Phone</label><input value={userPhone} onChange={(e) => setUserPhone(e.target.value)} className={inputClass} /></div>
          </div>
          <div className="flex justify-end">
            <PrimaryButton type="submit" variant="secondary">Save my profile</PrimaryButton>
          </div>
        </form>

        {(data.user.role === 'owner' || data.user.role === 'manager') && (
          <form onSubmit={saveRestaurantSettings} className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-6 space-y-5">
            <h2 className="title-2 text-[#241b20]">Venue details & hours</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div><label className={labelClass}>Restaurant name</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} /></div>
              <div><label className={labelClass}>Cuisine style</label><input value={form.cuisine} onChange={(e) => setForm({ ...form, cuisine: e.target.value })} className={inputClass} /></div>
              <div className="sm:col-span-2"><label className={labelClass}>Tagline</label><input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className={inputClass} /></div>
              <div><label className={labelClass}>Address</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputClass} /></div>
              <div><label className={labelClass}>City & Postal</label><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputClass} /></div>
              <div><label className={labelClass}>Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} /></div>
              <div><label className={labelClass}>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} /></div>
            </div>

            <div className="flex flex-wrap gap-5 pt-2">
              {(['dineIn', 'takeout', 'privateDining'] as const).map((k) => (
                <label key={k} className="flex items-center gap-2 body-6 text-[#241b20] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.serviceModes[k]}
                    onChange={(e) => setForm({ ...form, serviceModes: { ...form.serviceModes, [k]: e.target.checked } })}
                    className="accent-[#45343e]"
                  />
                  {k === 'dineIn' ? 'Dine in' : k === 'takeout' ? 'Takeout' : 'Private dining'}
                </label>
              ))}
            </div>

            <div className="pt-4 border-t border-[#e8dfd1] space-y-2">
              <p className="title-4 text-[#241b20]">Business hours</p>
              {form.businessHours.map((bh, idx) => (
                <div key={bh.day} className="grid grid-cols-12 items-center gap-2 caption-2">
                  <span className="col-span-4 sm:col-span-3 text-[#241b20]">{bh.day}</span>
                  <input
                    type="time"
                    disabled={bh.closed}
                    value={bh.open}
                    onChange={(e) => setForm({ ...form, businessHours: form.businessHours.map((x, i) => i === idx ? { ...x, open: e.target.value } : x) })}
                    className="col-span-3 px-2 py-1 rounded border border-[#c8bba6] disabled:opacity-40"
                  />
                  <input
                    type="time"
                    disabled={bh.closed}
                    value={bh.close}
                    onChange={(e) => setForm({ ...form, businessHours: form.businessHours.map((x, i) => i === idx ? { ...x, close: e.target.value } : x) })}
                    className="col-span-3 px-2 py-1 rounded border border-[#c8bba6] disabled:opacity-40"
                  />
                  <label className="col-span-2 flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bh.closed}
                      onChange={(e) => setForm({ ...form, businessHours: form.businessHours.map((x, i) => i === idx ? { ...x, closed: e.target.checked } : x) })}
                      className="accent-[#45343e]"
                    />
                    <span className="caption-5">Closed</span>
                  </label>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <PrimaryButton type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save restaurant profile'}</PrimaryButton>
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="caption-2 text-[#6d5b65]">Taxes, service charges, role permissions, and JSON backups</p>
        <h1 className="heading-3 text-[#241b20] mt-1">Settings</h1>
      </div>

      <form onSubmit={saveRestaurantSettings} className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-6 space-y-5">
        <h2 className="title-2 text-[#241b20]">Financial preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div><label className={labelClass}>Tax rate (%)</label><input type="number" step="0.1" min="0" max="35" value={form.taxRate} onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })} className={inputClass} /></div>
          <div><label className={labelClass}>Service charge (%)</label><input type="number" step="0.1" min="0" max="35" value={form.serviceChargeRate} onChange={(e) => setForm({ ...form, serviceChargeRate: Number(e.target.value) })} className={inputClass} /></div>
          <div><label className={labelClass}>Target food cost (%)</label><input type="number" step="0.5" min="5" max="80" value={form.targetFoodCostPct} onChange={(e) => setForm({ ...form, targetFoodCostPct: Number(e.target.value) })} className={inputClass} /></div>
          <div><label className={labelClass}>Currency code</label><input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} className={inputClass} /></div>
          <div><label className={labelClass}>Currency symbol</label><input value={form.currencySymbol} onChange={(e) => setForm({ ...form, currencySymbol: e.target.value })} className={inputClass} /></div>
          <div className="sm:col-span-3"><label className={labelClass}>Receipt footer message</label><input value={form.receiptFooter} onChange={(e) => setForm({ ...form, receiptFooter: e.target.value })} className={inputClass} /></div>
        </div>

        {isOwner && (
          <div className="pt-4 border-t border-[#e8dfd1]">
            <h3 className="title-3 text-[#241b20] mb-3">Role navigation permissions</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse caption-4">
                <thead>
                  <tr className="border-b border-[#e8dfd1] text-[#6d5b65]">
                    <th className="py-2 pr-4 font-medium">Module</th>
                    {(['manager', 'kitchen', 'service'] as UserRole[]).map((r) => (
                      <th key={r} className="py-2 px-3 font-medium text-center">{humanizeLabel(r)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e8dfd1]">
                  {allModules.filter((m) => m !== 'settings').map((mod) => (
                    <tr key={mod}>
                      <td className="py-2 pr-4 text-[#241b20]">{humanizeLabel(mod)}</td>
                      {(['manager', 'kitchen', 'service'] as UserRole[]).map((r) => {
                        const checked = form.permissions[r]?.includes(mod) ?? false;
                        return (
                          <td key={r} className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const list = form.permissions[r] ?? [];
                                const next = checked ? list.filter((x) => x !== mod) : [...list, mod];
                                setForm({ ...form, permissions: { ...form.permissions, [r]: next } });
                              }}
                              className="accent-[#45343e] cursor-pointer"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <PrimaryButton type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save settings'}</PrimaryButton>
        </div>
      </form>

      {isOwner && (
        <section className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="title-2 text-[#241b20]">JSON data backups</h2>
              <p className="caption-5 text-[#6d5b65]">Snapshots exclude user password hashes and save to data/backups/</p>
            </div>
            <PrimaryButton variant="accent" onClick={createBackup}>Create backup snapshot</PrimaryButton>
          </div>
          <div className="divide-y divide-[#e8dfd1] border-t border-[#e8dfd1]">
            {data.backups.map((b) => (
              <div key={b.filename} className="py-3 flex flex-wrap items-center justify-between gap-3 caption-2">
                <div>
                  <p className="text-[#241b20] font-medium tabular-nums">{b.filename}</p>
                  <p className="caption-5 text-[#6d5b65]">{formatShortDate(b.createdAt)} · {(b.sizeBytes / 1024).toFixed(1)} KB</p>
                </div>
                <button
                  type="button"
                  onClick={() => downloadAuthenticatedFile(`/api/backups/${b.filename}`, b.filename).catch((e) => notify('error', e.message))}
                  className="caption-3 text-[#8f4323] hover:underline cursor-pointer"
                >
                  Download JSON
                </button>
              </div>
            ))}
            {data.backups.length === 0 && (
              <p className="py-4 caption-5 text-[#6d5b65]">No backups created yet.</p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
