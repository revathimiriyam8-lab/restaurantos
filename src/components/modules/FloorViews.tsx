import React, { useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type {
  Reservation,
  ReservationStatus,
  RestaurantTable,
  TableSection,
  TableStatus,
  WorkspaceBootstrap,
} from '../../types';
import { apiRequest, getTodayISO, humanizeLabel } from '../../lib/api';
import { EmptyState, inputClass, labelClass, Modal, PrimaryButton, StatusLabel } from '../ui';

const SECTIONS: TableSection[] = ['Main Dining', 'Patio', 'Bar', 'Private Room'];

export function TablesView({
  data,
  canEdit,
  onUpdate,
  onStartOrderForTable,
  notify,
}: {
  data: WorkspaceBootstrap;
  canEdit: boolean;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  onStartOrderForTable: (tableId: string) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [modal, setModal] = useState<RestaurantTable | 'new' | null>(null);
  const [number, setNumber] = useState('');
  const [section, setSection] = useState<TableSection>('Main Dining');
  const [capacity, setCapacity] = useState('4');
  const [status, setStatus] = useState<TableStatus>('available');
  const [notes, setNotes] = useState('');

  const filtered = data.tables.filter((t) => sectionFilter === 'all' || t.section === sectionFilter);

  function openNew() {
    setNumber('');
    setSection('Main Dining');
    setCapacity('4');
    setStatus('available');
    setNotes('');
    setModal('new');
  }

  function openEdit(tbl: RestaurantTable) {
    setNumber(tbl.number);
    setSection(tbl.section);
    setCapacity(String(tbl.capacity));
    setStatus(tbl.status);
    setNotes(tbl.notes);
    setModal(tbl);
  }

  async function saveTable(e: React.FormEvent) {
    e.preventDefault();
    try {
      const payload = { number: number.trim(), section, capacity: Number(capacity), status, notes: notes.trim() };
      if (modal === 'new') {
        const created = await apiRequest<RestaurantTable>('/api/tables', { method: 'POST', body: JSON.stringify(payload) });
        onUpdate({ tables: [...data.tables, created] });
        notify('success', `Added table ${created.number}.`);
      } else if (modal) {
        const updated = await apiRequest<RestaurantTable>(`/api/tables/${modal.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        onUpdate({ tables: data.tables.map((t) => (t.id === updated.id ? updated : t)) });
        notify('success', `Updated table ${updated.number}.`);
      }
      setModal(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to save table.');
    }
  }

  async function quickStatus(tbl: RestaurantTable, next: TableStatus) {
    try {
      const updated = await apiRequest<RestaurantTable>(`/api/tables/${tbl.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: next }),
      });
      onUpdate({ tables: data.tables.map((t) => (t.id === updated.id ? updated : t)) });
      notify('success', `Table ${updated.number} marked ${humanizeLabel(next)}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not update table status.');
    }
  }

  async function deleteTable(tbl: RestaurantTable) {
    try {
      await apiRequest(`/api/tables/${tbl.id}`, { method: 'DELETE' });
      onUpdate({ tables: data.tables.filter((t) => t.id !== tbl.id) });
      notify('success', `Removed table ${tbl.number}.`);
      setModal(null);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not remove table.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65]">
            {data.tables.filter((t) => t.status === 'available').length} available · {data.tables.filter((t) => t.status === 'seated').length} seated · {data.tables.filter((t) => t.status === 'reserved').length} reserved
          </p>
          <h1 className="heading-3 text-[#241b20] mt-1">Table management</h1>
        </div>
        {canEdit && (
          <PrimaryButton variant="accent" onClick={openNew}>
            <Plus className="w-4 h-4" strokeWidth={2} />
            Add table
          </PrimaryButton>
        )}
      </div>

      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ebe3d6] overflow-x-auto max-w-fit">
        {['all', ...SECTIONS].map((sec) => (
          <button
            key={sec}
            type="button"
            onClick={() => setSectionFilter(sec)}
            className={`px-3 py-1.5 rounded-lg caption-3 whitespace-nowrap cursor-pointer ${
              sectionFilter === sec ? 'bg-[#fcfaf7] text-[#241b20] shadow-xs' : 'text-[#53424c] hover:text-[#241b20]'
            }`}
          >
            {sec === 'all' ? 'All sections' : sec}
          </button>
