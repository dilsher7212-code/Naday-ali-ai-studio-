import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  Sparkles,
  History,
  ShieldAlert,
  Languages,
  CheckCircle2,
  Lock,
  Plus,
  Trash2,
  Film,
  X,
} from 'lucide-react';
import {
  FARMAN_CATEGORIES,
  FARMAN_DATABASE,
  FarmanEntry,
  TARGET_DATABASE_GOAL,
} from '../data/farmanDatabase';
import { useStudio } from '../context/StudioContext';
import { translations } from '../lib/i18n';

interface FarmanLibraryProps {
  onSelectForStory: (farman: FarmanEntry) => void;
  onSelectForPrompts: (farman: FarmanEntry) => void;
}

export const FarmanLibrary: React.FC<FarmanLibraryProps> = ({
  onSelectForStory,
  onSelectForPrompts,
}) => {
  const {
    profile,
    usedFarmans,
    customFarmans,
    markFarmanUsed,
    resetUsedFarmans,
    addCustomFarman,
    deleteCustomFarman,
  } = useStudio();
  const t = translations[profile.language];

  const [tab, setTab] = useState<'available' | 'used'>('available');
  const [category, setCategory] = useState<string>('All');
  const [searchText, setSearchText] = useState('');
  const [hindiMap, setHindiMap] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [selectingId, setSelectingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Admin Reset Modal state
  const [resetOpen, setResetOpen] = useState(false);
  const [resetStatus, setResetStatus] = useState<{ configured: boolean; source: string } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  // Custom Farman Modal state
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customCategory, setCustomCategory] = useState('Custom');
  const [customUrdu, setCustomUrdu] = useState('');
  const [customArabic, setCustomArabic] = useState('');
  const [customEnglish, setCustomEnglish] = useState('');
  const [customSource, setCustomSource] = useState('');
  const [customBusy, setCustomBusy] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);

  const usedIdSet = useMemo(() => new Set(usedFarmans.map((u) => u.farmanId)), [usedFarmans]);

  const combinedDatabase = useMemo(
    () => [...customFarmans, ...FARMAN_DATABASE],
    [customFarmans]
  );

  const availableFarmans = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return combinedDatabase.filter((item) => {
      if (usedIdSet.has(item.id)) return false;
      if (category === 'Custom') {
        if (!item.isCustom && item.category !== 'Custom') return false;
      } else if (category !== 'All' && item.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.urdu.toLowerCase().includes(q) ||
        item.english.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        (item.arabic || '').toLowerCase().includes(q)
      );
    });
  }, [combinedDatabase, usedIdSet, category, searchText]);

  const handleSelectFarman = async (item: FarmanEntry) => {
    setActionError(null);
    setSelectingId(item.id);
    try {
      if (item.isCustom) {
        onSelectForStory(item);
        return;
      }
      await markFarmanUsed(item.id, item.title, item.category);
      onSelectForStory(item);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Sign in required to track used Farman.');
    } finally {
      setSelectingId(null);
    }
  };

  const handleSaveCustomFarman = async (afterSave: 'stay' | 'story' | 'prompts') => {
    if (!customTitle.trim() || !customUrdu.trim()) {
      setCustomError('Please enter at least a Title and the Farman text.');
      return;
    }
    setCustomBusy(true);
    setCustomError(null);
    try {
      const created = await addCustomFarman({
        title: customTitle,
        category: customCategory,
        urdu: customUrdu,
        arabic: customArabic,
        english: customEnglish,
        source: customSource || 'User Added (Custom Farman)',
      });
      setCustomTitle('');
      setCustomUrdu('');
      setCustomArabic('');
      setCustomEnglish('');
      setCustomSource('');
      setCustomModalOpen(false);
      if (afterSave === 'story') {
        onSelectForStory(created);
      } else if (afterSave === 'prompts') {
        onSelectForPrompts(created);
      } else {
        setCategory('Custom');
        setTab('available');
      }
    } catch (e) {
      setCustomError(e instanceof Error ? e.message : 'Failed to save custom Farman.');
    } finally {
      setCustomBusy(false);
    }
  };

  const handleTranslateHindi = async (item: FarmanEntry) => {
    if (hindiMap[item.id]) return;
    setTranslatingId(item.id);
    setActionError(null);
    try {
      const res = await fetch('/api/ai/translate-hindi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `${item.urdu}\n(${item.english})` }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Translation failed');
      setHindiMap((prev) => ({ ...prev, [item.id]: data.hindi }));
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Hindi translation failed.');
    } finally {
      setTranslatingId(null);
    }
  };

  const openResetModal = async () => {
    setResetOpen(true);
    setResetError(null);
    setPasscode('');
    try {
      const res = await fetch('/api/admin/reset-status');
      const data = await res.json();
      setResetStatus(data);
    } catch {
      setResetStatus({ configured: false, source: 'unconfigured' });
    }
  };

  const handleConfirmReset = async () => {
    if (!passcode.trim()) {
      setResetError('Please enter the admin reset password.');
      return;
    }
    setResetBusy(true);
    setResetError(null);
    try {
      if (resetStatus && !resetStatus.configured) {
        const claimRes = await fetch('/api/admin/claim-reset-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode }),
        });
        const claimData = await claimRes.json();
        if (!claimRes.ok) throw new Error(claimData.error || 'Could not claim admin password.');
      } else {
        const verifyRes = await fetch('/api/admin/verify-reset-code', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode }),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok) throw new Error(verifyData.error || 'Invalid password.');
      }
      await resetUsedFarmans();
      setResetOpen(false);
    } catch (e) {
      setResetError(e instanceof Error ? e.message : 'Reset failed.');
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner with Verified Real Count */}
      <div className="relative rounded-2xl overflow-hidden border border-amber-400/20">
        <img
          src="/src/assets/images/farman_manuscript_bg_1796386803075.jpg"
          alt="Classical Farman Archive"
          referrerPolicy="no-referrer"
          className="w-full h-44 sm:h-52 object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/75 to-transparent p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
                <BookOpen className="w-7 h-7 text-amber-400" />
                {t.farmanLibrary}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
                Strictly verified classical sources with book & hadith citations. Selected Farmans are permanently marked USED so they never repeat.
              </p>
            </div>
            <div className="text-right bg-black/60 border border-amber-400/30 rounded-xl px-4 py-2.5">
              <p className="text-xs text-slate-400">Verified Entries / Archive Target</p>
              <p className="text-lg font-bold font-mono-nums text-amber-300">
                {FARMAN_DATABASE.length} / {TARGET_DATABASE_GOAL}
              </p>
              <p className="text-[11px] text-slate-400">
                {availableFarmans.length} available · {customFarmans.length} custom · {usedFarmans.length} used
              </p>
            </div>
          </div>
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 p-3.5 text-sm text-amber-200 flex items-center gap-2.5">
          <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Tabs + Search + Add Custom + Reset */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-black/50 p-1 rounded-xl border border-white/10">
              <button
                onClick={() => setTab('available')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  tab === 'available'
                    ? 'bg-amber-400 text-black'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Available ({combinedDatabase.length - usedIdSet.size})
              </button>
              <button
                onClick={() => setTab('used')}
                className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  tab === 'used'
                    ? 'bg-purple-500 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <History className="w-4 h-4" />
                Used Farman History ({usedFarmans.length})
              </button>
            </div>

            <button
              onClick={() => {
                setCustomError(null);
                setCustomModalOpen(true);
              }}
              className="glow-btn-gold px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t.addCustomFarman}
            </button>
          </div>

          <div className="flex items-center gap-2.5 flex-1 sm:flex-initial sm:min-w-[300px]">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search Urdu, English, Arabic or Book..."
                className="w-full rounded-xl bg-black/50 border border-white/10 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400/50 focus:outline-none"
              />
            </div>
            {usedFarmans.length > 0 && (
              <button
                onClick={openResetModal}
                className="px-3.5 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-400/30 text-red-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                Admin Reset
              </button>
            )}
          </div>
        </div>

        {tab === 'available' && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {FARMAN_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border ${
                  category === cat
                    ? 'bg-blue-600 text-white border-blue-400/60'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* List */}
      {tab === 'available' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {availableFarmans.map((item) => (
            <div
              key={item.id}
              className="glass-card rounded-2xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="flex items-center gap-2">
                    {item.isCustom && (
                      <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-400/30 font-semibold">
                        Custom
                      </span>
                    )}
                    <span>
                      {item.category} · {item.title}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className={
                        item.isCustom
                          ? 'text-sky-300 font-medium'
                          : item.attributionStatus === 'Verified'
                          ? 'text-emerald-400 font-medium'
                          : 'text-amber-300 font-medium'
                      }
                    >
                      {item.isCustom ? 'User Added' : item.attributionStatus}
                    </span>
                    {item.isCustom && (
                      <button
                        onClick={() => deleteCustomFarman(item.id)}
                        title="Delete custom Farman"
                        className="p-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {item.arabic && (
                  <p dir="rtl" className="font-urdu text-lg sm:text-xl text-amber-200/95 leading-loose">
                    {item.arabic}
                  </p>
                )}

                <p dir="rtl" className="font-urdu text-base sm:text-lg text-white leading-relaxed">
                  {item.urdu}
                </p>

                {item.english && (
                  <p className="text-sm text-slate-300 leading-relaxed">{item.english}</p>
                )}

                {hindiMap[item.id] && (
                  <div className="rounded-xl bg-blue-500/10 border border-blue-400/25 p-3 text-sm text-sky-100">
                    <span className="text-xs font-semibold text-sky-300 block mb-1">Hindi Translation</span>
                    {hindiMap[item.id]}
                  </div>
                )}

                <p className="text-xs text-slate-400 pt-1 border-t border-white/10">
                  Source: <span className="text-slate-300">{item.source}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  onClick={() => handleSelectFarman(item)}
                  disabled={selectingId === item.id}
                  className="flex-1 glow-btn-gold py-2.5 px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4" />
                  {selectingId === item.id
                    ? 'Opening...'
                    : item.isCustom
                    ? 'Make 3-Scene Story'
                    : 'Select & Make Story'}
                </button>
                <button
                  onClick={() => onSelectForPrompts(item)}
                  className="px-3 py-2.5 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/35 text-xs font-semibold text-purple-100 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Film className="w-4 h-4 text-purple-300" />
                  {t.generatePrompts}
                </button>
                <button
                  onClick={() => handleTranslateHindi(item)}
                  disabled={translatingId === item.id}
                  className="px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Languages className="w-4 h-4 text-sky-400" />
                  {translatingId === item.id ? 'Translating...' : hindiMap[item.id] ? 'Hindi Shown' : 'Hindi'}
                </button>
              </div>
            </div>
          ))}
          {availableFarmans.length === 0 && (
            <div className="col-span-full glass-panel rounded-2xl p-10 text-center space-y-2">
              <p className="text-base font-semibold text-white">No matching available Farmans</p>
              <p className="text-xs text-slate-400">
                Try another category, clear your search filter, or click &quot;{t.addCustomFarman}&quot;.
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {usedFarmans.length === 0 ? (
            <div className="glass-panel rounded-2xl p-10 text-center text-sm text-slate-400">
              No Farmans have been selected yet. Once you select a Farman, it permanently moves here with a USED tag so it never repeats.
            </div>
          ) : (
            usedFarmans.map((u) => {
              const full = combinedDatabase.find((f) => f.id === u.farmanId);
              return (
                <div
                  key={u.id}
                  className="glass-panel rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-emerald-400 font-bold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> USED
                      </span>
                      <span className="text-slate-400">· {u.category}</span>
                    </div>
                    <p className="text-sm font-semibold text-white">{u.title}</p>
                    {full && (
                      <p dir="rtl" className="font-urdu text-sm text-slate-300">
                        {full.urdu}
                      </p>
                    )}
                  </div>
                  {full && (
                    <button
                      onClick={() => onSelectForStory(full)}
                      className="px-3.5 py-2 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/30 text-xs font-semibold text-purple-200 cursor-pointer shrink-0"
                    >
                      Open in Story Maker
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Custom Farman Modal */}
      {customModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="glass-panel max-w-xl w-full rounded-2xl p-6 space-y-4 border border-amber-400/30 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold font-display text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-amber-400" />
                {t.addCustomFarman}
              </h3>
              <button
                onClick={() => setCustomModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Apni marzi ka Farman, Hikmat ya Nasihat likhein — aur usi se foran 3-Scene Story ya Cartoon &amp; Video Prompts generate karein.
            </p>

            {customError && (
              <p className="text-xs text-red-200 bg-red-500/15 border border-red-400/35 rounded-xl p-3">
                {customError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Title / Unwan *</label>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Waqt ki Qadar / Sabar"
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Category</label>
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
                >
                  {FARMAN_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                    <option key={cat} value={cat} className="bg-slate-900">
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">
                Farman Text (Urdu / Roman Urdu) *
              </label>
              <textarea
                rows={3}
                value={customUrdu}
                onChange={(e) => setCustomUrdu(e.target.value)}
                placeholder="Apni marzi ka Farman yahan likhein..."
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Arabic Text (Optional)</label>
                <input
                  type="text"
                  dir="rtl"
                  value={customArabic}
                  onChange={(e) => setCustomArabic(e.target.value)}
                  placeholder="عربی متن (اختیاری)"
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Source / Reference (Optional)</label>
                <input
                  type="text"
                  value={customSource}
                  onChange={(e) => setCustomSource(e.target.value)}
                  placeholder="Book / Reference or Leave Blank"
                  className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">English Meaning (Optional)</label>
              <input
                type="text"
                value={customEnglish}
                onChange={(e) => setCustomEnglish(e.target.value)}
                placeholder="English translation or moral summary"
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                onClick={() => handleSaveCustomFarman('stay')}
                disabled={customBusy}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {t.save}
              </button>
              <button
                onClick={() => handleSaveCustomFarman('prompts')}
                disabled={customBusy}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Film className="w-4 h-4" />
                Save &amp; {t.generatePrompts}
              </button>
              <button
                onClick={() => handleSaveCustomFarman('story')}
                disabled={customBusy}
                className="glow-btn-gold px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                Save &amp; Generate Story
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Reset Modal */}
      {resetOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel max-w-md w-full rounded-2xl p-6 space-y-4 border border-red-400/30">
            <h3 className="text-lg font-bold font-display text-white flex items-center gap-2">
              <Lock className="w-5 h-5 text-red-400" />
              Admin-Only Farman History Reset
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {resetStatus && !resetStatus.configured
                ? 'No server reset password has been claimed yet. Enter a new password (min 4 chars) to claim the admin reset key and clear Used Farman history.'
                : 'Enter the admin reset password to permanently clear all USED markers and restore Farmans to the available list.'}
            </p>
            {resetError && (
              <p className="text-xs text-red-300 bg-red-500/15 border border-red-400/30 rounded-lg p-2.5">
                {resetError}
              </p>
            )}
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Enter Admin Reset Password"
              className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-red-400/60 focus:outline-none"
            />
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                onClick={() => setResetOpen(false)}
                className="px-4 py-2 rounded-xl bg-white/10 text-xs font-medium text-slate-200 cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                onClick={handleConfirmReset}
                disabled={resetBusy}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {resetBusy ? 'Verifying...' : 'Confirm Reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
