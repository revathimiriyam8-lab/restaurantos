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
