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
