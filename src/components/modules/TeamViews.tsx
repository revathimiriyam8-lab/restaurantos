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

