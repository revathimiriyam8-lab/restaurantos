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
