import React, { useState } from 'react';
import { Save, KeyRound, User } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatLabel } from '../components/StatusBadge';

export default function ProfileSettingsPage() {
  const { user, updateLocalUser } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
    organization_name: user?.organization_name || '',
    address: user?.address || '',
  });
  const [passwords, setPasswords] = useState({ current_password: '', new_password: '' });
  const [saving, setSaving] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/auth/profile', profile);
      updateLocalUser(data.data);
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const changePwd = async (e) => {
    e.preventDefault();
    try {
      await api.put('/auth/change-password', passwords);
      toast.success('Password updated successfully!');
      setPasswords({ current_password: '', new_password: '' });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Profile & Settings</h2>
        <p className="text-sm text-gray-500">Update your account details and manage security credentials.</p>
      </div>

      {/* Account Header */}
      <div className="card flex items-center gap-4 p-5">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-800 text-xl font-bold text-white">
          <User className="h-7 w-7" />
        </div>
        <div>
          <h3 className="text-lg font-bold text-gray-900">{user?.full_name}</h3>
          <p className="text-sm text-gray-500">{user?.email}</p>
          <span className="mt-1 inline-flex rounded-full bg-forest-100 px-2.5 py-0.5 text-xs font-semibold text-forest-800">
            Role: {formatLabel(user?.role)}
          </span>
        </div>
      </div>

      {/* Profile Form */}
      <form onSubmit={saveProfile} className="card space-y-4 p-6">
        <h4 className="text-sm font-bold text-gray-900">Personal & Organization Info</h4>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Full Name</label><input required value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} className="input-field" /></div>
          <div><label className="label">Phone</label><input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className="input-field" /></div>
          <div className="sm:col-span-2"><label className="label">Organization Name</label><input value={profile.organization_name} onChange={(e) => setProfile({ ...profile, organization_name: e.target.value })} className="input-field" /></div>
          <div className="sm:col-span-2"><label className="label">Address</label><input value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className="input-field" /></div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Password Form */}
      <form onSubmit={changePwd} className="card space-y-4 p-6">
        <h4 className="flex items-center gap-2 text-sm font-bold text-gray-900">
          <KeyRound className="h-4 w-4 text-forest-700" /> Change Password
        </h4>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Current Password</label><input type="password" required value={passwords.current_password} onChange={(e) => setPasswords({ ...passwords, current_password: e.target.value })} className="input-field" /></div>
          <div><label className="label">New Password (min 6 chars)</label><input type="password" required minLength={6} value={passwords.new_password} onChange={(e) => setPasswords({ ...passwords, new_password: e.target.value })} className="input-field" /></div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn-secondary">Update Password</button>
        </div>
      </form>
    </div>
  );
}
