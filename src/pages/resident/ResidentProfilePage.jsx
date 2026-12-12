import { useState } from 'react';
import DashboardLayout from '../../components/DashboardLayout';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { updateProfileById, updateResidentOwnContact } from '../../services/api';
import { supabase } from '../../lib/supabaseClient';
import { isValidPhone } from '../../utils/validators';

export default function ResidentProfilePage() {
  const { profile, residentRecord, refreshProfile } = useAuth();
  const { addToast } = useToast();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [phone, setPhone] = useState(residentRecord?.phone || profile?.phone || '');
  const [emergencyContact, setEmergencyContact] = useState(
    residentRecord?.emergency_contact || ''
  );
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState('');

  const handleSave = async (e) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      addToast('Full name must be at least 2 characters.', 'error');
      return;
    }
    if (!isValidPhone(phone)) {
      addToast('Please enter a valid phone number.', 'error');
      return;
    }

    setSaving(true);
    try {
      await updateProfileById(profile.id, {
        full_name: fullName.trim(),
        phone: phone.trim() || null
      });
      if (residentRecord?.id) {
        await updateResidentOwnContact(residentRecord.id, {
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          emergency_contact: emergencyContact.trim() || null
        });
      }
      await refreshProfile();
      addToast('Profile details updated.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      addToast('New password must be at least 6 characters.', 'error');
      return;
    }
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);
      setNewPassword('');
      addToast('Password changed successfully.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout
      title="My Profile"
      subtitle="Update permitted contact information and account password"
    >
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-slate-900">Personal &amp; Contact Information</h2>
            <StatusBadge status={profile?.status} />
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                className="input-field"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address (Read-only)
              </label>
              <input
                type="email"
                disabled
                className="input-field bg-slate-100"
                value={profile?.email || ''}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                type="tel"
                className="input-field"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91-9876543210"
              />
            </div>

            {residentRecord && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Emergency Contact
                </label>
                <input
                  type="text"
                  className="input-field"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Name &amp; phone number"
                />
              </div>
            )}

            <button type="submit" disabled={saving} className="btn-teal">
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>

        <div className="card p-6 h-fit">
          <h2 className="font-bold text-slate-900 mb-4">Security &amp; Password</h2>
          <form onSubmit={handlePasswordChange} className="space-y-4">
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
                placeholder="Enter a new password"
              />
            </div>
            <button type="submit" className="btn-primary">
              Update Password
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
