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
