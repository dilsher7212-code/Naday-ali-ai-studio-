import React, { useState } from 'react';
import {
  Sparkles,
  Wand2,
  Download,
  BookmarkCheck,
  Copy,
  RefreshCw,
  Edit3,
  AlertCircle,
  Image as ImageIcon,
  Check,
  Clock,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { translations } from '../lib/i18n';

const STYLES = [
  '3D Pixar Style',
  '2D Cartoon',
  'Realistic Photography',
  'Cinematic',
  'Islamic Illustration',
  'Digital Art',
  'Anime',
  'Custom Style',
];

const RATIOS = [
  { id: '9:16', label: '9:16 Vertical (Shorts / Reels)' },
  { id: '16:9', label: '16:9 Landscape (YouTube)' },
  { id: '1:1', label: '1:1 Square' },
  { id: '4:5', label: '4:5 Portrait' },
  { id: '3:4', label: '3:4 Poster' },
];

async function compressDataUrlForStorage(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export const PicMaker: React.FC = () => {
  const { profile, gallery, saveGalleryItem } = useStudio();
  const t = translations[profile.language];

  const [prompt, setPrompt] = useState(
    'A wise lantern-lit courtyard in classical Islamic architecture at twilight, warm golden glow, serene atmosphere'
  );
  const [style, setStyle] = useState('3D Pixar Style');
  const [customStyle, setCustomStyle] = useState('');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [enhancing, setEnhancing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [usedPrompt, setUsedPrompt] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sessionHistory, setSessionHistory] = useState<
    { url: string; prompt: string; style: string; ratio: string; date: string }[]
  >([]);

  const activeStyle = style === 'Custom Style' ? customStyle.trim() || 'Custom Artistic Style' : style;

  const handleEnhance = async () => {
    if (!prompt.trim()) return;
    setEnhancing(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, style: activeStyle, aspectRatio }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to enhance prompt');
      setPrompt(data.enhancedPrompt);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Prompt enhancement failed.');
    } finally {
      setEnhancing(false);
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      setError('Please enter a detailed prompt first.');
      return;
    }
    setGenerating(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await fetch('/api/ai/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, style: activeStyle, aspectRatio }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Image generation API returned an error.');
      }
      setGeneratedUrl(data.imageUrl);
      setUsedPrompt(data.usedPrompt || prompt);
      setSessionHistory((prev) => [
        {
          url: data.imageUrl,
          prompt,
          style: activeStyle,
          ratio: aspectRatio,
          date: new Date().toLocaleString(),
        },
        ...prev,
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate image.');
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!generatedUrl) return;
    const link = document.createElement('a');
    link.href = generatedUrl;
    link.download = `ali-ai-studio-${Date.now()}.png`;
    link.click();
  };

  const handleSaveGallery = async () => {
    if (!generatedUrl) return;
    setSaving(true);
    setError(null);
    try {
      const compressed = await compressDataUrlForStorage(generatedUrl);
      await saveGalleryItem({
        prompt,
        enhancedPrompt: usedPrompt,
        style: activeStyle,
        aspectRatio,
        imageData: compressed,
      });
      setSavedNotice(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save image to gallery.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold font-display text-white">{t.picMaker}</h2>
          <p className="text-sm text-slate-400 mt-1">{t.picMakerDesc}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Panel */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                Image Prompt
              </label>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyPrompt}
                  className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {t.copyPrompt}
                </button>
              </div>
            </div>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={4}
              placeholder="Describe your scene, lighting, characters, and mood..."
              className="w-full rounded-xl bg-black/50 border border-white/10 focus:border-amber-400/60 focus:outline-none p-3.5 text-sm text-slate-100 placeholder:text-slate-500 resize-y"
            />
            <button
              onClick={handleEnhance}
              disabled={enhancing || !prompt.trim()}
              className="mt-2.5 w-full py-2.5 px-4 rounded-xl bg-purple-600/25 hover:bg-purple-600/35 border border-purple-400/30 text-purple-200 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Wand2 className={`w-4 h-4 ${enhancing ? 'animate-spin' : ''}`} />
              {enhancing ? 'Enhancing Prompt...' : t.enhancePrompt}
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-sky-300 mb-2">
              Art Style
            </label>
            <div className="grid grid-cols-2 gap-2">
              {STYLES.map((s) => (
                <button
                  key={s}
                  onClick={() => setStyle(s)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium text-left transition-all cursor-pointer border ${
                    style === s
                      ? 'bg-amber-400/15 border-amber-400/60 text-amber-200'
                      : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            {style === 'Custom Style' && (
              <input
                type="text"
                value={customStyle}
                onChange={(e) => setCustomStyle(e.target.value)}
                placeholder="Enter custom art style (e.g. Watercolor Mughal Miniature)"
                className="mt-2.5 w-full rounded-xl bg-black/50 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-sky-300 mb-2">
              Image Size / Aspect Ratio
            </label>
            <select
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value)}
              className="w-full rounded-xl bg-black/60 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
            >
              {RATIOS.map((r) => (
                <option key={r.id} value={r.id} className="bg-slate-900">
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              onClick={handleGenerate}
              disabled={generating}
              className="flex-1 glow-btn-gold py-3 px-5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
              {generating ? 'Generating HD Image...' : t.generate}
            </button>
            {generatedUrl && (
              <button
                onClick={handleGenerate}
                disabled={generating}
                title={t.regenerate}
                className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-200 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </div>

        {/* Viewport / Result Panel */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          {error && (
            <div className="rounded-xl bg-red-500/15 border border-red-400/40 p-4 flex items-start gap-3 text-sm text-red-200">
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Image Generation Error</p>
                <p className="text-xs text-red-200/90 leading-relaxed">{error}</p>
              </div>
            </div>
          )}

          <div className="relative min-h-[340px] sm:min-h-[440px] rounded-2xl bg-black/60 border border-white/10 flex items-center justify-center overflow-hidden">
            {generating ? (
              <div className="w-full h-full min-h-[380px] animate-shimmer flex flex-col items-center justify-center p-8 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
                  <Sparkles className="w-8 h-8 animate-spin" />
                </div>
                <div>
                  <p className="text-base font-semibold text-white">Rendering with Gemini Image AI</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Style: {activeStyle} · Ratio: {aspectRatio}
                  </p>
                </div>
              </div>
            ) : generatedUrl ? (
              <img
                src={generatedUrl}
                alt={prompt}
                referrerPolicy="no-referrer"
                className="max-h-[540px] w-auto object-contain rounded-xl"
              />
            ) : (
              <div className="text-center p-8 space-y-3 max-w-sm">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-500/15 border border-blue-400/25 flex items-center justify-center text-blue-300">
                  <ImageIcon className="w-7 h-7" />
                </div>
                <p className="text-base font-semibold text-slate-200">Ready to Create</p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Write your prompt, choose a style and size, then click Generate to render real Gemini AI artwork.
                </p>
              </div>
            )}
          </div>

          {generatedUrl && !generating && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={handleDownload}
                className="glow-btn-blue px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download HD
              </button>
              <button
                onClick={handleSaveGallery}
                disabled={saving || savedNotice}
                className="px-4 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <BookmarkCheck className="w-4 h-4" />
                {savedNotice ? 'Saved to Gallery' : saving ? 'Saving...' : t.saveToGallery}
              </button>
              <button
                onClick={() => {
                  const el = document.querySelector('textarea');
                  el?.focus();
                }}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-slate-200 text-xs sm:text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
                Edit Prompt
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Generation History */}
      {(sessionHistory.length > 0 || gallery.length > 0) && (
        <div className="glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold font-display text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-400" />
              Image Generation History
            </h3>
            <span className="text-xs text-slate-400">
              {sessionHistory.length + gallery.length} items
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {sessionHistory.map((item, idx) => (
              <div
                key={`ses-${idx}`}
                className="rounded-xl bg-black/40 border border-white/10 overflow-hidden flex flex-col"
              >
                <img
                  src={item.url}
                  alt={item.prompt}
                  referrerPolicy="no-referrer"
                  className="w-full h-40 object-cover"
                />
                <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                  <p className="text-xs text-slate-200 line-clamp-2">{item.prompt}</p>
                  <p className="text-[11px] text-slate-400">
                    {item.style} · {item.date}
                  </p>
                </div>
              </div>
            ))}
            {gallery.slice(0, 8).map((item) => (
              <div
                key={item.id}
                className="rounded-xl bg-black/40 border border-white/10 overflow-hidden flex flex-col"
              >
                <img
                  src={item.imageData}
                  alt={item.prompt}
                  referrerPolicy="no-referrer"
                  className="w-full h-40 object-cover"
                />
                <div className="p-3 space-y-1.5">
                  <p className="text-xs text-slate-200 line-clamp-2">{item.prompt}</p>
                  <p className="text-[11px] text-slate-400">
                    {item.style} · {item.aspectRatio}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
