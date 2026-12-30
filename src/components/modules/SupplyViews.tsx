import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, Trash2 } from 'lucide-react';
import type {
  ExpenseRecord,
  Ingredient,
  Recipe,
  RecipeLine,
  Supplier,
  WorkspaceBootstrap,
} from '../../types';
import { apiRequest, downloadAuthenticatedFile, formatCurrency, humanizeLabel } from '../../lib/api';
import { EmptyState, inputClass, labelClass, Modal, PrimaryButton, StatusLabel } from '../ui';

export function InventoryView({
  data,
  canEdit,
  onUpdate,
  notify,
}: {
  data: WorkspaceBootstrap;
  canEdit: boolean;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const sym = data.settings.currencySymbol;
  const [search, setSearch] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);
  const [modal, setModal] = useState<Ingredient | 'new' | null>(null);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Produce');
  const [quantity, setQuantity] = useState('10');
  const [unit, setUnit] = useState<Ingredient['unit']>('kg');
  const [threshold, setThreshold] = useState('3');
  const [unitCost, setUnitCost] = useState('5.00');
  const [supplierId, setSupplierId] = useState('');

  const lowCount = data.ingredients.filter((i) => i.quantity <= i.reorderThreshold).length;
  const totalValue = data.ingredients.reduce((sum, i) => sum + i.quantity * i.unitCost, 0);
  const supplierNameMap = new Map(data.suppliers.map((s) => [s.id, s.name]));

  const filtered = data.ingredients.filter((i) => {
    if (onlyLow && i.quantity > i.reorderThreshold) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q) || i.category.toLowerCase().includes(q);
  });

  function openEdit(item: Ingredient | 'new') {
    if (item === 'new') {
      setSku(''); setName(''); setCategory('Produce'); setQuantity('10');
      setUnit('kg'); setThreshold('3'); setUnitCost('5.00'); setSupplierId(data.suppliers[0]?.id ?? '');
    } else {
      setSku(item.sku); setName(item.name); setCategory(item.category); setQuantity(String(item.quantity));
      setUnit(item.unit); setThreshold(String(item.reorderThreshold)); setUnitCost(item.unitCost.toFixed(2)); setSupplierId(item.supplierId ?? '');
    }
    setModal(item);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      const payload = {
        sku: sku.trim(),
        name: name.trim(),
        category: category.trim(),
        quantity: Number(quantity),
        unit,
        reorderThreshold: Number(threshold),
        unitCost: Number(unitCost),
        supplierId: supplierId || null,
      };
      if (modal === 'new') {
        const created = await apiRequest<Ingredient>('/api/ingredients', { method: 'POST', body: JSON.stringify(payload) });
        onUpdate({ ingredients: [...data.ingredients, created] });
        notify('success', `Added ${created.name} to inventory.`);
      } else if (modal) {
        const updated = await apiRequest<Ingredient>(`/api/ingredients/${modal.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        onUpdate({ ingredients: data.ingredients.map((x) => (x.id === updated.id ? updated : x)) });
        notify('success', `Updated ${updated.name}.`);
      }
      setModal(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save ingredient.');
    }
  }

  async function quickAdjust(item: Ingredient, delta: number) {
    try {
      const updated = await apiRequest<Ingredient>(`/api/ingredients/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ adjustDelta: delta }),
      });
      onUpdate({ ingredients: data.ingredients.map((x) => (x.id === updated.id ? updated : x)) });
      notify('success', `${item.name} adjusted to ${updated.quantity} ${updated.unit}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not adjust stock.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65]">
            Stock value {formatCurrency(totalValue, sym)} · {lowCount} item{lowCount === 1 ? '' : 's'} at or below reorder threshold
          </p>
          <h1 className="heading-3 text-[#241b20] mt-1">Ingredient inventory</h1>
        </div>
        <div className="flex items-center gap-2">
          <PrimaryButton
            variant="secondary"
            onClick={() => downloadAuthenticatedFile('/api/export/inventory', 'restaurantos-inventory.csv').catch((e) => notify('error', e.message))}
          >
            <Download className="w-4 h-4" strokeWidth={1.75} />
            Export CSV
          </PrimaryButton>
          {canEdit && (
            <PrimaryButton variant="accent" onClick={() => openEdit('new')}>
              <Plus className="w-4 h-4" strokeWidth={2} />
              Add ingredient
            </PrimaryButton>
          )}
        </div>
      </div>

      {lowCount > 0 && (
        <div className="rounded-xl border border-[#efd3c5] bg-[#f8ebe4] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="body-4 text-[#8f4323]">{lowCount} low stock alert{lowCount === 1 ? '' : 's'} active</p>
            <p className="caption-2 text-[#53424c]">Review items below reorder level or create a purchase order under Suppliers.</p>
          </div>
          <PrimaryButton variant="secondary" onClick={() => setOnlyLow((v) => !v)}>
            {onlyLow ? 'Show all ingredients' : 'Filter low stock'}
          </PrimaryButton>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#6d5b65] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ingredient, SKU, or category..." className={`${inputClass} pl-9`} />
        </div>
      </div>

      <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e8dfd1] bg-[#f8f4ee] caption-4 text-[#6d5b65]">
                <th className="py-3 px-4 font-medium">Ingredient</th>
                <th className="py-3 px-4 font-medium">Category / Supplier</th>
                <th className="py-3 px-4 font-medium text-right">On hand</th>
                <th className="py-3 px-4 font-medium text-right">Threshold</th>
                <th className="py-3 px-4 font-medium text-right">Unit cost</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e8dfd1] body-6">
              {filtered.map((item) => {
                const isLow = item.quantity <= item.reorderThreshold;
                return (
                  <tr key={item.id} className="hover:bg-[#f8f4ee]">
                    <td className="py-3 px-4">
                      <p className="body-5 text-[#241b20]">{item.name}</p>
                      <p className="caption-5 text-[#6d5b65] tabular-nums">{item.sku}</p>
                    </td>
                    <td className="py-3 px-4 text-[#53424c]">
                      {item.category}
                      <span className="block caption-5 text-[#6d5b65]">
                        {item.supplierId ? supplierNameMap.get(item.supplierId) ?? 'Unassigned' : 'No supplier'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#241b20] font-medium">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#6d5b65]">
                      {item.reorderThreshold} {item.unit}
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#53424c]">
                      {formatCurrency(item.unitCost, sym)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusLabel tone={isLow ? 'danger' : 'olive'} label={isLow ? 'Low stock' : 'In stock'} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-3 caption-3">
                        <button type="button" onClick={() => quickAdjust(item, 5)} className="text-[#4a5038] hover:underline cursor-pointer">+5</button>
                        <button type="button" onClick={() => openEdit(item)} className="text-[#45343e] hover:underline cursor-pointer">Edit</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modal !== null} title={modal === 'new' ? 'Add ingredient' : 'Edit ingredient'} onClose={() => setModal(null)}>
        <form onSubmit={save} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelClass}>Ingredient name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>SKU</label>
              <input value={sku} onChange={(e) => setSku(e.target.value)} placeholder="PRD-210" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <input value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Current quantity</label>
              <input type="number" step="0.01" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} required className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Unit</label>
              <select value={unit} onChange={(e) => setUnit(e.target.value as Ingredient['unit'])} className={inputClass}>
                {['kg', 'g', 'L', 'ml', 'pcs', 'bunch'].map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Reorder threshold</label>
              <input type="number" step="0.01" min="0" value={threshold} onChange={(e) => setThreshold(e.target.value)} required className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Unit cost ({sym})</label>
              <input type="number" step="0.01" min="0" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} required className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Primary supplier</label>
              <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className={inputClass}>
                <option value="">None</option>
                {data.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#e8dfd1]">
            <PrimaryButton type="button" variant="secondary" onClick={() => setModal(null)}>Cancel</PrimaryButton>
            <PrimaryButton type="submit" variant="primary">Save ingredient</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function RecipesView({
  data,
  onUpdate,
  notify,
}: {
  data: WorkspaceBootstrap;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const sym = data.settings.currencySymbol;
  const targetPct = data.settings.targetFoodCostPct || 29;
  const [selectedItemId, setSelectedItemId] = useState(data.menuItems[0]?.id ?? '');

  const ingById = useMemo(() => new Map(data.ingredients.map((i) => [i.id, i])), [data.ingredients]);
  const recipeByItem = useMemo(() => new Map(data.recipes.map((r) => [r.menuItemId, r])), [data.recipes]);

  const currentItem = data.menuItems.find((m) => m.id === selectedItemId);
  const existingRecipe = recipeByItem.get(selectedItemId);

  const [draftLines, setDraftLines] = useState<RecipeLine[]>(existingRecipe?.lines ?? []);
  const [yieldServings, setYieldServings] = useState(existingRecipe?.yieldServings ?? 1);
  const [notes, setNotes] = useState(existingRecipe?.notes ?? '');
  const [addIngId, setAddIngId] = useState(data.ingredients[0]?.id ?? '');
  const [addQty, setAddQty] = useState('0.2');

  function selectDish(id: string) {
    setSelectedItemId(id);
    const rec = recipeByItem.get(id);
    setDraftLines(rec?.lines ? [...rec.lines] : []);
    setYieldServings(rec?.yieldServings ?? 1);
    setNotes(rec?.notes ?? '');
  }

  const plateCost = draftLines.reduce((sum, l) => {
    const ing = ingById.get(l.ingredientId);
    return sum + (ing ? ing.unitCost * l.quantity : 0);
  }, 0) / Math.max(1, yieldServings);

  const menuPrice = currentItem?.price ?? 0;
  const foodCostPct = menuPrice > 0 ? (plateCost / menuPrice) * 100 : 0;
  const grossMargin = menuPrice - plateCost;
  const suggestedPrice = targetPct > 0 ? plateCost / (targetPct / 100) : 0;

  async function saveRecipe() {
    if (!currentItem) return;
    try {
      const saved = await apiRequest<Recipe>(`/api/recipes/${currentItem.id}`, {
        method: 'PUT',
        body: JSON.stringify({ lines: draftLines, yieldServings, notes }),
      });
      const exists = data.recipes.some((r) => r.menuItemId === currentItem.id);
      onUpdate({
        recipes: exists
          ? data.recipes.map((r) => (r.menuItemId === currentItem.id ? saved : r))
          : [...data.recipes, saved],
      });
      notify('success', `Saved recipe costing for ${currentItem.name}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save recipe.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="caption-2 text-[#6d5b65]">Target food cost {targetPct}% · Links directly to live inventory deduction when orders fire</p>
        <h1 className="heading-3 text-[#241b20] mt-1">Recipe costing</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-4 rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e8dfd1] bg-[#f8f4ee] caption-3 text-[#53424c]">
            Select menu dish
          </div>
          <div className="divide-y divide-[#e8dfd1] max-h-[540px] overflow-y-auto">
            {data.menuItems.map((m) => {
              const rec = recipeByItem.get(m.id);
              const cost = rec
                ? rec.lines.reduce((s, l) => s + (ingById.get(l.ingredientId)?.unitCost ?? 0) * l.quantity, 0) / Math.max(1, rec.yieldServings)
                : 0;
              const pct = m.price > 0 ? (cost / m.price) * 100 : 0;
              const active = m.id === selectedItemId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => selectDish(m.id)}
                  className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${active ? 'bg-[#45343e] text-[#fcfaf7]' : 'hover:bg-[#f8f4ee]'}`}
                >
                  <div className="flex justify-between gap-2">
                    <span className="body-5 truncate">{m.name}</span>
                    <span className={`caption-4 tabular-nums ${active ? 'text-[#f2a684]' : 'text-[#53424c]'}`}>{formatCurrency(m.price, sym)}</span>
                  </div>
                  <p className={`caption-5 tabular-nums mt-0.5 ${active ? 'text-[#dfd6da]' : 'text-[#6d5b65]'}`}>
                    {rec ? `Plate cost ${formatCurrency(cost, sym)} (${pct.toFixed(1)}%)` : 'No recipe linked yet'}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="lg:col-span-8 space-y-5">
          {currentItem ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-4">
                  <p className="caption-5 text-[#6d5b65]">Plate cost</p>
                  <p className="heading-5 tabular-nums text-[#241b20] mt-1">{formatCurrency(plateCost, sym)}</p>
                </div>
                <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-4">
                  <p className="caption-5 text-[#6d5b65]">Food cost %</p>
                  <p className={`heading-5 tabular-nums mt-1 ${foodCostPct > targetPct ? 'text-[#8c2d2d]' : 'text-[#4a5038]'}`}>
                    {foodCostPct.toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-4">
                  <p className="caption-5 text-[#6d5b65]">Gross profit</p>
                  <p className="heading-5 tabular-nums text-[#241b20] mt-1">{formatCurrency(grossMargin, sym)}</p>
                </div>
                <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-4">
                  <p className="caption-5 text-[#6d5b65]">Suggested price</p>
                  <p className="heading-5 tabular-nums text-[#45343e] mt-1">{formatCurrency(suggestedPrice, sym)}</p>
                </div>
              </div>

              <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="heading-5 text-[#241b20]">{currentItem.name}</h2>
                    <p className="caption-4 text-[#6d5b65]">Menu price {formatCurrency(currentItem.price, sym)} · {currentItem.station}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="caption-4 text-[#53424c]">Yield servings</label>
                    <input
                      type="number"
                      min="1"
                      value={yieldServings}
                      onChange={(e) => setYieldServings(Math.max(1, Number(e.target.value)))}
                      className="w-16 px-2 py-1 rounded border border-[#c8bba6] text-center tabular-nums"
                    />
                  </div>
                </div>

                <div className="divide-y divide-[#e8dfd1] border-y border-[#e8dfd1]">
                  {draftLines.map((line, idx) => {
                    const ing = ingById.get(line.ingredientId);
                    if (!ing) return null;
                    return (
                      <div key={`${line.ingredientId}-${idx}`} className="py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="body-5 text-[#241b20]">{ing.name}</p>
                          <p className="caption-5 text-[#6d5b65] tabular-nums">
                            {formatCurrency(ing.unitCost, sym)} / {ing.unit}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <input
                            type="number"
                            step="0.01"
                            min="0.005"
                            value={line.quantity}
                            onChange={(e) => {
                              const q = Number(e.target.value);
                              setDraftLines((prev) => prev.map((p, i) => (i === idx ? { ...p, quantity: q } : p)));
                            }}
                            className="w-20 px-2 py-1 rounded border border-[#c8bba6] text-right tabular-nums"
                          />
                          <span className="caption-4 text-[#6d5b65] w-10">{ing.unit}</span>
                          <span className="body-5 tabular-nums w-20 text-right">{formatCurrency(ing.unitCost * line.quantity, sym)}</span>
                          <button
                            type="button"
                            onClick={() => setDraftLines((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1.5 text-[#8c2d2d] hover:bg-[#f9e6e6] rounded cursor-pointer"
                            aria-label="Remove ingredient line"
                          >
                            <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {draftLines.length === 0 && (
                    <p className="py-6 caption-2 text-[#6d5b65]">No ingredients linked to this dish yet.</p>
                  )}
                </div>

                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[180px]">
                    <label className={labelClass}>Add ingredient</label>
                    <select value={addIngId} onChange={(e) => setAddIngId(e.target.value)} className={inputClass}>
                      {data.ingredients.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.unit})</option>)}
                    </select>
                  </div>
                  <div className="w-28">
                    <label className={labelClass}>Qty per batch</label>
                    <input type="number" step="0.01" min="0.005" value={addQty} onChange={(e) => setAddQty(e.target.value)} className={inputClass} />
                  </div>
                  <PrimaryButton
                    variant="secondary"
                    onClick={() => {
                      if (!addIngId || Number(addQty) <= 0) return;
                      setDraftLines((prev) => [...prev, { ingredientId: addIngId, quantity: Number(addQty) }]);
                    }}
                  >
                    Add line
                  </PrimaryButton>
                </div>

                <div>
                  <label className={labelClass}>Preparation notes</label>
                  <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
                </div>

                <div className="flex justify-end">
                  <PrimaryButton variant="primary" onClick={saveRecipe}>Save recipe costing</PrimaryButton>
                </div>
              </div>
            </>
          ) : (
            <EmptyState title="No menu items yet" description="Create dishes in Menu Studio before linking recipes." />
          )}
        </section>
      </div>
    </div>
  );
}

export function SuppliersView({
  data,
  onUpdate,
  notify,
}: {
  data: WorkspaceBootstrap;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const sym = data.settings.currencySymbol;
  const [supModal, setSupModal] = useState(false);
  const [poSupplier, setPoSupplier] = useState<Supplier | null>(null);

  const [name, setName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState('Seasonal Produce');
  const [leadTimeDays, setLeadTimeDays] = useState('2');
  const [paymentTerms, setPaymentTerms] = useState('Net 15');

  const [poIngId, setPoIngId] = useState(data.ingredients[0]?.id ?? '');
  const [poQty, setPoQty] = useState('10');

  async function saveSupplier(e: React.FormEvent) {
    e.preventDefault();
    try {
      const created = await apiRequest<Supplier>('/api/suppliers', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(), contactName: contactName.trim(), phone: phone.trim(),
          email: email.trim(), category: category.trim(), leadTimeDays: Number(leadTimeDays),
          paymentTerms: paymentTerms.trim(),
        }),
      });
      onUpdate({ suppliers: [...data.suppliers, created] });
      setSupModal(false);
      setName(''); setContactName(''); setPhone(''); setEmail('');
      notify('success', `Added supplier ${created.name}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save supplier.');
    }
  }

  async function createPO(e: React.FormEvent) {
    e.preventDefault();
    if (!poSupplier) return;
    try {
      const res = await apiRequest<{ supplier: Supplier }>(`/api/suppliers/${poSupplier.id}/purchase-orders`, {
        method: 'POST',
        body: JSON.stringify({ items: [{ ingredientId: poIngId, quantity: Number(poQty) }] }),
      });
      onUpdate({ suppliers: data.suppliers.map((s) => (s.id === res.supplier.id ? res.supplier : s)) });
      setPoSupplier(null);
      notify('success', `Purchase order placed with ${res.supplier.name}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to create purchase order.');
    }
  }

  async function receivePO(supplierId: string, poId: string) {
    try {
      const res = await apiRequest<{ supplier: Supplier; ingredients: Ingredient[]; expenses: ExpenseRecord[] }>(
        `/api/suppliers/${supplierId}/purchase-orders/${poId}/receive`,
        { method: 'POST' }
      );
      onUpdate({
        suppliers: data.suppliers.map((s) => (s.id === res.supplier.id ? res.supplier : s)),
        ingredients: res.ingredients,
        expenses: res.expenses,
      });
      notify('success', 'Delivery received. Inventory restocked and expense recorded.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not receive purchase order.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65]">{data.suppliers.length} active vendors · Receiving a delivery updates ingredient stock and expenses</p>
          <h1 className="heading-3 text-[#241b20] mt-1">Supplier management</h1>
        </div>
        <PrimaryButton variant="accent" onClick={() => setSupModal(true)}>
          <Plus className="w-4 h-4" strokeWidth={2} />
          Add supplier
        </PrimaryButton>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {data.suppliers.map((sup) => (
          <article key={sup.id} className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden flex flex-col justify-between">
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="title-2 text-[#241b20]">{sup.name}</h2>
                  <p className="caption-4 text-[#6d5b65]">{sup.category} · {sup.leadTimeDays}d lead · {sup.paymentTerms}</p>
                </div>
                <PrimaryButton variant="secondary" onClick={() => setPoSupplier(sup)}>
                  New PO
                </PrimaryButton>
              </div>
              <p className="caption-2 text-[#53424c] mt-3">
                {sup.contactName} · {sup.phone} · {sup.email}
              </p>

              <div className="mt-4 pt-4 border-t border-[#e8dfd1] space-y-2">
                <p className="caption-3 text-[#45343e]">Purchase orders ({sup.purchaseOrders.length})</p>
                {sup.purchaseOrders.map((po) => (
                  <div key={po.id} className="rounded-lg bg-[#f8f4ee] border border-[#e8dfd1] p-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="caption-1 text-[#241b20] tabular-nums">{po.poNumber} · {formatCurrency(po.totalAmount, sym)}</p>
                      <p className="caption-5 text-[#6d5b65]">
                        Expected {po.expectedDate} · {po.items.map((i) => `${i.quantity} ${i.unit} ${i.ingredientName}`).join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusLabel tone={po.status === 'received' ? 'olive' : 'amber'} label={humanizeLabel(po.status)} />
                      {po.status !== 'received' && (
                        <button
                          type="button"
                          onClick={() => receivePO(sup.id, po.id)}
                          className="caption-3 text-[#8f4323] hover:underline cursor-pointer"
                        >
                          Receive
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {sup.purchaseOrders.length === 0 && (
                  <p className="caption-5 text-[#6d5b65]">No purchase orders recorded yet.</p>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      <Modal open={supModal} title="Add supplier" onClose={() => setSupModal(false)}>
        <form onSubmit={saveSupplier} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2"><label className={labelClass}>Supplier name</label><input value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} /></div>
            <div><label className={labelClass}>Contact name</label><input value={contactName} onChange={(e) => setContactName(e.target.value)} className={inputClass} /></div>
            <div><label className={labelClass}>Category</label><input value={category} onChange={(e) => setCategory(e.target.value)} className={inputClass} /></div>
            <div><label className={labelClass}>Phone</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} /></div>
            <div><label className={labelClass}>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} /></div>
            <div><label className={labelClass}>Lead time (days)</label><input type="number" min="1" value={leadTimeDays} onChange={(e) => setLeadTimeDays(e.target.value)} className={inputClass} /></div>
            <div><label className={labelClass}>Payment terms</label><input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} className={inputClass} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#e8dfd1]">
            <PrimaryButton type="button" variant="secondary" onClick={() => setSupModal(false)}>Cancel</PrimaryButton>
            <PrimaryButton type="submit" variant="primary">Save supplier</PrimaryButton>
          </div>
        </form>
      </Modal>

      <Modal open={poSupplier !== null} title={`New purchase order · ${poSupplier?.name ?? ''}`} onClose={() => setPoSupplier(null)} maxWidth="max-w-md">
        <form onSubmit={createPO} className="space-y-4">
          <div>
            <label className={labelClass}>Ingredient</label>
            <select value={poIngId} onChange={(e) => setPoIngId(e.target.value)} className={inputClass}>
              {data.ingredients.map((i) => <option key={i.id} value={i.id}>{i.name} ({formatCurrency(i.unitCost, sym)} / {i.unit})</option>)}
            </select>
          </div>
          <div>
            <label className={labelClass}>Order quantity</label>
            <input type="number" step="0.1" min="0.1" value={poQty} onChange={(e) => setPoQty(e.target.value)} required className={inputClass} />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#e8dfd1]">
            <PrimaryButton type="button" variant="secondary" onClick={() => setPoSupplier(null)}>Cancel</PrimaryButton>
            <PrimaryButton type="submit" variant="primary">Place purchase order</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
