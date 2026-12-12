import { useEffect, useState, useCallback } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { fetchAllProfiles, updateProfileById } from '../../services/api';
import { supabase } from '../../lib/supabaseClient';
import { formatDate } from '../../utils/validators';

export default function AdminSettingsPage() {
  const { profile, refreshProfile } = useAuth();
  const { addToast } = useToast();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);

  const loadAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const data = await fetchAllProfiles();
      setAccounts(data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoadingAccounts(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfileById(profile.id, {
        full_name: fullName.trim(),
        phone: phone.trim() || null
      });
      await refreshProfile();
      addToast('Administrator profile updated.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      addToast('Password must be at least 6 characters.', 'error');
      return;
    }
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);
      setNewPassword('');
      addToast('Password updated successfully.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleToggleAccountStatus = async (acc) => {
    if (acc.id === profile.id) {
      addToast('You cannot deactivate your own active administrator account.', 'error');
      return;
    }
    const nextStatus = acc.status === 'active' ? 'inactive' : 'active';
    try {
      await updateProfileById(acc.id, { status: nextStatus });
      addToast(`${acc.full_name} account marked ${nextStatus}.`, 'success');
      await loadAccounts();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleChangeRole = async (acc, nextRole) => {
    if (acc.role === nextRole) return;
    if (acc.id === profile.id) {
      addToast('You cannot change your own active administrator role here.', 'error');
      return;
    }
    if (!window.confirm(`Change ${acc.full_name}'s role to ${nextRole}?`)) return;
    try {
      await updateProfileById(acc.id, { role: nextRole });
      addToast(`${acc.full_name} is now ${nextRole}.`, 'success');
      await loadAccounts();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout
      title="Profile & User Account Settings"
      subtitle="Manage your administrator profile, security password, and registered user accounts"
    >
      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <div className="card p-6">
          <h2 className="font-bold text-slate-900 mb-4">My Administrator Profile</h2>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                className="input-field"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input type="email" disabled className="input-field bg-slate-100" value={profile?.email || ''} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                type="tel"
                className="input-field"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <button type="submit" disabled={savingProfile} className="btn-primary">
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>

        <div className="card p-6">
          <h2 className="font-bold text-slate-900 mb-4">Update Password</h2>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                New Password (min 6 characters)
              </label>
              <input
                type="password"
                minLength={6}
                required
                className="input-field"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
              />
            </div>
            <button type="submit" className="btn-teal">
              Update Password
            </button>
          </form>
        </div>
      </div>

      {/* User Accounts Table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-bold text-slate-900">Registered User Accounts ({accounts.length})</h2>
        </div>
        {loadingAccounts ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading accounts...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">{acc.full_name}</td>
                    <td className="px-4 py-3 text-slate-600">{acc.email}</td>
                    <td className="px-4 py-3 capitalize font-medium text-slate-700">{acc.role}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={acc.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(acc.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <select
                          aria-label={`Role for ${acc.full_name}`}
                          value={acc.role}
                          disabled={acc.id === profile.id}
                          onChange={(e) => handleChangeRole(acc, e.target.value)}
                          className="input-field py-1 px-2 text-xs w-auto disabled:bg-slate-100"
                        >
                          <option value="resident">Resident</option>
                          <option value="staff">Staff</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleToggleAccountStatus(acc)}
                          className="btn-secondary py-1 px-2.5 text-xs"
                        >
                          {acc.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
