import React, { useEffect, useState } from 'react';
import {
  Film,
  Sparkles,
  Copy,
  Check,
  RefreshCw,
  Save,
  AlertCircle,
  ImagePlus,
  X,
  Clock,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';

type GeneratorMode = 'video' | 'short3d' | 'short2d' | 'image';

interface UploadedPhoto {
  id: string;
  name: string;
  dataUrl: string;
  mimeType: string;
}

interface SecondStep {
  second: number;
  timeRange: string;
  action: string;
  camera: string;
  audioOrDialogue: string;
}

interface TenSecondPromptItem {
  promptNumber: number;
  promptTitle: string;
  duration: string;
  photoBridgeSummary?: string;
  masterPrompt: string;
  seconds: SecondStep[];
}

interface ImageSceneResult {
  sceneNumber: number;
  sceneTitle: string;
  detailedPrompt: string;
  expressions: string;
  cameraAngle: string;
  background: string;
  lighting: string;
  dialogueUrdu: string;
  animationInstructions: string;
}

interface PromptOutput {
  style?: string;
  totalDuration?: string;
  prompts?: TenSecondPromptItem[];
  scenes?: ImageSceneResult[];
}

const TOPIC_PRESETS = [
  'Helmet Safety',
  'Save Water',
  'Respect Parents',
  'Patience (Sabar)',
  'Road Safety',
  'Friendship',
  'Honesty',
];

async function compressImageFile(file: File): Promise<UploadedPhoto> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image file'));
    image.src = dataUrl;
  });

  const maxEdge = 768;
  let { width, height } = img;
  if (width > maxEdge || height > maxEdge) {
    if (width >= height) {
      height = Math.round((height * maxEdge) / width);
      width = maxEdge;
    } else {
      width = Math.round((width * maxEdge) / height);
      height = maxEdge;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      dataUrl,
      mimeType: file.type || 'image/jpeg',
    };
  }
  ctx.drawImage(img, 0, 0, width, height);
  const compressed = canvas.toDataURL('image/jpeg', 0.82);

  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    dataUrl: compressed,
    mimeType: 'image/jpeg',
  };
}

interface CartoonPromptGeneratorProps {
  seedTopic?: string;
  seedStory?: string;
  seedKey?: number;
}

