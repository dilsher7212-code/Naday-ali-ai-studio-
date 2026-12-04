import React, { useState } from 'react';
import {
  Clapperboard,
  Sparkles,
  Image as ImageIcon,
  Save,
  Download,
  Share2,
  Mic,
  AlertCircle,
  Copy,
  Check,
  Plus,
  Film,
  X,
} from 'lucide-react';
import { FARMAN_CATEGORIES, FARMAN_DATABASE, FarmanEntry } from '../data/farmanDatabase';
import { StoryScene, useStudio } from '../context/StudioContext';
import { translations } from '../lib/i18n';

interface FarmanStoryMakerProps {
  selectedFarman: FarmanEntry | null;
  onSelectFarman: (f: FarmanEntry) => void;
  onSendToRecording: (storyTitle: string, combinedUrduScript: string) => void;
  onSendToPrompts: (topic: string, whatHappened: string) => void;
}

interface GeneratedStory {
  farmanId: string;
  title: string;
  farmanUrdu: string;
  farmanArabic?: string;
  fullStoryUrdu: string;
  charactersSummary: string;
  bgmSuggestion: string;
  transitions: string;
  scenes: StoryScene[];
}

export const FarmanStoryMaker: React.FC<FarmanStoryMakerProps> = ({
  selectedFarman,
  onSelectFarman,
  onSendToRecording,
  onSendToPrompts,
}) => {
  const { profile, customFarmans, addCustomFarman, saveStory } = useStudio();
  const t = translations[profile.language];

  const [style, setStyle] = useState('3D Pixar Style');
  const [loadingStory, setLoadingStory] = useState(false);
  const [story, setStory] = useState<GeneratedStory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [generatingSceneImages, setGeneratingSceneImages] = useState(false);
  const [sceneImageError, setSceneImageError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedVideoIdx, setCopiedVideoIdx] = useState<number | null>(null);

  // Inline custom Farman composer
  const [customOpen, setCustomOpen] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customCategory, setCustomCategory] = useState('Custom');
  const [customUrdu, setCustomUrdu] = useState('');
  const [customArabic, setCustomArabic] = useState('');
  const [customSource, setCustomSource] = useState('');

  const allFarmans = [...customFarmans, ...FARMAN_DATABASE];
  const activeFarman = selectedFarman || allFarmans[0];

  const runGenerateStory = async (target: FarmanEntry) => {
    setLoadingStory(true);
    setError(null);
    setSceneImageError(null);
    setSavedOk(false);
    try {
      const res = await fetch('/api/ai/farman-story', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          farmanId: target.id,
          topic: target.category,
          urdu: target.urdu,
          arabic: target.arabic || '',
          english: target.english,
          source: target.source,
          style,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Story generation failed');
      setStory(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate story.');
    } finally {
      setLoadingStory(false);
    }
  };

  const handleGenerateStory = async () => {
    await runGenerateStory(activeFarman);
  };

  const handleCreateCustomAndGenerate = async (targetAction: 'story' | 'prompts') => {
    if (!customTitle.trim() || !customUrdu.trim()) {
      setError('Please enter both a Title and the Farman text to generate.');
      return;
    }
    setError(null);
    try {
      const created = await addCustomFarman({
        title: customTitle,
        category: customCategory,
        urdu: customUrdu,
        arabic: customArabic,
        source: customSource || 'User Added (Custom Farman)',
      });
      onSelectFarman(created);
      setCustomTitle('');
      setCustomUrdu('');
      setCustomArabic('');
      setCustomSource('');
      setCustomOpen(false);
      if (targetAction === 'prompts') {
        onSendToPrompts(
          created.title,
          `Farman (${created.category}): ${created.urdu}${created.arabic ? `\nArabic: ${created.arabic}` : ''}`
        );
      } else {
        await runGenerateStory(created);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save custom Farman.');
    }
  };

  const handleGenerateAllImages = async () => {
    if (!story) return;
    setGeneratingSceneImages(true);
    setSceneImageError(null);
    try {
      const updatedScenes = [...story.scenes];
      for (let i = 0; i < updatedScenes.length; i++) {
        const sc = updatedScenes[i];
        const res = await fetch('/api/ai/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: `${sc.imagePrompt}. Maintain exact character consistency: ${story.charactersSummary}`,
            style,
            aspectRatio: '16:9',
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `Scene ${i + 1} image failed`);
        }
        updatedScenes[i] = { ...sc, imageUrl: data.imageUrl };
        setStory({ ...story, scenes: [...updatedScenes] });
      }
    } catch (e) {
      setSceneImageError(e instanceof Error ? e.message : 'Could not generate scene images.');
    } finally {
      setGeneratingSceneImages(false);
    }
  };

  const handleSaveStory = async () => {
    if (!story) return;
    setSaving(true);
    setError(null);
    try {
      await saveStory({
        farmanId: story.farmanId,
        title: story.title,
        farmanUrdu: story.farmanUrdu,
        farmanArabic: story.farmanArabic,
        fullStoryUrdu: story.fullStoryUrdu,
        charactersSummary: story.charactersSummary,
        bgmSuggestion: story.bgmSuggestion,
        transitions: story.transitions,
        scenes: story.scenes,
      });
      setSavedOk(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save story.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadStory = () => {
    if (!story) return;
    const text = [
      `TITLE: ${story.title}`,
      `FARMAN (URDU): ${story.farmanUrdu}`,
      story.farmanArabic ? `FARMAN (ARABIC): ${story.farmanArabic}` : '',
      `\nCHARACTER CONSISTENCY:\n${story.charactersSummary}`,
      `\nFULL URDU STORY:\n${story.fullStoryUrdu}`,
      `\nBGM: ${story.bgmSuggestion}`,
      `TRANSITIONS: ${story.transitions}`,
      ...story.scenes.map(
        (s) =>
          `\n--- SCENE ${s.sceneNumber}: ${s.sceneTitle} (${s.sceneRole}) ---\n` +
          `Description (Urdu): ${s.descriptionUrdu}\n` +
          `Voice-Over (Urdu): ${s.voiceOverUrdu}\n` +
          `Camera Angle: ${s.cameraAngle}\n` +
          `Background & Lighting: ${s.backgroundAndLighting}\n` +
          `Expressions: ${s.expressions}\n` +
          `AI Image Prompt: ${s.imagePrompt}` +
          (s.videoPrompt10s ? `\nSeparate 10s Video Prompt (Sec 1-10):\n${s.videoPrompt10s}` : '')
      ),
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${story.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareStory = async () => {
    if (!story) return;
    const shareText = `${story.title}\n\n${story.farmanUrdu}\n\n${story.fullStoryUrdu}`;
    if (navigator.share) {
      await navigator.share({ title: story.title, text: shareText }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(shareText);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
            <Clapperboard className="w-7 h-7 text-purple-400" />
            Three-Scene Farman Story Generator
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Automatically craft Scene 1 (Problem), Scene 2 (Advice), and Scene 3 (Farman & Solution) with locked character consistency.
          </p>
        </div>
        <button
          onClick={() => setCustomOpen((v) => !v)}
          className="glow-btn-gold px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {customOpen ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {customOpen ? t.cancel : t.addCustomFarman}
        </button>
      </div>

      {/* Inline Custom Farman Creator */}
      {customOpen && (
        <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4 border border-amber-400/35">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-amber-300">{t.addCustomFarman}</h3>
            <span className="text-[11px] text-slate-400">Custom Farman saves to your list</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Title / Unwan (e.g., Waqt ki Qadar)"
              className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
            />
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
          <textarea
            rows={3}
            value={customUrdu}
            onChange={(e) => setCustomUrdu(e.target.value)}
            placeholder="Apni marzi ka Farman (Urdu ya Roman Urdu mein) yahan likhein..."
            className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              dir="rtl"
              value={customArabic}
              onChange={(e) => setCustomArabic(e.target.value)}
              placeholder="عربی متن (اختیاری)"
              className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
            />
            <input
              type="text"
              value={customSource}
              onChange={(e) => setCustomSource(e.target.value)}
              placeholder="Source / Reference (Optional)"
              className="w-full rounded-xl bg-black/60 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2.5">
            <button
              onClick={() => handleCreateCustomAndGenerate('prompts')}
              className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Film className="w-4 h-4" />
              Save &amp; {t.generatePrompts}
            </button>
            <button
              onClick={() => handleCreateCustomAndGenerate('story')}
              disabled={loadingStory}
              className="glow-btn-gold px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              Save &amp; Generate 3-Scene Story
            </button>
          </div>
        </div>
      )}

      {/* Selected Farman & Controls */}
      <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-6">
            <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1.5">
              Selected Farman
            </label>
            <select
              value={activeFarman.id}
              onChange={(e) => {
                const found = allFarmans.find((f) => f.id === e.target.value);
                if (found) onSelectFarman(found);
              }}
              className="w-full rounded-xl bg-black/60 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
            >
              {customFarmans.length > 0 && (
                <optgroup label="My Custom Farmans" className="bg-slate-900">
                  {customFarmans.map((f) => (
                    <option key={f.id} value={f.id} className="bg-slate-900">
                      [Custom · {f.category}] {f.title}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Verified Farman Archive" className="bg-slate-900">
                {FARMAN_DATABASE.map((f) => (
                  <option key={f.id} value={f.id} className="bg-slate-900">
                    [{f.category}] {f.title}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>
          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold uppercase tracking-wider text-sky-300 mb-1.5">
              Animation Style
            </label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
            >
              <option value="3D Pixar Style" className="bg-slate-900">3D Pixar Style</option>
              <option value="2D Cartoon" className="bg-slate-900">2D Cartoon</option>
              <option value="Islamic Illustration" className="bg-slate-900">Islamic Illustration</option>
              <option value="Cinematic" className="bg-slate-900">Cinematic</option>
            </select>
          </div>
          <div className="lg:col-span-3">
            <button
              onClick={handleGenerateStory}
              disabled={loadingStory}
              className="w-full glow-btn-gold py-2.5 px-5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className={`w-4 h-4 ${loadingStory ? 'animate-spin' : ''}`} />
              {loadingStory ? 'Writing 3-Scene Story...' : 'Generate 3-Scene Story'}
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-black/45 border border-amber-400/20 p-4 space-y-2">
          {activeFarman.arabic && (
            <p dir="rtl" className="font-urdu text-base text-amber-200">
              {activeFarman.arabic}
            </p>
          )}
          <p dir="rtl" className="font-urdu text-base text-white">
            {activeFarman.urdu}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-slate-400">Source: {activeFarman.source}</p>
            <button
              onClick={() =>
                onSendToPrompts(
                  activeFarman.title,
                  `Farman (${activeFarman.category}): ${activeFarman.urdu}`
                )
              }
              className="px-3 py-1.5 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/35 text-xs font-semibold text-purple-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              {t.generatePrompts} from this Farman
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/15 border border-red-400/40 p-4 text-sm text-red-200 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {sceneImageError && (
        <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 p-4 text-sm text-amber-200 flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
          <span>{sceneImageError}</span>
        </div>
      )}

      {story && (
        <div className="space-y-6">
          {/* Action Bar */}
          <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold font-display text-white">{story.title}</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                BGM: {story.bgmSuggestion} · Transitions: {story.transitions}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleGenerateAllImages}
                disabled={generatingSceneImages}
                className="glow-btn-blue px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <ImageIcon className="w-4 h-4" />
                {generatingSceneImages ? 'Generating 3 Images...' : 'Generate All 3 Scene Images'}
              </button>
              <button
                onClick={() => {
                  const combined = story.scenes
                    .map((s) => `سین ${s.sceneNumber}: ${s.voiceOverUrdu}`)
                    .join('\n\n');
                  onSendToRecording(story.title, combined);
                }}
                className="px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                Send to Voice-Over Studio
              </button>
              <button
                onClick={() => onSendToPrompts(story.title, `${story.farmanUrdu}\n\n${story.fullStoryUrdu}`)}
                className="px-4 py-2 rounded-xl bg-purple-600/25 hover:bg-purple-600/40 border border-purple-400/35 text-purple-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Film className="w-4 h-4" />
                Send to Video Prompts
              </button>
              <button
                onClick={handleSaveStory}
                disabled={saving || savedOk}
                className="px-4 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {savedOk ? 'Saved' : saving ? 'Saving...' : 'Save Story'}
              </button>
              <button
                onClick={handleDownloadStory}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download
              </button>
              <button
                onClick={handleShareStory}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
            </div>
          </div>

          {/* Full Urdu Story + Character Consistency Sheet */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-panel rounded-2xl p-5 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Full Story in Urdu
              </h4>
              <p dir="rtl" className="font-urdu text-base text-slate-100 leading-loose">
                {story.fullStoryUrdu}
              </p>
            </div>
            <div className="glass-panel rounded-2xl p-5 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                Character Consistency Sheet (All 3 Scenes)
              </h4>
              <p className="text-sm text-slate-200 leading-relaxed">{story.charactersSummary}</p>
            </div>
          </div>

          {/* 3 Scenes Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {story.scenes.map((sc, idx) => (
              <div key={sc.sceneNumber || idx} className="glass-card rounded-2xl p-5 space-y-3.5 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-300">
                      Scene {sc.sceneNumber} · {sc.sceneRole}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-white">{sc.sceneTitle}</h4>

                  {sc.imageUrl && (
                    <img
                      src={sc.imageUrl}
                      alt={sc.sceneTitle}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover rounded-xl border border-white/10"
                    />
                  )}

                  <p dir="rtl" className="font-urdu text-sm text-slate-200">
                    {sc.descriptionUrdu}
                  </p>

                  <div className="rounded-xl bg-black/45 border border-white/10 p-3 space-y-1">
                    <span className="text-[11px] font-semibold text-cyan-300 block">
                      Urdu Voice-Over Narration
                    </span>
                    <p dir="rtl" className="font-urdu text-sm text-white">
                      {sc.voiceOverUrdu}
                    </p>
                  </div>

                  <div className="text-xs text-slate-300 space-y-1">
                    <p>
                      <span className="text-slate-400">Camera:</span> {sc.cameraAngle}
                    </p>
                    <p>
                      <span className="text-slate-400">Lighting & BG:</span> {sc.backgroundAndLighting}
                    </p>
                    <p>
                      <span className="text-slate-400">Expressions:</span> {sc.expressions}
                    </p>
                  </div>
                </div>

                <div className="pt-2 border-t border-white/10 space-y-3">
                  {sc.videoPrompt10s && (
                    <div className="space-y-1.5 rounded-xl bg-amber-400/10 border border-amber-400/30 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-amber-300">
                          Separate 10s Video Prompt — Prompt {idx + 1} (Sec 1–10)
                        </span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(sc.videoPrompt10s || '');
                            setCopiedVideoIdx(idx);
                            setTimeout(() => setCopiedVideoIdx(null), 1500);
                          }}
                          className="text-[11px] text-amber-200 hover:text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          {copiedVideoIdx === idx ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          Copy 10s Prompt
                        </button>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-line">
                        {sc.videoPrompt10s}
                      </p>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-purple-300">AI Image Prompt</span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(sc.imagePrompt);
                          setCopiedIdx(idx);
                          setTimeout(() => setCopiedIdx(null), 1500);
                        }}
                        className="text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        {copiedIdx === idx ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        Copy
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed bg-black/40 rounded-lg p-2.5">
                      {sc.imagePrompt}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
