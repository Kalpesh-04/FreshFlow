import React, { useEffect, useState, useCallback } from 'react';
import { UserPlus, ShieldCheck, Ban } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import Modal from '../components/Modal';
import { formatLabel } from '../components/StatusBadge';

const ROLES = ['admin', 'supplier', 'warehouse_manager', 'transporter', 'retailer', 'ngo'];

export default function AdminUsersPage() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role: 'supplier', phone: '', organization_name: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const url = roleFilter ? `/users?role=${roleFilter}` : '/users';
      const { data } = await api.get(url);
      setUsers(data.data || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/users', form);
      toast.success('User created successfully!');
      setCreateOpen(false);
      setForm({ full_name: '', email: '', password: '', role: 'supplier', phone: '', organization_name: '' });
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const toggleActive = async (u) => {
    try {
      await api.put(`/users/${u.id}`, { is_active: u.is_active ? 0 : 1 });
      toast.success(`${u.full_name} ${u.is_active ? 'deactivated' : 'activated'}`);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Admin User Management</h2>
          <p className="text-sm text-gray-500">Manage accounts across all 6 FreshFlow roles and control access status.</p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="btn-primary">
          <UserPlus className="h-4 w-4" /> Add User
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setRoleFilter('')} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${roleFilter === '' ? 'bg-forest-800 text-white' : 'bg-white border text-gray-700'}`}>All Roles</button>
        {ROLES.map((r) => (
          <button
            key={r}
            onClick={() => setRoleFilter(r)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${roleFilter === r ? 'bg-forest-800 text-white' : 'bg-white border text-gray-700'}`}
          >
            {formatLabel(r)}
          </button>
        ))}
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingSpinner />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="table-th">User</th>
                  <th className="table-th">Role</th>
                  <th className="table-th">Organization</th>
                  <th className="table-th">Phone</th>
                  <th className="table-th">Status</th>
                  <th className="table-th text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="table-td">
                      <div className="font-semibold text-gray-900">{u.full_name}</div>
                      <div className="text-xs text-gray-500">{u.email}</div>
                    </td>
                    <td className="table-td">
                      <span className="inline-flex rounded-full bg-forest-100 px-2.5 py-0.5 text-xs font-semibold text-forest-800">
                        {formatLabel(u.role)}
                      </span>
                    </td>
                    <td className="table-td">{u.organization_name || '—'}</td>
                    <td className="table-td text-xs">{u.phone || '—'}</td>
                    <td className="table-td">
                      {u.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          <ShieldCheck className="h-3 w-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                          <Ban className="h-3 w-3" /> Disabled
                        </span>
                      )}
                    </td>
                    <td className="table-td text-right">
                      <button
                        onClick={() => toggleActive(u)}
                        className={u.is_active ? 'btn-danger px-2.5 py-1 text-xs' : 'btn-accent px-2.5 py-1 text-xs'}
                      >
                        {u.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New User">
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Full Name *</label><input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="input-field" /></div>
          <div><label className="label">Email *</label><input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-field" /></div>
          <div><label className="label">Password *</label><input type="password" minLength={6} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="input-field" /></div>
          <div>
            <label className="label">Role *</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="input-field">
              {ROLES.map((r) => <option key={r} value={r}>{formatLabel(r)}</option>)}
            </select>
          </div>
          <div><label className="label">Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-field" /></div>
          <div className="sm:col-span-2"><label className="label">Organization</label><input value={form.organization_name} onChange={(e) => setForm({ ...form, organization_name: e.target.value })} className="input-field" /></div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create User</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
