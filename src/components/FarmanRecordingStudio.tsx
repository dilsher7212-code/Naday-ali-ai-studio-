import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Play,
  Pause,
  Download,
  Volume2,
  Sparkles,
  Save,
  Trash2,
  Music,
  AlertCircle,
} from 'lucide-react';
import { useStudio } from '../context/StudioContext';

interface FarmanRecordingStudioProps {
  initialTitle?: string;
  initialScript?: string;
}

function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  const length = buffer.length * numChannels * 2;
  const arrayBuffer = new ArrayBuffer(44 + length);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, 'data');
  view.setUint32(40, length, true);

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export const FarmanRecordingStudio: React.FC<FarmanRecordingStudioProps> = ({
  initialTitle = '',
  initialScript = '',
}) => {
  const { stories, recordings, saveRecording, deleteRecording } = useStudio();
  const [title, setTitle] = useState(initialTitle || 'Farman Narration Mix');
  const [script, setScript] = useState(
    initialScript || 'صبر ایمان کا نصف حصہ ہے۔ مشکل وقت میں حوصلہ رکھیں، اللہ صبر کرنے والوں کے ساتھ ہے۔'
  );
  const [language, setLanguage] = useState<'ur' | 'ar' | 'en'>('ur');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [mood, setMood] = useState<'Calm' | 'Motivational' | 'Storytelling'>('Storytelling');
  const [speed, setSpeed] = useState<'Slow' | 'Normal' | 'Fast'>('Normal');
  const [bgmVolume, setBgmVolume] = useState(0.22);
  const [includeAmbientBgm, setIncludeAmbientBgm] = useState(true);

  const [generatingTts, setGeneratingTts] = useState(false);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Mic Recording
  const [recordingMic, setRecordingMic] = useState(false);
  const [micSeconds, setMicSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number>(0);

  // Playback
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initialScript) setScript(initialScript);
    if (initialTitle) setTitle(initialTitle);
  }, [initialTitle, initialScript]);

  const handleGenerateTts = async () => {
    if (!script.trim()) return;
    setGeneratingTts(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: script, language, gender, mood, speed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'TTS failed');
      setAudioDataUrl(data.audioDataUrl);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'TTS generation failed.');
    } finally {
      setGeneratingTts(false);
    }
  };

  const handleBrowserPreview = () => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(script);
    utter.lang = language === 'ar' ? 'ar-SA' : language === 'ur' ? 'ur-PK' : 'en-US';
    utter.rate = speed === 'Slow' ? 0.82 : speed === 'Fast' ? 1.2 : 1.0;
    window.speechSynthesis.speak(utter);
  };

  const startMicRecording = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') setAudioDataUrl(reader.result);
        };
        reader.readAsDataURL(blob);
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setRecordingMic(true);
      setMicSeconds(0);
      timerRef.current = window.setInterval(() => setMicSeconds((s) => s + 1), 1000);
    } catch {
      setError('Microphone permission denied or unavailable.');
    }
  };

  const stopMicRecording = () => {
    clearInterval(timerRef.current);
    mediaRecorderRef.current?.stop();
    setRecordingMic(false);
  };

  const togglePlayback = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.playbackRate = speed === 'Slow' ? 0.88 : speed === 'Fast' ? 1.15 : 1.0;
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const buildMixedAudioBlob = async (): Promise<Blob | null> => {
    if (!audioDataUrl) return null;
    try {
      const res = await fetch(audioDataUrl);
      const arr = await res.arrayBuffer();
      const tempCtx = new AudioContext();
      const voiceBuf = await tempCtx.decodeAudioData(arr);
      await tempCtx.close();

      if (!includeAmbientBgm || bgmVolume <= 0) {
        return encodeAudioBufferToWav(voiceBuf);
      }

      const offline = new OfflineAudioContext(1, voiceBuf.length, voiceBuf.sampleRate);
      const voiceSrc = offline.createBufferSource();
      voiceSrc.buffer = voiceBuf;
      voiceSrc.connect(offline.destination);
      voiceSrc.start(0);

      // Warm ambient pad BGM mixed underneath voice-over
      const duration = voiceBuf.duration;
      const padGain = offline.createGain();
      padGain.gain.setValueAtTime(0.001, 0);
      padGain.gain.linearRampToValueAtTime(bgmVolume * 0.25, Math.min(1.0, duration * 0.2));
      padGain.gain.linearRampToValueAtTime(0.001, duration);
      padGain.connect(offline.destination);

      [146.83, 220, 293.66].forEach((freq) => {
        const osc = offline.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.connect(padGain);
        osc.start(0);
        osc.stop(duration);
      });

      const rendered = await offline.startRendering();
      return encodeAudioBufferToWav(rendered);
    } catch {
      return null;
    }
  };

  const handleDownloadMixed = async () => {
    if (!audioDataUrl) return;
    const mixed = await buildMixedAudioBlob();
    const url = mixed ? URL.createObjectURL(mixed) : audioDataUrl;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.wav`;
    a.click();
    if (mixed) URL.revokeObjectURL(url);
  };

  const handleSaveRecording = async () => {
    if (!audioDataUrl) return;
    setSaving(true);
    setError(null);
    try {
      await saveRecording({
        title: title.trim() || 'Farman Recording',
        language,
        durationSec: micSeconds || Math.max(3, Math.round(script.length / 14)),
        audioData: audioDataUrl,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save recording.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl sm:text-3xl font-bold font-display text-white flex items-center gap-2.5">
          <Mic className="w-7 h-7 text-cyan-400" />
          Farman Recording & Voice-Over Studio
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Generate Urdu & Arabic AI voice-overs, combine 3-scene narrations, record your own voice, and mix background music.
        </p>
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/15 border border-red-400/40 p-4 text-sm text-red-200 flex items-center gap-2.5">
          <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 glass-panel rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Project Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl bg-black/50 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Import 3-Scene Story Script
              </label>
              <select
                onChange={(e) => {
                  const found = stories.find((s) => s.id === e.target.value);
                  if (found) {
                    setTitle(found.title);
                    setScript(found.scenes.map((sc) => `سین ${sc.sceneNumber}: ${sc.voiceOverUrdu}`).join('\n\n'));
                  }
                }}
                defaultValue=""
                className="w-full rounded-xl bg-black/60 border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400/60 focus:outline-none"
              >
                <option value="" disabled className="bg-slate-900">
                  {stories.length ? 'Choose Saved Story...' : 'No Saved Stories Yet'}
                </option>
                {stories.map((s) => (
                  <option key={s.id} value={s.id} className="bg-slate-900">
                    {s.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-amber-300 mb-1.5">
              Narration Script (Urdu / Arabic / Combined 3 Scenes)
            </label>
            <textarea
              dir={language === 'en' ? 'ltr' : 'rtl'}
              rows={5}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              className="w-full rounded-xl bg-black/50 border border-white/10 p-3.5 text-base font-urdu text-white focus:border-cyan-400/60 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'ur' | 'ar' | 'en')}
                className="w-full rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="ur" className="bg-slate-900">Urdu</option>
                <option value="ar" className="bg-slate-900">Arabic</option>
                <option value="en" className="bg-slate-900">English</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Voice</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                className="w-full rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="male" className="bg-slate-900">Male Voice</option>
                <option value="female" className="bg-slate-900">Female Voice</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Emotion</label>
              <select
                value={mood}
                onChange={(e) => setMood(e.target.value as 'Calm' | 'Motivational' | 'Storytelling')}
                className="w-full rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="Calm" className="bg-slate-900">Calm</option>
                <option value="Motivational" className="bg-slate-900">Motivational</option>
                <option value="Storytelling" className="bg-slate-900">Storytelling</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Speed</label>
              <select
                value={speed}
                onChange={(e) => setSpeed(e.target.value as 'Slow' | 'Normal' | 'Fast')}
                className="w-full rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white"
              >
                <option value="Slow" className="bg-slate-900">Slow</option>
                <option value="Normal" className="bg-slate-900">Normal</option>
                <option value="Fast" className="bg-slate-900">Fast</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              onClick={handleGenerateTts}
              disabled={generatingTts || !script.trim()}
              className="glow-btn-gold px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className={`w-4 h-4 ${generatingTts ? 'animate-spin' : ''}`} />
              {generatingTts ? 'Synthesizing AI Voice...' : 'Generate AI Voice-Over'}
            </button>

            <button
              onClick={handleBrowserPreview}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-sky-400" />
              Quick Speech Preview
            </button>

            {!recordingMic ? (
              <button
                onClick={startMicRecording}
                className="px-4 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-xs font-semibold text-red-200 inline-flex items-center gap-2 cursor-pointer"
              >
                <Mic className="w-4 h-4" />
                Record My Voice
              </button>
            ) : (
              <button
                onClick={stopMicRecording}
                className="px-4 py-2.5 rounded-xl bg-red-600 text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <Square className="w-3.5 h-3.5" />
                Stop Recording ({micSeconds}s)
              </button>
            )}
          </div>
        </div>

        {/* Mixer & Output */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-5 sm:p-6 space-y-5">
          <h3 className="text-base font-bold font-display text-white flex items-center gap-2">
            <Music className="w-5 h-5 text-amber-400" />
            Background Music & Audio Export
          </h3>

          <div className="rounded-xl bg-black/45 border border-white/10 p-4 space-y-3">
            <label className="flex items-center justify-between text-xs font-medium text-slate-200 cursor-pointer">
              <span>Mix Soft Ambient BGM Pad</span>
              <input
                type="checkbox"
                checked={includeAmbientBgm}
                onChange={(e) => setIncludeAmbientBgm(e.target.checked)}
                className="accent-amber-400 w-4 h-4"
              />
            </label>
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <span>BGM Volume</span>
                <span className="font-mono-nums">{Math.round(bgmVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={bgmVolume}
                onChange={(e) => setBgmVolume(Number(e.target.value))}
                className="w-full accent-amber-400"
              />
            </div>
          </div>

          {audioDataUrl ? (
            <div className="rounded-xl bg-black/50 border border-cyan-400/30 p-4 space-y-3">
              <audio
                ref={audioRef}
                src={audioDataUrl}
                onEnded={() => setIsPlaying(false)}
                controls
                className="w-full"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={togglePlayback}
                  className="px-3.5 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/35 text-xs font-semibold text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button
                  onClick={handleDownloadMixed}
                  className="glow-btn-blue px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Mixed Audio
                </button>
                <button
                  onClick={handleSaveRecording}
                  disabled={saving}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save Recording'}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-black/40 border border-white/10 p-8 text-center text-xs text-slate-400">
              Generate an AI voice-over or record with your microphone to preview, mix BGM, download, and save.
            </div>
          )}

          {recordings.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/10">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Saved Recordings ({recordings.length})
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {recordings.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl bg-black/45 border border-white/10 p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{rec.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {rec.language.toUpperCase()} · {rec.durationSec}s
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <audio src={rec.audioData} controls className="h-8 w-32" />
                      <button
                        onClick={() => deleteRecording(rec.id)}
                        className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
