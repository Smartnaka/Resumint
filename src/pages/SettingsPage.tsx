import { useState, useEffect } from 'react';
import type { ExperienceLevel } from '../types/resume';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/ToastProvider';

export function SettingsPage() {
  const { user, profile, refreshProfile, signOut } = useAuth();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [targetRole, setTargetRole] = useState(profile?.targetRole || '');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile?.experienceLevel || 'mid'
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setTargetRole(profile.targetRole || '');
      setExperienceLevel(profile.experienceLevel || 'mid');
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await refreshProfile({
        displayName: displayName.trim() || 'User',
        targetRole: targetRole.trim(),
        experienceLevel,
      });
      showToast('Account settings saved.', 'success');
    } catch {
      showToast('Could not save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-5"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">Profile & career defaults</h2>
          <p className="text-xs text-slate-500 mt-1">
            Used to pre-fill new resumes and calibrate AI writing suggestions to your experience level.
          </p>
        </div>

        <label className="block text-xs font-medium text-slate-700">
          Email address (verified via Google)
          <input
            type="email"
            value={user?.email || ''}
            disabled
            className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-200 rounded-md bg-slate-50 text-slate-500"
          />
        </label>

        <label className="block text-xs font-medium text-slate-700">
          Display name
          <input
            type="text"
            value={displayName}
            maxLength={120}
            required
            onChange={(e) => setDisplayName(e.target.value)}
            className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block text-xs font-medium text-slate-700">
            Default target role
            <input
              type="text"
              value={targetRole}
              maxLength={120}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Product Designer"
              className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A8A]"
            />
          </label>
          <label className="block text-xs font-medium text-slate-700">
            Experience level
            <select
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
              className="mt-1.5 w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#1E3A8A]"
            >
              <option value="student">University student</option>
              <option value="graduate">Fresh graduate</option>
              <option value="entry">Entry-level</option>
              <option value="mid">Mid-level professional</option>
              <option value="senior">Senior / Staff</option>
              <option value="executive">Executive / VP</option>
              <option value="career_switch">Career transition</option>
            </select>
          </label>
        </div>

        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-[#0F172A] rounded-md hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-slate-200 rounded-lg p-6 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Session</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Sign out of your Resumint workspace on this browser.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signOut()}
          className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