export const CartoonPromptGenerator: React.FC<CartoonPromptGeneratorProps> = ({
  seedTopic,
  seedStory,
  seedKey,
}) => {
  const { savePromptSet } = useStudio();
  const [mode, setMode] = useState<GeneratorMode>('video');
  const [topic, setTopic] = useState(seedTopic || 'Photo-to-Video Story');
  const [whatHappened, setWhatHappened] = useState(seedStory || '');
  const [countOption, setCountOption] = useState<string>('3');
  const [customCount, setCustomCount] = useState<number>(5);
  const [aspectRatio, setAspectRatio] = useState('9:16 YouTube Shorts');
  const [style, setStyle] = useState('3D Pixar Cartoon');
  const [customStyle, setCustomStyle] = useState('');

  // 3 Prompts × 2 Photos each (no manual character reference required)
  const [promptPhotos, setPromptPhotos] = useState<(UploadedPhoto | null)[][]>([
    [null, null],
    [null, null],
    [null, null],
  ]);

  const [generating, setGenerating] = useState(false);
  const [generatingIdx, setGeneratingIdx] = useState<1 | 2 | 3 | null>(null);
  const [activePromptTab, setActivePromptTab] = useState<'all' | 1 | 2 | 3>('all');
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<PromptOutput | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (seedKey && (seedTopic || seedStory)) {
      if (seedTopic) setTopic(seedTopic);
      if (seedStory) setWhatHappened(seedStory);
      setOutput(null);
      setError(null);
    }
  }, [seedKey, seedTopic, seedStory]);

  const resolvedStyle =
    style === 'Custom Style' ? customStyle.trim() || 'Custom Animation Style' : style;
  const resolvedCount = countOption === 'custom' ? customCount : Number(countOption);

  const handlePhotoUpload = async (
    promptIdx: number,
    slotIdx: number,
    fileList: FileList | null
  ) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    try {
      const files = Array.from(fileList).slice(0, 2);
      const uploaded = await Promise.all(files.map((f) => compressImageFile(f)));
      setPromptPhotos((prev) => {
        const copy = prev.map((row) => [...row]);
        if (uploaded.length === 2) {
          copy[promptIdx][0] = uploaded[0];
          copy[promptIdx][1] = uploaded[1];
        } else {
          copy[promptIdx][slotIdx] = uploaded[0];
        }
        return copy;
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load uploaded photo.');
    }
  };

  const removePhoto = (promptIdx: number, slotIdx: number) => {
    setPromptPhotos((prev) => {
      const copy = prev.map((row) => [...row]);
      copy[promptIdx][slotIdx] = null;
      return copy;
    });
  };

  const handleGenerate = async (singleIndex?: 1 | 2 | 3) => {
    const hasAnyPhotos = promptPhotos.some((pair) => pair.some((p) => p !== null));
    if (!topic.trim() && !whatHappened.trim() && !hasAnyPhotos) {
      setError('Please upload photos or enter a topic/story description.');
      return;
    }
    if (singleIndex) {
      setGeneratingIdx(singleIndex);
    } else {
      setGenerating(true);
    }
    setError(null);
    setSavedNotice(false);
    try {
      const payloadPhotos = promptPhotos.map((pair) =>
        pair
          .filter((p): p is UploadedPhoto => p !== null)
          .map((p) => ({ mimeType: p.mimeType, data: p.dataUrl }))
      );

      const res = await fetch('/api/ai/cartoon-prompts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          topic: topic.trim() || '10-Second Photo Video Story',
          whatHappened: whatHappened.trim(),
          count: resolvedCount,
          aspectRatio,
          style: resolvedStyle,
          promptPhotos: payloadPhotos,
          targetPromptIndex: singleIndex,
        }),
      });
      const data: PromptOutput & { error?: string } = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate prompts');

      if (singleIndex && data.prompts && data.prompts.length > 0) {
        const updatedOne = {
          ...data.prompts[0],
          promptNumber: singleIndex,
        };
        setOutput((prev) => {
          const existing = prev?.prompts ? [...prev.prompts] : [];
          const filtered = existing.filter((p) => p.promptNumber !== singleIndex);
          const merged = [...filtered, updatedOne].sort((a, b) => a.promptNumber - b.promptNumber);
          return {
            style: data.style || prev?.style || resolvedStyle,
            totalDuration: '3 Separate Prompts × 10 Seconds Each',
            prompts: merged,
          };
        });
        setActivePromptTab(singleIndex);
      } else {
        setOutput(data);
        setActivePromptTab('all');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Prompt generation failed.');
    } finally {
      setGenerating(false);
      setGeneratingIdx(null);
    }
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const formatPromptWithSeconds = (p: TenSecondPromptItem) => {
    const secLines = (p.seconds || [])
      .map(
        (s) =>
          `${s.timeRange || `${s.second - 1}s-${s.second}s`} (Sec ${s.second}): ${s.action}` +
          `${s.camera ? ` [Camera: ${s.camera}]` : ''}` +
          `${s.audioOrDialogue ? ` [Audio/Dialogue: ${s.audioOrDialogue}]` : ''}`
      )
      .join('\n');
    return (
      `PROMPT ${p.promptNumber}: ${p.promptTitle} (${p.duration || '10 Seconds'})\n` +
      `MASTER PROMPT:\n${p.masterPrompt}\n\n` +
      `SECOND-BY-SECOND BREAKDOWN (0s - 10s):\n${secLines}`
    );
  };

  const handleCopyAll = () => {
    if (!output) return;
    let bundle = `TOPIC: ${topic}\nSTYLE: ${output.style || resolvedStyle}\n\n`;
    if (output.prompts) {
      bundle += output.prompts.map((p) => formatPromptWithSeconds(p)).join('\n\n====================\n\n');
    }
    if (output.scenes) {
      bundle += output.scenes
        .map(
          (s) =>
            `Scene ${s.sceneNumber}: ${s.sceneTitle}\nPrompt: ${s.detailedPrompt}\nCamera: ${s.cameraAngle}\nLighting: ${s.lighting}\nDialogue (Urdu): ${s.dialogueUrdu}\nAnimation: ${s.animationInstructions}`
        )
        .join('\n\n');
    }
    copyText('ALL', bundle);
  };

  const handleSaveSet = async () => {
    if (!output) return;
    setSaving(true);
    try {
      await savePromptSet({
        mode,
        topic: topic.trim() || '10-Second Photo Prompts',
        summary: whatHappened.trim(),
        style: resolvedStyle,
        aspectRatio,
        promptCount: output.prompts?.length || output.scenes?.length || 3,
        resultJson: JSON.stringify(output),
      });
      setSavedNotice(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save prompt set.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
          <Film className="w-7 h-7 text-amber-400" />
          3 × 10-Second Photo-to-Video Prompt Generator
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Generates 3 prompts of 10 seconds each — divided second-by-second (1s to 10s). Upload 2 photos per prompt; no character reference needed.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2 bg-black/50 p-1.5 rounded-2xl border border-white/10 w-fit">
        {[
          { id: 'video', label: '3 Prompts × 10s (2 Photos Each · Sec 1–10)' },
          { id: 'short3d', label: '3D Pixar (3 × 10s)' },
          { id: 'short2d', label: '2D Cartoon (3 × 10s)' },
          { id: 'image', label: 'Image Prompt Mode' },
        ].map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id as GeneratorMode)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              mode === m.id
                ? 'bg-amber-400 text-black shadow-md'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Topic, Story, Ratio & Style */}
        <div className="lg:col-span-5 space-y-4">
          <div className="glass-panel rounded-2xl p-5 space-y-2.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-amber-300">
              1. Topic / Farman Title
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Sabar, Helmet Safety, Respect Parents..."
              className="w-full rounded-xl bg-black/55 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-amber-400/60 focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {TOPIC_PRESETS.map((p) => (
                <button
                  key={p}
                  onClick={() => setTopic(p)}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-slate-300 cursor-pointer"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-sky-300">
              2. Story / Farman Notes (Optional if Photos Uploaded)
            </label>
            <textarea
              rows={4}
              value={whatHappened}
              onChange={(e) => setWhatHappened(e.target.value)}
              placeholder="Apni kahani ya Farman likhein (optional — agar aapne har prompt ke liye 2 photos upload kar di hain to Gemini photos dekh kar khud 10-second prompt bana dega)..."
              className="w-full rounded-xl bg-black/55 border border-white/10 p-3.5 text-sm text-white focus:border-sky-400/60 focus:outline-none"
            />
          </div>

          <div className="glass-panel rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mode === 'image' && (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                  Image Prompts Count
                </label>
                <div className="flex gap-2">
                  <select
                    value={countOption}
                    onChange={(e) => setCountOption(e.target.value)}
                    className="flex-1 rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white"
                  >
                    {['3', '4', '5', '6', '8', '10', 'custom'].map((opt) => (
                      <option key={opt} value={opt} className="bg-slate-900">
                        {opt === 'custom' ? 'Custom Number' : `${opt} Prompts`}
                      </option>
                    ))}
                  </select>
                  {countOption === 'custom' && (
                    <input
                      type="number"
                      min={1}
                      max={15}
                      value={customCount}
                      onChange={(e) => setCustomCount(Number(e.target.value))}
                      className="w-24 rounded-xl bg-black/60 border border-white/10 px-3 py-1.5 text-xs text-white"
                    />
                  )}
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Size / Ratio
              </label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="9:16 YouTube Shorts" className="bg-slate-900">9:16 YouTube Shorts</option>
                <option value="16:9 YouTube Video" className="bg-slate-900">16:9 YouTube Video</option>
                <option value="1:1 Square" className="bg-slate-900">1:1 Square</option>
                <option value="4:5 Portrait" className="bg-slate-900">4:5 Portrait</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300 mb-1.5">
                Visual Style
              </label>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                disabled={mode === 'short3d' || mode === 'short2d'}
                className="w-full rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white disabled:opacity-50"
              >
                {[
                  '3D Pixar Cartoon',
                  '2D Cartoon',
                  'Realistic Cinematic',
                  'Kids Animation',
                  'Custom Style',
                ].map((s) => (
                  <option key={s} value={s} className="bg-slate-900">
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {style === 'Custom Style' && (
              <input
                type="text"
                value={customStyle}
                onChange={(e) => setCustomStyle(e.target.value)}
                placeholder="Enter custom animation style..."
                className="sm:col-span-2 rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white"
              />
            )}
          </div>
        </div>

        {/* Right: 2 Photos Per Prompt (No Character Reference Needed) */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-purple-300">
                  3. Upload 2 Photos Per Prompt (No Character Reference Needed)
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Har prompt (10 sec) ke liye 2 photos upload karein (Photo 1 aur Photo 2). Aap 2 photos ek sath bhi select kar sakte hain.
                </p>
              </div>
              <span className="text-[11px] text-emerald-300 font-semibold">
                {promptPhotos.flat().filter(Boolean).length} / 6 Photos
              </span>
            </div>

            <div className="space-y-3">
              {[0, 1, 2].map((pIdx) => {
                const promptNum = (pIdx + 1) as 1 | 2 | 3;
                const isBusy = generatingIdx === promptNum;
                return (
                <div
                  key={pIdx}
                  className="rounded-xl bg-black/45 border border-white/10 p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Separate Prompt {promptNum} (10 Seconds · Sec 1 to Sec 10)
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400">
                        {promptPhotos[pIdx].filter(Boolean).length} / 2 Photos
                      </span>
                      {mode !== 'image' && (
                        <button
                          type="button"
                          onClick={() => void handleGenerate(promptNum)}
                          disabled={generating || generatingIdx !== null}
                          className="px-2.5 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 border border-purple-400/40 text-[11px] font-semibold text-purple-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className={`w-3 h-3 ${isBusy ? 'animate-spin' : ''}`} />
                          {isBusy ? 'Generating...' : `Generate Prompt ${promptNum} Only`}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {[0, 1].map((sIdx) => {
                      const photo = promptPhotos[pIdx][sIdx];
                      return (
                        <div key={sIdx} className="relative">
                          {photo ? (
                            <div className="relative rounded-xl overflow-hidden border border-amber-400/40 bg-black h-28 group">
                              <img
                                src={photo.dataUrl}
                                alt={`Prompt ${pIdx + 1} Photo ${sIdx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-black/75 text-[10px] font-semibold text-white">
                                Photo {sIdx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => removePhoto(pIdx, sIdx)}
                                className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-black/80 hover:bg-red-600 text-white cursor-pointer"
                                title="Remove photo"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <label className="flex flex-col items-center justify-center h-28 rounded-xl border border-dashed border-white/20 hover:border-amber-400/60 bg-white/[0.03] hover:bg-white/[0.06] cursor-pointer transition-colors p-2 text-center">
                              <ImagePlus className="w-5 h-5 text-sky-400 mb-1" />
                              <span className="text-xs font-semibold text-slate-200">
                                Upload Photo {sIdx + 1}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                Prompt {pIdx + 1}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                  void handlePhotoUpload(pIdx, sIdx, e.target.files);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
                );
              })}
            </div>
          </div>

          <button
            onClick={() => void handleGenerate()}
            disabled={generating || generatingIdx !== null}
            className="w-full glow-btn-gold py-3.5 px-6 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Sparkles className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            {generating
              ? 'Generating 3 Separate × 10s Prompts...'
              : mode === 'image'
              ? 'Generate Image Prompts'
              : 'Generate All 3 Separate Prompts (10 Sec Each)'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/15 border border-red-400/40 p-4 text-sm text-red-200 flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Results */}
      {output && (
        <div className="space-y-5">
          <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-white">
                {topic || '10s Photo-to-Video Prompts'} · {output.style || resolvedStyle}
              </h3>
              <p className="text-xs text-amber-300 mt-0.5">
                {output.totalDuration || '3 Separate Standalone Prompts (10 Seconds Each)'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleCopyAll}
                className="glow-btn-blue px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedKey === 'ALL' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'ALL' ? 'Copied All' : 'Copy All 3 Separate'}
              </button>
              <button
                onClick={() => void handleGenerate()}
                disabled={generating || generatingIdx !== null}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
                Regenerate All 3
              </button>
              <button
                onClick={handleSaveSet}
                disabled={saving || savedNotice}
                className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savedNotice ? 'Saved' : 'Save Set'}
              </button>
            </div>
          </div>

          {/* 3 Separate Standalone 10-Second Prompts */}
          {output.prompts && (
            <div className="space-y-5">
              {/* Filter Tabs for Viewing Each Separate Prompt Individually */}
              <div className="flex flex-wrap items-center gap-2 bg-black/50 p-1.5 rounded-2xl border border-white/10 w-fit">
                {(
                  [
                    { id: 'all', label: `All ${output.prompts.length} Separate` },
                    { id: 1, label: 'Prompt 1 (10s)' },
                    { id: 2, label: 'Prompt 2 (10s)' },
                    { id: 3, label: 'Prompt 3 (10s)' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={String(tab.id)}
                    onClick={() => setActivePromptTab(tab.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activePromptTab === tab.id
                        ? 'bg-amber-400 text-black shadow'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {output.prompts
                .filter((item, idx) => {
                  if (activePromptTab === 'all') return true;
                  const num = item.promptNumber || idx + 1;
                  return num === activePromptTab;
                })
                .map((item, idx) => {
                const num = ((item.promptNumber || idx + 1) as 1 | 2 | 3);
                const photoIndex = Math.max(0, Math.min(2, num - 1));
                const uploadedPair = promptPhotos[photoIndex] || [null, null];
                const hasPair = uploadedPair.some(Boolean);
                const isRegenOne = generatingIdx === num;
                return (
                  <div key={num} className="glass-card rounded-2xl p-5 sm:p-6 space-y-4 border border-amber-400/25">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="px-3 py-1 rounded-lg bg-amber-400 text-black text-xs font-extrabold">
                          SEPARATE PROMPT {num} · {item.duration || '10 Seconds'}
                        </span>
                        <h4 className="text-base sm:text-lg font-bold text-white">
                          {item.promptTitle}
                        </h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => void handleGenerate(num)}
                          disabled={generating || generatingIdx !== null}
                          className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isRegenOne ? 'animate-spin' : ''}`} />
                          {isRegenOne ? 'Regenerating...' : `Regenerate Prompt ${num}`}
                        </button>
                        <button
                          onClick={() => copyText(`prompt-${num}`, formatPromptWithSeconds(item))}
                          className="px-3.5 py-2 rounded-xl bg-purple-600/30 hover:bg-purple-600/45 border border-purple-400/40 text-xs font-semibold text-purple-100 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedKey === `prompt-${num}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          Copy Prompt {num} (10s)
                        </button>
                      </div>
                    </div>

                    {hasPair && (
                      <div className="flex flex-wrap items-center gap-3 bg-black/40 rounded-xl p-3 border border-white/10">
                        {uploadedPair.map((ph, sIdx) =>
                          ph ? (
                            <div key={ph.id} className="flex items-center gap-2">
                              <img
                                src={ph.dataUrl}
                                alt={`Prompt ${num} Photo ${sIdx + 1}`}
                                className="w-14 h-14 rounded-lg object-cover border border-amber-400/40"
                              />
                              <span className="text-[11px] text-slate-300">Photo {sIdx + 1}</span>
                            </div>
                          ) : null
                        )}
                        {item.photoBridgeSummary && (
                          <p className="text-xs text-sky-200 flex-1 min-w-[200px]">
                            {item.photoBridgeSummary}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Master 10s Prompt */}
                    <div className="rounded-xl bg-black/50 border border-white/10 p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          Ready-to-Paste 10s Master Video Prompt
                        </span>
                        <button
                          onClick={() => copyText(`master-${num}`, item.masterPrompt)}
                          className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedKey === `master-${num}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          Copy Master {num}
                        </button>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-100 leading-relaxed">
                        {item.masterPrompt}
                      </p>
                    </div>

                    {/* 10 Individual Seconds Breakdown (1s to 10s) */}
                    <div className="space-y-2">
                      <h5 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                        Second-by-Second Timeline (Har Second Mein Kya Hoga)
                      </h5>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {(item.seconds || []).map((sec, sIdx) => (
                          <div
                            key={sec.second || sIdx}
                            className="rounded-xl bg-black/45 border border-white/10 p-3 flex items-start gap-3"
                          >
                            <div className="shrink-0 text-center bg-blue-600/25 border border-blue-400/40 rounded-lg px-2.5 py-1.5 min-w-[64px]">
                              <span className="block text-xs font-extrabold text-sky-300">
                                Sec {sec.second || sIdx + 1}
                              </span>
                              <span className="block text-[10px] text-slate-300 font-mono-nums">
                                {sec.timeRange || `${sIdx}s-${sIdx + 1}s`}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0 space-y-1">
                              <p className="text-xs text-white leading-relaxed">{sec.action}</p>
                              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                                {sec.camera && <span>Camera: {sec.camera}</span>}
                                {sec.audioOrDialogue && (
                                  <span className="text-amber-200">Audio: {sec.audioOrDialogue}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Image Mode */}
          {output.scenes && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {output.scenes.map((sc, i) => (
                <div key={i} className="glass-card rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-300">
                      Scene {sc.sceneNumber} · {sc.sceneTitle}
                    </span>
                    <button
                      onClick={() => copyText(`img-${i}`, sc.detailedPrompt)}
                      className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === `img-${i}` ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      Copy Prompt
                    </button>
                  </div>
                  <p className="text-xs text-slate-200 bg-black/45 rounded-xl p-3 leading-relaxed">
                    {sc.detailedPrompt}
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
                    <p><span className="text-slate-400">Camera:</span> {sc.cameraAngle}</p>
                    <p><span className="text-slate-400">Lighting:</span> {sc.lighting}</p>
                    <p><span className="text-slate-400">Background:</span> {sc.background}</p>
                    <p><span className="text-slate-400">Expressions:</span> {sc.expressions}</p>
                  </div>
                  <p className="text-xs text-sky-200">Animation: {sc.animationInstructions}</p>
                  <div className="rounded-xl bg-purple-500/10 border border-purple-400/25 p-2.5">
                    <span className="text-[11px] text-purple-300 block">Urdu Dialogue</span>
                    <p dir="rtl" className="font-urdu text-sm text-white">{sc.dialogueUrdu}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
