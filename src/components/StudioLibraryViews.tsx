import React, { useState } from 'react';
import {
  Download,
  Trash2,
  Images,
  BookMarked,
  Settings as SettingsIcon,
  Upload,
  LogOut,
  LogIn,
  Play,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { AppLanguage, translations } from '../lib/i18n';

export const MyGalleryView: React.FC = () => {
  const { gallery, deleteGalleryItem } = useStudio();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
          <Images className="w-7 h-7 text-sky-400" />
          My Gallery
        </h2>
        <p className="text-sm text-slate-400 mt-1">Your saved AI-generated images and prompt archive.</p>
      </div>

      {gallery.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center text-sm text-slate-400">
          Your gallery is empty. Generate an image in Pic Maker and click Save to Gallery.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {gallery.map((item) => (
            <div key={item.id} className="glass-card rounded-2xl overflow-hidden flex flex-col justify-between">
              <img
                src={item.imageData}
                alt={item.prompt}
                referrerPolicy="no-referrer"
                className="w-full h-56 object-cover"
              />
              <div className="p-4 space-y-3">
                <p className="text-xs text-slate-200 line-clamp-3 leading-relaxed">{item.prompt}</p>
                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <span className="text-[11px] text-slate-400">
                    {item.style} · {item.aspectRatio}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={item.imageData}
                      download={`ali-studio-${item.id}.jpg`}
                      className="p-2 rounded-lg bg-white/10 hover:bg-white/15 text-sky-300"
                    >
                      <Download className="w-4 h-4" />
                    </a>
                    <button
                      onClick={() => deleteGalleryItem(item.id)}
                      className="p-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const MyStoriesView: React.FC = () => {
  const { stories, deleteStory } = useStudio();
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
          <BookMarked className="w-7 h-7 text-purple-400" />
          My Saved Stories
        </h2>
        <p className="text-sm text-slate-400 mt-1">All saved 3-scene Farman cartoon stories and character sheets.</p>
      </div>

      {stories.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center text-sm text-slate-400">
          No stories saved yet. Select a Farman and generate a 3-scene story in Farman Story Maker.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {stories.map((st) => (
            <div key={st.id} className="glass-card rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-lg font-bold text-white">{st.title}</h3>
                <button
                  onClick={() => deleteStory(st.id)}
                  className="p-2 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-400 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p dir="rtl" className="font-urdu text-sm text-amber-200">{st.farmanUrdu}</p>
              <p dir="rtl" className="font-urdu text-sm text-slate-300 line-clamp-4">{st.fullStoryUrdu}</p>
              <p className="text-xs text-slate-400 pt-2 border-t border-white/10">
                Characters: {st.charactersSummary}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const SettingsView: React.FC<{ onReplayIntro: () => void }> = ({ onReplayIntro }) => {
  const {
    user,
    profile,
    updateProfileSettings,
    exportBackupJson,
    restoreBackupJson,
    setAuthModalOpen,
    logout,
  } = useStudio();
  const t = translations[profile.language];
  const [nameInput, setNameInput] = useState(profile.displayName);
  const [msg, setMsg] = useState<string | null>(null);

  const handleDownloadBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ali-ai-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await restoreBackupJson(text);
      setMsg('Backup restored successfully to your cloud account.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to restore backup file.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
          <SettingsIcon className="w-7 h-7 text-amber-400" />
          {t.settings}
        </h2>
        <p className="text-sm text-slate-400 mt-1">{t.settingsDesc}</p>
      </div>

      {msg && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-3.5 text-sm text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          {msg}
        </div>
      )}

      {/* Account */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-white">User Account & Profile</h3>
        {user ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              {user.photoURL ? (
                <img src={user.photoURL} alt={profile.displayName} className="w-12 h-12 rounded-xl object-cover" />
              ) : (
                <div className="w-12 h-12 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center font-bold">
                  {profile.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-sm font-bold text-white">{profile.displayName}</p>
                <p className="text-xs text-slate-400">{user.email}</p>
              </div>
            </div>
            <button
              onClick={logout}
              className="px-4 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/35 text-xs font-semibold text-red-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              {t.signOut}
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-300">{t.cloudSyncRequired}</p>
            <button
              onClick={() => setAuthModalOpen(true)}
              className="glow-btn-gold px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {t.signIn}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Display Name</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="flex-1 rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-sm text-white"
              />
              <button
                onClick={() => updateProfileSettings({ displayName: nameInput })}
                className="px-4 py-2 rounded-xl bg-blue-600 text-xs font-semibold text-white cursor-pointer"
              >
                {t.save}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">{t.language}</label>
            <select
              value={profile.language}
              onChange={(e) => updateProfileSettings({ language: e.target.value as AppLanguage })}
              className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 text-sm text-white"
            >
              <option value="en" className="bg-slate-900">English</option>
              <option value="ur" className="bg-slate-900">اردو (Urdu)</option>
              <option value="roman" className="bg-slate-900">Roman Urdu</option>
            </select>
          </div>
        </div>
      </div>

      {/* Intro & Sound Controls */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-white">Intro & Audio Controls</h3>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={profile.introEnabled}
              onChange={(e) => updateProfileSettings({ introEnabled: e.target.checked })}
              className="accent-amber-400 w-4 h-4"
            />
            Play Cinematic Intro on Launch
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={profile.soundEnabled}
              onChange={(e) => updateProfileSettings({ soundEnabled: e.target.checked })}
              className="accent-amber-400 w-4 h-4"
            />
            Studio Sound Effects Enabled
          </label>
          <button
            onClick={onReplayIntro}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-amber-400" />
            Replay Intro Now
          </button>
        </div>
      </div>

      {/* Backup & Restore */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-white">Data Backup & Restore</h3>
        <p className="text-xs text-slate-400">
          Export your Hisab Kitab ledger, Khata customers, Used Farman history, and saved stories as JSON, or restore from a previous backup.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleDownloadBackup}
            className="glow-btn-blue px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Full JSON Backup
          </button>
          <label className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer">
            <Upload className="w-4 h-4 text-amber-400" />
            Restore from JSON Backup
            <input type="file" accept="application/json" onChange={handleRestoreFile} className="hidden" />
          </label>
        </div>
      </div>
    </div>
  );
};

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, loginWithGoogle, loginWithEmail, registerWithEmail } = useStudio();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!authModalOpen) return null;

  const handleGoogle = async () => {
    setErr(null);
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, pass);
      } else {
        const msg = await registerWithEmail(name || 'Creator', email, pass);
        setInfo(msg);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setErr(
          'Email/Password login is not enabled in Firebase Console yet. Use Instant Google Sign-In above, or enable Email/Password under Firebase Console > Authentication > Sign-in method.'
        );
      } else {
        setErr(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel max-w-md w-full rounded-2xl p-6 space-y-5 relative">
        <button
          onClick={() => setAuthModalOpen(false)}
          className="absolute right-4 top-4 p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <h3 className="text-xl font-bold font-display text-white">ALI AI STUDIO Account</h3>
          <p className="text-xs text-slate-400 mt-1">
            Private cloud sync for your Gallery, Farman Tracking, Stories & Hisab Kitab.
          </p>
        </div>

        <button
          onClick={handleGoogle}
          disabled={busy}
          className="w-full glow-btn-gold py-3 px-4 rounded-xl font-bold text-sm cursor-pointer disabled:opacity-60"
        >
          Continue with Google (Recommended)
        </button>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <div className="flex-1 h-px bg-white/10" />
          <span>or with Email & Password</span>
          <div className="flex-1 h-px bg-white/10" />
        </div>

        {err && (
          <div className="rounded-xl bg-red-500/15 border border-red-400/40 p-3 text-xs text-red-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{err}</span>
          </div>
        )}
        {info && (
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 p-3 text-xs text-emerald-200">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Full Name"
              required
              className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
            />
          )}
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email Address"
            required
            className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
          />
          <input
            type="password"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            placeholder="Password (min 6 chars)"
            required
            minLength={6}
            className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full glow-btn-blue py-2.5 px-4 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {mode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <button
          onClick={() => {
            setMode((m) => (m === 'login' ? 'register' : 'login'));
            setErr(null);
          }}
          className="w-full text-center text-xs text-slate-300 hover:text-amber-300 cursor-pointer"
        >
          {mode === 'login' ? 'Need an account? Register with Email' : 'Already have an account? Sign In'}
        </button>
      </div>
    </div>
  );
};
