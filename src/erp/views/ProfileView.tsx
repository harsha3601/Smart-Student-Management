import { useState } from 'react';
import { Camera, CheckCircle2, LogOut, Moon, Sun } from 'lucide-react';
import type { PublicUser, UniversityConfig } from '../../../server/erpTypes';
import { erpFetch } from '../api';

interface ProfileViewProps {
  user: PublicUser;
  config: UniversityConfig;
  darkMode: boolean;
  onToggleDark: () => void;
  onUserUpdated: (user: PublicUser) => void;
  onLogout: () => void;
}

export function ProfileView({
  user,
  config,
  darkMode,
  onToggleDark,
  onUserUpdated,
  onLogout,
}: ProfileViewProps) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [address, setAddress] = useState(user.address || '');
  const [bloodGroup, setBloodGroup] = useState(user.bloodGroup || '');
  const [biometricEnabled, setBiometricEnabled] = useState(user.biometricEnabled);
  const [notificationsEnabled, setNotificationsEnabled] = useState(user.notificationsEnabled);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const size = 240;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        try {
          const res = await erpFetch<{ user: PublicUser }>('/auth/profile', {
            method: 'PATCH',
            body: JSON.stringify({ avatarUrl: dataUrl }),
          });
          onUserUpdated(res.user);
          setNotice('Profile photo updated.');
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Unable to upload photo.');
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await erpFetch<{ user: PublicUser }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name, phone, address, bloodGroup, biometricEnabled, notificationsEnabled }),
      });
      onUserUpdated(res.user);
      setNotice('Profile and preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      const res = await erpFetch<{ message: string }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password change failed.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Profile & Settings</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage account details, profile photo, security preferences, and theme.
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 min-h-[42px] px-4 text-xs font-semibold text-red-700 dark:text-red-400 bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>

      {error && (
        <div className="p-3.5 text-sm rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="flex items-center gap-2 p-3.5 text-sm rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* Photo & Summary */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="relative w-20 h-20 shrink-0">
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.name} className="w-20 h-20 rounded-2xl object-cover border border-slate-200 dark:border-slate-700" />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-brand-700 text-white flex items-center justify-center font-display font-bold text-2xl">
              {user.name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
            </div>
          )}
          <label
            title="Upload profile photo"
            className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 flex items-center justify-center cursor-pointer shadow-xs"
          >
            <Camera className="w-4 h-4 text-slate-700 dark:text-slate-200" />
            <input type="file" accept="image/*" onChange={handlePhotoUpload} className="sr-only" />
          </label>
        </div>
        <div>
          <h2 className="text-lg font-bold">{user.name}</h2>
          <p className="text-xs font-mono text-brand-700 dark:text-blue-400">
            {user.universityId} · {user.role.toUpperCase()}
          </p>
          <p className="text-xs text-slate-500 mt-1">{user.email}</p>
          <p className="text-xs text-slate-500">{user.program || user.designation}</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Account Details */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
        >
          <h3 className="text-base font-semibold">Personal Information & Preferences</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="block mb-1">Full Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="block mb-1">Mobile Number</span>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full min-h-[42px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="sm:col-span-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="block mb-1">Address</span>
              <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="block mb-1">Blood Group</span>
              <input value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} className="w-full min-h-[42px] px-3 text-sm font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950" />
            </label>
          </div>

          <div className="pt-2 space-y-2.5 text-sm">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span>Enable biometric login (Face ID / Fingerprint)</span>
              <input type="checkbox" checked={biometricEnabled} onChange={(e) => setBiometricEnabled(e.target.checked)} className="w-4 h-4 accent-brand-700" />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span>Enable academic & fee notifications</span>
              <input type="checkbox" checked={notificationsEnabled} onChange={(e) => setNotificationsEnabled(e.target.checked)} className="w-4 h-4 accent-brand-700" />
            </label>
            <div className="flex items-center justify-between gap-3">
              <span>Appearance Theme</span>
              <button
                type="button"
                onClick={onToggleDark}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {darkMode ? 'Light Mode' : 'Dark Mode'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-6 text-sm font-semibold text-white bg-brand-700 hover:bg-brand-800 disabled:opacity-60 rounded-xl cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        {/* Security & Password */}
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleChangePassword}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3.5"
          >
            <h3 className="text-base font-semibold">Change Password</h3>
            <input
              type="password"
              placeholder="Current password (blank if demo account)"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <input
              required
              minLength={6}
              type="password"
              placeholder="New password (min 6 characters)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full min-h-[42px] px-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] text-sm font-semibold text-white bg-slate-900 dark:bg-brand-700 hover:opacity-90 rounded-xl cursor-pointer"
            >
              Update Password
            </button>
          </form>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1">{config.name}</h3>
            <p>{config.campusAddress}</p>
            <p className="font-mono pt-1">{config.helplinePhone} · {config.helplineEmail}</p>
          </section>
        </div>
      </div>
    </div>
  );
}
