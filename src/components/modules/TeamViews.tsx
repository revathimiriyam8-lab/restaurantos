import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { AttendanceStatus, ShiftRecord, StaffMember, UserRole, WorkspaceBootstrap } from '../../types';
import { apiRequest, calcShiftHours, formatCurrency, getTodayISO, humanizeLabel } from '../../lib/api';
import { inputClass, labelClass, Modal, PrimaryButton, StatusLabel } from '../ui';

export function StaffView({
  data,
  onUpdate,
  notify,
}: {
  data: WorkspaceBootstrap;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const sym = data.settings.currencySymbol;
  const today = getTodayISO();
  const [modal, setModal] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('service');
  const [jobTitle, setJobTitle] = useState('Server');
  const [hourlyRate, setHourlyRate] = useState('22.00');

  async function saveMember(e: React.FormEvent) {
    e.preventDefault();
    try {
      const created = await apiRequest<StaffMember>('/api/staff', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), email: email.trim(), phone: phone.trim(), role, jobTitle: jobTitle.trim(), hourlyRate: Number(hourlyRate) }),
      });
      onUpdate({ staff: [...data.staff, created] });
      setModal(false);
      setName(''); setEmail(''); setPhone('');
      notify('success', `Added ${created.name} to the team roster.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to add team member.');
    }
  }

  async function markAttendance(member: StaffMember, status: AttendanceStatus) {
    try {
      const updated = await apiRequest<StaffMember>(`/api/staff/${member.id}/attendance`, {
        method: 'POST',
        body: JSON.stringify({ date: today, status }),
      });
      onUpdate({ staff: data.staff.map((m) => (m.id === updated.id ? updated : m)) });
      notify('success', `${member.name} marked ${humanizeLabel(status)}.`);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to record attendance.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65]">
            {data.staff.filter((s) => s.active).length} active team members · Attendance for {today}
          </p>
          <h1 className="heading-3 text-[#241b20] mt-1">Staff management</h1>
        </div>
        <PrimaryButton variant="accent" onClick={() => setModal(true)}>
          <Plus className="w-4 h-4" strokeWidth={2} />
          Add staff member
        </PrimaryButton>
      </div>

      <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e8dfd1] bg-[#f8f4ee] caption-4 text-[#6d5b65]">
                <th className="py-3 px-4 font-medium">Team member</th>
                <th className="py-3 px-4 font-medium">Role & title</th>
                <th className="py-3 px-4 font-medium text-right">Hourly rate</th>
                <th className="py-3 px-4 font-medium">Today status</th>
                <th className="py-3 px-4 font-medium text-right">Attendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e8dfd1] body-6">
              {data.staff.map((m) => {
                const todayRec = m.attendance.find((a) => a.date === today);
                const status = todayRec?.status ?? 'scheduled';
                return (
                  <tr key={m.id} className="hover:bg-[#f8f4ee]">
                    <td className="py-3 px-4">
                      <p className="body-5 text-[#241b20]">{m.name}</p>
                      <p className="caption-5 text-[#6d5b65]">{m.email} · {m.phone}</p>
                    </td>
                    <td className="py-3 px-4 text-[#53424c]">
                      {m.jobTitle}
                      <span className="block caption-5 text-[#6d5b65]">{humanizeLabel(m.role)} · Since {m.hireDate}</span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums text-[#241b20]">{formatCurrency(m.hourlyRate, sym)}</td>
                    <td className="py-3 px-4">
                      <StatusLabel
                        tone={status === 'clocked_in' ? 'olive' : status === 'absent' ? 'danger' : status === 'clocked_out' ? 'neutral' : 'amber'}
                        label={humanizeLabel(status)}
                      />
                      {todayRec?.clockIn && (
                        <span className="block caption-5 text-[#6d5b65] tabular-nums">
                          In {todayRec.clockIn}{todayRec.clockOut ? ` · Out ${todayRec.clockOut}` : ''}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-3 caption-3">
                        <button type="button" onClick={() => markAttendance(m, 'clocked_in')} className="text-[#4a5038] hover:underline cursor-pointer">
                          Clock in
                        </button>
                        <button type="button" onClick={() => markAttendance(m, 'clocked_out')} className="text-[#45343e] hover:underline cursor-pointer">
                          Clock out
                        </button>
                        <button type="button" onClick={() => markAttendance(m, 'absent')} className="text-[#8c2d2d] hover:underline cursor-pointer">
                          Absent
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modal} title="Add staff member" onClose={() => setModal(false)}>
        <form onSubmit={saveMember} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2"><label className={labelClass}>Full name</label><input value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} /></div>
            <div><label className={labelClass}>Email</label><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} /></div>
            <div><label className={labelClass}>Phone</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} /></div>
            <div>
              <label className={labelClass}>Access role</label>
              <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className={inputClass}>
                <option value="service">Service staff</option>
                <option value="kitchen">Kitchen staff</option>
                <option value="manager">Manager</option>
                <option value="owner">Owner</option>
              </select>
            </div>
            <div><label className={labelClass}>Job title</label><input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className={inputClass} /></div>
            <div><label className={labelClass}>Hourly rate ({sym})</label><input type="number" step="0.5" min="0" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} required className={inputClass} /></div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#e8dfd1]">
            <PrimaryButton type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</PrimaryButton>
            <PrimaryButton type="submit" variant="primary">Save member</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ShiftsView({
  data,
  onUpdate,
  notify,
}: {
  data: WorkspaceBootstrap;
  onUpdate: (patch: Partial<WorkspaceBootstrap>) => void;
  notify: (type: 'success' | 'error', message: string) => void;
}) {
  const sym = data.settings.currencySymbol;
  const [modal, setModal] = useState(false);
  const [staffId, setStaffId] = useState(data.staff[0]?.id ?? '');
  const [date, setDate] = useState(getTodayISO());
  const [startTime, setStartTime] = useState('15:00');
  const [endTime, setEndTime] = useState('22:30');
  const [station, setStation] = useState('Main Dining');
  const [notes, setNotes] = useState('');

  const staffById = useMemo(() => new Map(data.staff.map((s) => [s.id, s])), [data.staff]);

  const weekDates = useMemo(() => {
    const base = new Date();
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return {
        iso: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
      };
    });
  }, []);

  const totalHours = data.shifts.reduce((sum, s) => sum + calcShiftHours(s.startTime, s.endTime), 0);
  const estimatedLabor = data.shifts.reduce((sum, s) => {
    const member = staffById.get(s.staffId);
    return sum + calcShiftHours(s.startTime, s.endTime) * (member?.hourlyRate ?? 0);
  }, 0);

  async function saveShift(e: React.FormEvent) {
    e.preventDefault();
    try {
      const created = await apiRequest<ShiftRecord>('/api/shifts', {
        method: 'POST',
        body: JSON.stringify({ staffId, date, startTime, endTime, station, notes: notes.trim() }),
      });
      onUpdate({ shifts: [...data.shifts, created] });
      setModal(false);
      setNotes('');
      notify('success', 'Shift added to planner.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to schedule shift.');
    }
  }

  async function removeShift(id: string) {
    try {
      await apiRequest(`/api/shifts/${id}`, { method: 'DELETE' });
      onUpdate({ shifts: data.shifts.filter((s) => s.id !== id) });
      notify('success', 'Shift removed.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Could not delete shift.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="caption-2 text-[#6d5b65] tabular-nums">
            {totalHours.toFixed(1)} scheduled hours · Est. labor {formatCurrency(estimatedLabor, sym)}
          </p>
          <h1 className="heading-3 text-[#241b20] mt-1">Shift planner</h1>
        </div>
        <PrimaryButton variant="accent" onClick={() => setModal(true)}>
          <Plus className="w-4 h-4" strokeWidth={2} />
          Assign shift
        </PrimaryButton>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {weekDates.slice(0, 4).map((day) => {
          const dayShifts = data.shifts.filter((s) => s.date === day.iso);
          return (
            <div key={day.iso} className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
              <div className="px-4 py-3 border-b border-[#e8dfd1] bg-[#f8f4ee] flex justify-between items-center">
                <span className="title-4 text-[#241b20]">{day.label}</span>
                <span className="caption-5 text-[#6d5b65] tabular-nums">{dayShifts.length} shifts</span>
              </div>
              <div className="p-3 space-y-2.5 min-h-[160px]">
                {dayShifts.map((sh) => {
                  const member = staffById.get(sh.staffId);
                  return (
                    <div key={sh.id} className="rounded-lg border border-[#e8dfd1] bg-[#f8f4ee] p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="body-5 text-[#241b20]">{member?.name ?? 'Staff'}</p>
                          <p className="caption-5 text-[#8f4323] tabular-nums">{sh.startTime} – {sh.endTime}</p>
                        </div>
                        <button type="button" onClick={() => removeShift(sh.id)} className="text-[#8c2d2d] p-1 hover:bg-[#f9e6e6] rounded cursor-pointer" aria-label="Delete shift">
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                      <p className="caption-5 text-[#6d5b65] mt-1">{sh.station}{sh.notes ? ` · ${sh.notes}` : ''}</p>
                    </div>
                  );
                })}
                {dayShifts.length === 0 && (
                  <p className="caption-5 text-[#6d5b65] p-2">No shifts assigned yet.</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Full shift list table */}
      <div className="rounded-xl border border-[#ddd3c3] bg-[#fcfaf7] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#e8dfd1] bg-[#f8f4ee] title-4 text-[#241b20]">
          All scheduled shifts
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e8dfd1] caption-4 text-[#6d5b65]">
                <th className="py-2.5 px-4 font-medium">Date</th>
                <th className="py-2.5 px-4 font-medium">Staff member</th>
                <th className="py-2.5 px-4 font-medium">Station</th>
                <th className="py-2.5 px-4 font-medium">Time</th>
                <th className="py-2.5 px-4 font-medium text-right">Hours</th>
                <th className="py-2.5 px-4 font-medium text-right">Est. cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e8dfd1] body-6">
              {[...data.shifts]
                .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
                .map((sh) => {
                  const m = staffById.get(sh.staffId);
                  const hrs = calcShiftHours(sh.startTime, sh.endTime);
                  return (
                    <tr key={sh.id} className="hover:bg-[#f8f4ee]">
                      <td className="py-2.5 px-4 tabular-nums text-[#53424c]">{sh.date}</td>
                      <td className="py-2.5 px-4 text-[#241b20]">{m?.name ?? 'Unknown'}</td>
                      <td className="py-2.5 px-4 text-[#53424c]">{sh.station}</td>
                      <td className="py-2.5 px-4 tabular-nums text-[#53424c]">{sh.startTime} – {sh.endTime}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#241b20]">{hrs.toFixed(1)}h</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#241b20]">{formatCurrency(hrs * (m?.hourlyRate ?? 0), sym)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modal} title="Assign staff shift" onClose={() => setModal(false)} maxWidth="max-w-md">
        <form onSubmit={saveShift} className="space-y-4">
          <div>
            <label className={labelClass}>Team member</label>
            <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className={inputClass}>
              {data.staff.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.jobTitle})</option>)}
            </select>
          </div>
          <div><label className={labelClass}>Date</label><input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputClass} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelClass}>Start</label><input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required className={inputClass} /></div>
            <div><label className={labelClass}>End</label><input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required className={inputClass} /></div>
          </div>
          <div><label className={labelClass}>Station / Section</label><input value={station} onChange={(e) => setStation(e.target.value)} className={inputClass} /></div>
          <div><label className={labelClass}>Notes</label><input value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} /></div>
          <div className="flex justify-end gap-2 pt-3 border-t border-[#e8dfd1]">
            <PrimaryButton type="button" variant="secondary" onClick={() => setModal(false)}>Cancel</PrimaryButton>
            <PrimaryButton type="submit" variant="primary">Save shift</PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
