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
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {filtered.map((tbl) => {
          const linkedOrder = data.orders.find((o) => o.id === tbl.currentOrderId);
          const linkedRes = data.reservations.find((r) => r.id === tbl.currentReservationId);
          const surface = {
            available: 'bg-[#fcfaf7] border-[#d7dbc8]',
            seated: 'bg-[#45343e] border-[#45343e] text-[#fcfaf7]',
            reserved: 'bg-[#f8ebe4] border-[#efd3c5]',
            clearing: 'bg-[#fbf1e0] border-[#e8d2ac]',
          }[tbl.status];
          const mutedText = tbl.status === 'seated' ? 'text-[#dfd6da]' : 'text-[#6d5b65]';

          return (
            <div key={tbl.id} className={`rounded-xl border p-5 flex flex-col justify-between min-h-[178px] ${surface}`}>
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="heading-5 tabular-nums">{tbl.number}</h2>
                    <p className={`caption-5 ${mutedText}`}>{tbl.section} · {tbl.capacity} seats</p>
                  </div>
                  <span className={`caption-3 ${tbl.status === 'seated' ? 'text-[#f2a684]' : tbl.status === 'available' ? 'text-[#4a5038]' : tbl.status === 'reserved' ? 'text-[#8f4323]' : 'text-[#86520e]'}`}>
                    {humanizeLabel(tbl.status)}
                  </span>
                </div>
                <div className={`mt-3 caption-4 ${mutedText} space-y-1`}>
                  {linkedOrder && <p>Order {linkedOrder.orderNumber} ({humanizeLabel(linkedOrder.status)})</p>}
                  {linkedRes && <p>Booked: {linkedRes.guestName} · {linkedRes.time}</p>}
                  {!linkedOrder && !linkedRes && tbl.notes && <p>{tbl.notes}</p>}
                </div>
              </div>

              <div className={`mt-4 pt-3 border-t flex items-center justify-between gap-2 ${tbl.status === 'seated' ? 'border-[#5f4a56]' : 'border-[#e8dfd1]'}`}>
                <div className="flex items-center gap-3">
                  {tbl.status !== 'seated' && (
                    <button
                      type="button"
                      onClick={() => onStartOrderForTable(tbl.id)}
                      className="caption-3 text-[#8f4323] hover:underline cursor-pointer"
                    >
                      Open order
                    </button>
                  )}
                  {tbl.status === 'clearing' && (
                    <button
                      type="button"
                      onClick={() => quickStatus(tbl, 'available')}
                      className="caption-3 text-[#4a5038] hover:underline cursor-pointer"
                    >
                      Mark clean
                    </button>
                  )}
                  {tbl.status === 'seated' && (
                    <button
                      type="button"
                      onClick={() => quickStatus(tbl, 'clearing')}
                      className="caption-3 text-[#fcfaf7] hover:underline cursor-pointer"
                    >
                      Set clearing
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => openEdit(tbl)}
                  className={`caption-3 cursor-pointer hover:underline ${tbl.status === 'seated' ? 'text-[#dfd6da]' : 'text-[#45343e]'}`}
                >
                  Edit
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={modal !== null} title={modal === 'new' ? 'Add dining table' : 'Edit table'} onClose={() => setModal(null)}>
        <form onSubmit={saveTable} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Table number</label>
              <input value={number} onChange={(e) => setNumber(e.target.value)} required placeholder="T7" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Section</label>
              <select value={section} onChange={(e) => setSection(e.target.value as TableSection)} className={inputClass}>
                {SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className={labelClass}>Seating capacity</label>
              <input type="number" min="1" max="24" value={capacity} onChange={(e) => setCapacity(e.target.value)} required className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as TableStatus)} className={inputClass}>
                <option value="available">Available</option>
                <option value="seated">Seated</option>
                <option value="reserved">Reserved</option>
                <option value="clearing">Clearing</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Notes</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Corner banquette, heater nearby" className={inputClass} />
            </div>
          </div>
          <div className="flex items-center justify-between pt-4 border-t border-[#e8dfd1]">
            {modal && modal !== 'new' && canEdit ? (
              <PrimaryButton type="button" variant="danger" onClick={() => deleteTable(modal)}>
                <Trash2 className="w-4 h-4" strokeWidth={1.75} />
                Delete
              </PrimaryButton>
            ) : <span />}
            <div className="flex items-center gap-2">
              <PrimaryButton type="button" variant="secondary" onClick={() => setModal(null)}>Cancel</PrimaryButton>
              <PrimaryButton type="submit" variant="primary">Save table</PrimaryButton>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ReservationsView({
  data,
  onUpdate,
  notify,
}: {
  data: WorkspaceBootstrap;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modal, setModal] = useState(false);

  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState('19:30');
  const [partySize, setPartySize] = useState('4');
  const [tableId, setTableId] = useState('');
  const [notes, setNotes] = useState('');

  const availableTables = data.tables.filter((t) => t.status === 'available');

  const filtered = data.reservations.filter((r) => {
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return r.guestName.toLowerCase().includes(q) || r.guestPhone.toLowerCase().includes(q) || r.notes.toLowerCase().includes(q);
  });

  async function createReservation(e: React.FormEvent) {
    e.preventDefault();
    if (!guestName.trim()) {
      notify('error', 'Guest name is required.');
      return;
    }
    try {
      const res = await apiRequest<{ reservation: Reservation; tables: RestaurantTable[] }>('/api/reservations', {
        method: 'POST',
        body: JSON.stringify({
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim(),
          guestEmail: guestEmail.trim(),
          date,
          time,
          partySize: Number(partySize),
          tableId: tableId || null,
          status: 'confirmed',
          notes: notes.trim(),
        }),
      });
      onUpdate({
        reservations: [res.reservation, ...data.reservations],
        tables: res.tables,
      });
      setModal(false);
      setGuestName('');
      setGuestPhone('');
      setGuestEmail('');
      setNotes('');
      setTableId('');
      notify('success', `Saved reservation for ${res.reservation.guestName}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to create reservation.');
    }
  }

  async function updateReservation(id: string, patch: { status?: ReservationStatus; tableId?: string | null }) {
    try {
      const res = await apiRequest<{ reservation: Reservation; tables: RestaurantTable[] }>(`/api/reservations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      onUpdate({
        reservations: data.reservations.map((r) => (r.id === id ? res.reservation : r)),
        tables: res.tables,
      });
      notify('success', `Updated reservation for ${res.reservation.guestName}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to update reservation.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65]">
            {data.reservations.filter((r) => r.status === 'confirmed').length} confirmed bookings · {availableTables.length} tables currently open
          </p>
          <h1 className="heading-3 text-[#241b20] mt-1">Reservation manager</h1>
        </div>
        <PrimaryButton variant="accent" onClick={() => setModal(true)}>
          <Plus className="w-4 h-4" strokeWidth={2} />
          New reservation
        </PrimaryButton>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#ebe3d6] overflow-x-auto max-w-full">
          {['all', 'confirmed', 'seated', 'completed', 'cancelled'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg caption-3 whitespace-nowrap cursor-pointer ${
                statusFilter === st ? 'bg-[#fcfaf7] text-[#241b20] shadow-xs' : 'text-[#53424c] hover:text-[#241b20]'
              }`}
            >
              {st === 'all' ? 'All' : humanizeLabel(st)}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#6d5b65] absolute left-3 top-1/2 -translate-y-1/2" strokeWidth={1.75} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search guest or phone..." className={`${inputClass} pl-9`} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No reservations found"
          description="Record a new guest booking and assign it directly to an open table."
          actionLabel="New reservation"
          onAction={() => setModal(true)}
        />
      ) : (
        <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e8dfd1] bg-[#f8f4ee] caption-4 text-[#6d5b65]">
                  <th className="py-3 px-4 font-medium">Guest</th>
                  <th className="py-3 px-4 font-medium">Date & time</th>
                  <th className="py-3 px-4 font-medium text-right">Party</th>
                  <th className="py-3 px-4 font-medium">Assigned table</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8dfd1] body-6">
                {filtered.map((res) => {
                  const assignedTbl = data.tables.find((t) => t.id === res.tableId);
                  return (
                    <tr key={res.id} className="hover:bg-[#f8f4ee]">
                      <td className="py-3 px-4">
                        <p className="body-5 text-[#241b20]">{res.guestName}</p>
                        <p className="caption-5 text-[#6d5b65]">{res.guestPhone || res.guestEmail || 'No contact listed'}</p>
                      </td>
                      <td className="py-3 px-4 tabular-nums text-[#53424c]">
                        {res.date} · {res.time}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#241b20]">{res.partySize}</td>
                      <td className="py-3 px-4">
                        {res.status === 'confirmed' || res.status === 'seated' ? (
                          <select
                            aria-label={`Assign table for ${res.guestName}`}
                            value={res.tableId ?? ''}
                            onChange={(e) => updateReservation(res.id, { tableId: e.target.value || null })}
                            className="px-2.5 py-1.5 rounded-lg border border-[#c8bba6] bg-[#fcfaf7] caption-4 text-[#241b20]"
                          >
                            <option value="">Unassigned</option>
                            {assignedTbl && !availableTables.some((t) => t.id === assignedTbl.id) && (
                              <option value={assignedTbl.id}>{assignedTbl.number} ({assignedTbl.capacity} seats)</option>
                            )}
                            {availableTables.map((t) => (
                              <option key={t.id} value={t.id}>{t.number} · {t.section} ({t.capacity})</option>
                            ))}
                          </select>
                        ) : (
                          <span className="caption-4 text-[#6d5b65]">{assignedTbl ? assignedTbl.number : 'None'}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <StatusLabel
                          tone={res.status === 'seated' || res.status === 'completed' ? 'olive' : res.status === 'cancelled' || res.status === 'no_show' ? 'danger' : 'burnt'}
                          label={humanizeLabel(res.status)}
                        />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-3 caption-3">
                          {res.status === 'confirmed' && (
                            <button type="button" onClick={() => updateReservation(res.id, { status: 'seated' })} className="text-[#4a5038] hover:underline cursor-pointer">
                              Seat
                            </button>
                          )}
                          {res.status === 'seated' && (
                            <button type="button" onClick={() => updateReservation(res.id, { status: 'completed' })} className="text-[#45343e] hover:underline cursor-pointer">
                              Complete
                            </button>
                          )}
                          {res.status === 'confirmed' && (
                            <button type="button" onClick={() => updateReservation(res.id, { status: 'cancelled' })} className="text-[#8c2d2d] hover:underline cursor-pointer">
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modal} title="Record reservation" subtitle="Optionally assign an available table immediately." onClose={() => setModal(false)}>
        <form onSubmit={createReservation} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelClass}>Guest name</label>
              <input value={guestName} onChange={(e) => setGuestName(e.target.value)} required placeholder="Maya Chen" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Phone</label>
              <input value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} placeholder="(503) 555-0192" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Email</label>
              <input type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} placeholder="guest@example.com" className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Time</label>
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Party size</label>
              <input type="number" min="1" max="20" value={partySize} onChange={(e) => setPartySize(e.target.value)} required className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Assign available table</label>
              <select value={tableId} onChange={(e) => setTableId(e.target.value)} className={inputClass}>
                <option value="">Assign later</option>
                {availableTables.map((t) => (
                  <option key={t.id} value={t.id}>{t.number} · {t.section} ({t.capacity} seats)</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Dietary or seating notes</label>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4 border-t border-[#e8dfd1]">
            <PrimaryButton type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</PrimaryButton>
            <PrimaryButton type="submit" variant="primary">Save reservation</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
