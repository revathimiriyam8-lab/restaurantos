import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, Trash2 } from 'lucide-react';
import type { KitchenStation, MenuCategory, MenuItem, WorkspaceBootstrap } from '../../types';
import { apiRequest, downloadAuthenticatedFile, formatCurrency } from '../../lib/api';
import { EmptyState, inputClass, labelClass, Modal, PrimaryButton, StatusLabel } from '../ui';

const STATIONS: KitchenStation[] = ['Hot Line', 'Cold Station', 'Pastry', 'Bar'];
const TONE_SWATCH: Record<MenuItem['accentTone'], string> = {
  aubergine: 'bg-[#45343e] text-[#fcfaf7]',
  burnt: 'bg-[#a4512d] text-[#fcfaf7]',
  olive: 'bg-[#5c6247] text-[#fcfaf7]',
  cream: 'bg-[#e8dfd1] text-[#241b20]',
};

export function MenuStudioView({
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
  const [activeCat, setActiveCat] = useState<string>('all');
  const [itemModal, setItemModal] = useState<MenuItem | 'new' | null>(null);
  const [catModal, setCatModal] = useState(false);

  // Item form state
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(data.categories[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('18.00');
  const [station, setStation] = useState<KitchenStation>('Hot Line');
  const [prepMinutes, setPrepMinutes] = useState('14');
  const [dietaryText, setDietaryText] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [accentTone, setAccentTone] = useState<MenuItem['accentTone']>('aubergine');
  const [available, setAvailable] = useState(true);
  const [saving, setSaving] = useState(false);

  // Category form state
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const recipeCostMap = useMemo(() => {
    const ingMap = new Map(data.ingredients.map((i) => [i.id, i]));
    const costMap = new Map<string, number>();
    for (const r of data.recipes) {
      const total = r.lines.reduce((sum, l) => {
        const ing = ingMap.get(l.ingredientId);
        return sum + (ing ? ing.unitCost * l.quantity : 0);
      }, 0);
      costMap.set(r.menuItemId, total / Math.max(1, r.yieldServings));
    }
    return costMap;
  }, [data.ingredients, data.recipes]);

  const catNameMap = useMemo(
    () => new Map(data.categories.map((c) => [c.id, c.name])),
    [data.categories]
  );

  const filtered = data.menuItems.filter((item) => {
    if (activeCat !== 'all' && item.categoryId !== activeCat) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.station.toLowerCase().includes(q)
    );
  });

  function openNewItem() {
    setName('');
    setCategoryId(activeCat !== 'all' ? activeCat : data.categories[0]?.id ?? '');
    setDescription('');
    setPrice('18.00');
    setStation('Hot Line');
    setPrepMinutes('14');
    setDietaryText('');
    setImageUrl('');
    setAccentTone('aubergine');
    setAvailable(true);
    setItemModal('new');
  }

  function openEditItem(item: MenuItem) {
    setName(item.name);
    setCategoryId(item.categoryId);
    setDescription(item.description);
    setPrice(item.price.toFixed(2));
    setStation(item.station);
    setPrepMinutes(String(item.prepMinutes));
    setDietaryText(item.dietaryTags.join(', '));
    setImageUrl(item.imageUrl ?? '');
    setAccentTone(item.accentTone);
    setAvailable(item.available);
    setItemModal(item);
  }

  async function saveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      notify('error', 'Menu item name is required.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        categoryId,
        description: description.trim(),
        price: Number(price),
        station,
        prepMinutes: Number(prepMinutes),
        dietaryTags: dietaryText.split(',').map((t) => t.trim()).filter(Boolean),
        imageUrl: imageUrl.trim(),
        accentTone,
        available,
      };
      if (itemModal === 'new') {
        const created = await apiRequest<MenuItem>('/api/menu', { method: 'POST', body: JSON.stringify(payload) });
        onUpdate({ menuItems: [...data.menuItems, created] });
        notify('success', `Added ${created.name} to the menu.`);
      } else if (itemModal) {
        const updated = await apiRequest<MenuItem>(`/api/menu/${itemModal.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        onUpdate({ menuItems: data.menuItems.map((m) => (m.id === updated.id ? updated : m)) });
        notify('success', `Saved changes to ${updated.name}.`);
      }
      setItemModal(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save menu item.');
    } finally {
      setSaving(false);
    }
  }

  async function toggleAvailability(item: MenuItem) {
    try {
      const updated = await apiRequest<MenuItem>(`/api/menu/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ available: !item.available }),
      });
      onUpdate({ menuItems: data.menuItems.map((m) => (m.id === updated.id ? updated : m)) });
      notify('success', `${updated.name} marked ${updated.available ? 'available' : 'unavailable (86d)'}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not update availability.');
    }
  }

  async function deleteItem(item: MenuItem) {
    try {
      await apiRequest(`/api/menu/${item.id}`, { method: 'DELETE' });
      onUpdate({
        menuItems: data.menuItems.filter((m) => m.id !== item.id),
        recipes: data.recipes.filter((r) => r.menuItemId !== item.id),
      });
      notify('success', `Removed ${item.name} from the menu.`);
      setItemModal(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not remove menu item.');
    }
  }

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!catName.trim()) {
      notify('error', 'Category name is required.');
      return;
    }
    try {
      const created = await apiRequest<MenuCategory>('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName.trim(), description: catDesc.trim() }),
      });
      onUpdate({ categories: [...data.categories, created] });
      setCatName('');
      setCatDesc('');
      notify('success', `Created category ${created.name}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not create category.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65]">{data.menuItems.length} dishes across {data.categories.length} sections</p>
          <h1 className="heading-3 text-[#241b20] mt-1">Menu studio</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PrimaryButton
            variant="secondary"
            onClick={() => downloadAuthenticatedFile('/api/export/menu', 'restaurantos-menu.csv').catch((e) => notify('error', e.message))}
          >
            <Download className="w-4 h-4" strokeWidth={1.75} />
            Export CSV
          </PrimaryButton>
          {canEdit && (
            <>
              <PrimaryButton variant="secondary" onClick={() => setCatModal(true)}>
                Categories
              </PrimaryButton>
              <PrimaryButton variant="accent" onClick={openNewItem}>
                <Plus className="w-4 h-4" strokeWidth={2} />
                Add dish
              </PrimaryButton>
            </>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ebe3d6] overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setActiveCat('all')}
            className={`px-3 py-1.5 rounded-lg caption-3 whitespace-nowrap cursor-pointer transition-colors ${
              activeCat === 'all' ? 'bg-[#fcfaf7] text-[#241b20] shadow-xs' : 'text-[#53424c] hover:text-[#241b20]'
            }`}
          >
            All ({data.menuItems.length})
          </button>
          {data.categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCat(c.id)}
              className={`px-3 py-1.5 rounded-lg caption-3 whitespace-nowrap cursor-pointer transition-colors ${
                activeCat === c.id ? 'bg-[#fcfaf7] text-[#241b20] shadow-xs' : 'text-[#53424c] hover:text-[#241b20]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#6d5b65] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search dishes or stations..."
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {/* Menu grid */}
      {filtered.length === 0 ? (
        <EmptyState
          title="No dishes match this view"
          description="Try clearing your search filter or add a new seasonal item to this category."
          actionLabel={canEdit ? 'Add dish' : undefined}
          onAction={canEdit ? openNewItem : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const cost = recipeCostMap.get(item.id);
            const marginPct = cost !== undefined && item.price > 0 ? ((item.price - cost) / item.price) * 100 : null;
            const initials = item.name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase();

            return (
              <article
                key={item.id}
                className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden flex flex-col justify-between"
              >
                <div className="p-5">
                  <div className="flex items-start gap-3">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-lg object-cover shrink-0 border border-[#e8dfd1]"
                      />
                    ) : (
                      <div className={`w-12 h-12 rounded-lg flex items-center justify-center caption-3 shrink-0 ${TONE_SWATCH[item.accentTone]}`}>
                        {initials}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="title-3 text-[#241b20] truncate">{item.name}</h2>
                        <span className="body-4 text-[#241b20] tabular-nums shrink-0">{formatCurrency(item.price, sym)}</span>
                      </div>
                      <p className="caption-5 text-[#6d5b65] mt-0.5">
                        {catNameMap.get(item.categoryId) ?? 'Uncategorized'} · {item.station} · {item.prepMinutes} min
                      </p>
                    </div>
                  </div>
                  <p className="body-6 text-[#53424c] mt-3">{item.description || 'No description added yet.'}</p>
                  {item.dietaryTags.length > 0 && (
                    <p className="caption-5 text-[#4a5038] mt-2">{item.dietaryTags.join(' · ')}</p>
                  )}
                </div>

                <div className="px-5 py-3 border-t border-[#e8dfd1] bg-[#f8f4ee] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <StatusLabel tone={item.available ? 'olive' : 'danger'} label={item.available ? 'Available' : 'Unavailable'} />
                    {marginPct !== null && (
                      <span className="caption-5 text-[#6d5b65] tabular-nums">
                        Margin {marginPct.toFixed(0)}%
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleAvailability(item)}
                      className="caption-3 text-[#45343e] hover:text-[#a4512d] cursor-pointer whitespace-nowrap"
                    >
                      {item.available ? 'Mark 86' : 'Restore'}
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditItem(item)}
                        className="caption-3 text-[#8f4323] hover:text-[#241b20] cursor-pointer whitespace-nowrap"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Dish Modal */}
      <Modal
        open={itemModal !== null}
        title={itemModal === 'new' ? 'Add menu item' : 'Edit menu item'}
        subtitle="Changes immediately reflect across orders, kitchen station routing, and recipe costing."
        onClose={() => setItemModal(null)}
      >
        <form onSubmit={saveItem} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelClass}>Dish name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} placeholder="Wood Fired Branzino" />
            </div>
            <div>
              <label className={labelClass}>Category</label>
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputClass}>
                {data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Price ({sym})</label>
              <input type="number" step="0.01" min="0" value={price} onChange={(e) => setPrice(e.target.value)} required className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Kitchen station</label>
              <select value={station} onChange={(e) => setStation(e.target.value as KitchenStation)} className={inputClass}>
                {STATIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Prep time (minutes)</label>
              <input type="number" min="1" value={prepMinutes} onChange={(e) => setPrepMinutes(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Description</label>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Dietary notes (comma separated)</label>
              <input value={dietaryText} onChange={(e) => setDietaryText(e.target.value)} placeholder="Vegetarian, Gluten Free" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Card tone</label>
              <select value={accentTone} onChange={(e) => setAccentTone(e.target.value as MenuItem['accentTone'])} className={inputClass}>
                <option value="aubergine">Dark Aubergine</option>
                <option value="burnt">Burnt Orange</option>
                <option value="olive">Olive</option>
                <option value="cream">Warm Cream</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Optional image URL (https://)</label>
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Leave blank to use monogram tile" className={inputClass} />
            </div>
          </div>

          <label className="flex items-center gap-2 body-6 text-[#241b20] cursor-pointer">
            <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} className="accent-[#45343e]" />
            Available for ordering tonight
          </label>

          <div className="flex items-center justify-between pt-4 border-t border-[#e8dfd1]">
            {itemModal && itemModal !== 'new' ? (
              <PrimaryButton type="button" variant="danger" onClick={() => deleteItem(itemModal)}>
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                Delete
              </PrimaryButton>
            ) : <span />}
            <div className="flex items-center gap-2">
              <PrimaryButton type="button" variant="secondary" onClick={() => setItemModal(null)}>Cancel</PrimaryButton>
              <PrimaryButton type="submit" variant="primary" disabled={saving}>{saving ? 'Saving...' : 'Save dish'}</PrimaryButton>
            </div>
          </div>
        </form>
      </Modal>

      {/* Categories Modal */}
      <Modal open={catModal} title="Menu categories" onClose={() => setCatModal(false)}>
        <div className="space-y-4">
          <div className="divide-y divide-[#e8dfd1] border-y border-[#e8dfd1]">
            {data.categories.map((c) => (
              <div key={c.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="body-5 text-[#241b20]">{c.name}</p>
                  <p className="caption-5 text-[#6d5b65]">{c.description || 'No description'}</p>
                </div>
                <span className="caption-4 text-[#6d5b65] tabular-nums">
                  {data.menuItems.filter((i) => i.categoryId === c.id).length} items
                </span>
              </div>
            ))}
          </div>
          <form onSubmit={saveCategory} className="space-y-3 pt-2">
            <h3 className="title-4 text-[#241b20]">Add new category</h3>
            <input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Category name (e.g. Weekend Brunch)" className={inputClass} required />
            <input value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Short description" className={inputClass} />
            <div className="flex justify-end">
              <PrimaryButton type="submit" variant="primary">Add category</PrimaryButton>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
