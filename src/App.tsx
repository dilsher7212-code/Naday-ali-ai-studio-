import React, { useState } from 'react';
import {
  LayoutDashboard,
  Menu,
  X,
  LogIn,
  Globe,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StudioProvider, useStudio } from './context/StudioContext';
import { CinematicIntro } from './components/CinematicIntro';
import { Studio3DIcon, StudioIconKind } from './components/Studio3DIcons';
import { PicMaker } from './components/PicMaker';
import { FarmanLibrary } from './components/FarmanLibrary';
import { FarmanStoryMaker } from './components/FarmanStoryMaker';
import { FarmanRecordingStudio } from './components/FarmanRecordingStudio';
import { MiniGames3D } from './components/MiniGames3D';
import { HisabKitab } from './components/HisabKitab';
import { CartoonPromptGenerator } from './components/CartoonPromptGenerator';
import { AuthModal, MyGalleryView, MyStoriesView, SettingsView } from './components/StudioLibraryViews';
import { FarmanEntry, FARMAN_DATABASE } from './data/farmanDatabase';
import { AppLanguage, translations } from './lib/i18n';

type SectionId =
  | 'dashboard'
  | 'picMaker'
  | 'farmanLibrary'
  | 'storyMaker'
  | 'recording'
  | 'miniGames'
  | 'hisabKitab'
  | 'promptGenerator'
  | 'myGallery'
  | 'myStories'
  | 'settings';

function StudioWorkspace() {
  const { user, profile, updateProfileSettings, setAuthModalOpen, usedFarmans, gallery, stories } = useStudio();
  const t = translations[profile.language];

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    const seen = localStorage.getItem('ali_studio_intro_seen') === 'true';
    const enabled = localStorage.getItem('ali_studio_intro') !== 'false';
    return enabled && !seen;
  });

  const [activeSection, setActiveSection] = useState<SectionId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedFarman, setSelectedFarman] = useState<FarmanEntry | null>(FARMAN_DATABASE[0]);
  const [recordingSeed, setRecordingSeed] = useState<{ title: string; script: string }>({
    title: '',
    script: '',
  });
  const [promptSeed, setPromptSeed] = useState<{ topic: string; story: string; key: number }>({
    topic: '',
    story: '',
    key: 0,
  });

  const completeIntro = () => {
    localStorage.setItem('ali_studio_intro_seen', 'true');
    setShowIntro(false);
  };

  const dashboardCards: {
    id: Exclude<SectionId, 'dashboard'>;
    icon: StudioIconKind;
    title: string;
    desc: string;
    meta: string;
  }[] = [
    {
      id: 'picMaker',
      icon: 'picMaker',
      title: t.picMaker,
      desc: t.picMakerDesc,
      meta: 'Gemini Image AI',
    },
    {
      id: 'farmanLibrary',
      icon: 'farmanLibrary',
      title: t.farmanLibrary,
      desc: t.farmanLibraryDesc,
      meta: `${FARMAN_DATABASE.length - usedFarmans.length} / ${FARMAN_DATABASE.length} Available`,
    },
    {
      id: 'storyMaker',
      icon: 'storyMaker',
      title: t.storyMaker,
      desc: t.storyMakerDesc,
      meta: '3-Scene Blueprint',
    },
    {
      id: 'recording',
      icon: 'recording',
      title: t.recording,
      desc: t.recordingDesc,
      meta: 'Urdu & Arabic Voice',
    },
    {
      id: 'miniGames',
      icon: 'miniGames',
      title: t.miniGames,
      desc: t.miniGamesDesc,
      meta: 'Bike · Plane · Car',
    },
    {
      id: 'hisabKitab',
      icon: 'hisabKitab',
      title: t.hisabKitab,
      desc: t.hisabKitabDesc,
      meta: 'Ledger · Khata · Reports',
    },
    {
      id: 'promptGenerator',
      icon: 'promptGenerator',
      title: t.promptGenerator,
      desc: t.promptGeneratorDesc,
      meta: '3 × 10s · 2 Photos/Prompt',
    },
    {
      id: 'myGallery',
      icon: 'myGallery',
      title: t.myGallery,
      desc: t.myGalleryDesc,
      meta: `${gallery.length} Saved`,
    },
    {
      id: 'myStories',
      icon: 'myStories',
      title: t.myStories,
      desc: t.myStoriesDesc,
      meta: `${stories.length} Saved`,
    },
    {
      id: 'settings',
      icon: 'settings',
      title: t.settings,
      desc: t.settingsDesc,
      meta: profile.language.toUpperCase(),
    },
  ];

  const navigate = (id: SectionId) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {showIntro && (
        <CinematicIntro
          language={profile.language}
          soundEnabled={profile.soundEnabled}
          onToggleSound={() => updateProfileSettings({ soundEnabled: !profile.soundEnabled })}
          onComplete={completeIntro}
        />
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-68 xl:w-72 flex-col border-r border-white/10 bg-[#050711]/90 p-5 shrink-0 sticky top-0 h-screen overflow-y-auto no-print">
        <button
          onClick={() => navigate('dashboard')}
          className="flex items-center gap-3 text-left mb-7 cursor-pointer"
        >
          <img
            src="/src/assets/images/studio_logo_emblem_1796386801834.jpg"
            alt="ALI AI STUDIO"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-xl object-cover border border-amber-400/40"
          />
          <div>
            <span className="text-base font-extrabold font-display tracking-tight text-white block whitespace-nowrap">
              {t.appName}
            </span>
            <span className="text-[10px] tracking-[0.2em] text-amber-300/80 uppercase block">
              {t.tagline}
            </span>
          </div>
        </button>

        <nav className="space-y-1 flex-1">
          <button
            onClick={() => navigate('dashboard')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
              activeSection === 'dashboard'
                ? 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 shrink-0" />
            <span className="truncate">{t.dashboard}</span>
          </button>

          {dashboardCards.map((c) => (
            <button
              key={c.id}
              onClick={() => navigate(c.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                activeSection === c.id
                  ? 'bg-blue-600/20 text-white border border-blue-400/35'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Studio3DIcon kind={c.icon} className="w-5 h-5 shrink-0" />
              <span className="truncate">{c.title}</span>
            </button>
          ))}
        </nav>

        <div className="pt-4 border-t border-white/10 space-y-2.5">
          {!user ? (
            <button
              onClick={() => setAuthModalOpen(true)}
              className="w-full glow-btn-gold py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {t.signIn}
            </button>
          ) : (
            <div className="flex items-center gap-2.5 px-2 py-1">
              <div className="w-8 h-8 rounded-lg bg-amber-400/20 text-amber-300 flex items-center justify-center text-xs font-bold shrink-0">
                {profile.displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{profile.displayName}</p>
                <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract (3 clean zones) */}
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#050711]/85 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-white/5 text-slate-200 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              onClick={() => navigate('dashboard')}
              className="text-base sm:text-lg font-extrabold font-display tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.appName}
            </button>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs sm:text-sm font-medium text-slate-300">
            <button onClick={() => navigate('picMaker')} className="hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer">
              {t.picMaker}
            </button>
            <button onClick={() => navigate('farmanLibrary')} className="hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer">
              {t.farmanLibrary}
            </button>
            <button onClick={() => navigate('promptGenerator')} className="hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer">
              Prompts
            </button>
            <button onClick={() => navigate('hisabKitab')} className="hover:text-amber-300 whitespace-nowrap shrink-0 cursor-pointer">
              {t.hisabKitab}
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => updateProfileSettings({ soundEnabled: !profile.soundEnabled })}
              title={profile.soundEnabled ? t.soundOn : t.soundOff}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              {profile.soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <div className="inline-flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl px-2 py-1">
              <Globe className="w-3.5 h-3.5 text-sky-400" />
              <select
                value={profile.language}
                onChange={(e) => updateProfileSettings({ language: e.target.value as AppLanguage })}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer"
              >
                <option value="en" className="bg-slate-900">EN</option>
                <option value="ur" className="bg-slate-900">اردو</option>
                <option value="roman" className="bg-slate-900">ROMAN</option>
              </select>
            </div>
            {!user && (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="glow-btn-gold px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.signIn}
              </button>
            )}
          </div>
        </header>

        {/* Cloud Sync Notice when signed out */}
        {!user && (
          <div className="mx-4 sm:mx-8 mt-4 rounded-xl bg-blue-600/15 border border-blue-400/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-100 no-print">
            <span>{t.cloudSyncRequired}</span>
            <button
              onClick={() => setAuthModalOpen(true)}
              className="px-3 py-1 rounded-lg bg-amber-400 text-black font-bold cursor-pointer"
            >
              {t.signIn}
            </button>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {activeSection === 'dashboard' && (
            <div className="space-y-8">
              {/* Hero Card */}
              <div className="relative rounded-3xl overflow-hidden border border-white/10">
                <img
                  src="/src/assets/images/studio_hero_backdrop_1796386802598.jpg"
                  alt="ALI AI STUDIO Creative Environment"
                  referrerPolicy="no-referrer"
                  className="w-full h-56 sm:h-72 object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#05060b] via-[#05060b]/70 to-transparent p-6 sm:p-10 flex flex-col justify-end">
                  <h1 className="text-3xl sm:text-5xl font-extrabold font-display text-white max-w-2xl">
                    {t.welcomeTitle}
                  </h1>
                  <p className="text-sm sm:text-base text-slate-200 mt-2 max-w-2xl leading-relaxed">
                    {t.welcomeSub}
                  </p>
                </div>
              </div>

              {/* 10 Primary Studio Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {dashboardCards.map((card) => (
                  <button
                    key={card.id}
                    onClick={() => navigate(card.id)}
                    className="glass-card rounded-2xl p-5 text-left flex flex-col justify-between space-y-4 cursor-pointer group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <Studio3DIcon
                          kind={card.icon}
                          className="w-12 h-12 transition-transform duration-200 group-hover:scale-105"
                        />
                        <span className="text-[11px] font-medium text-slate-400">{card.meta}</span>
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-bold font-display text-white group-hover:text-amber-300 transition-colors">
                          {card.title}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 leading-relaxed">{card.desc}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeSection === 'picMaker' && <PicMaker />}
          {activeSection === 'farmanLibrary' && (
            <FarmanLibrary
              onSelectForStory={(farman) => {
                setSelectedFarman(farman);
                navigate('storyMaker');
              }}
              onSelectForPrompts={(farman) => {
                setPromptSeed({
                  topic: farman.title,
                  story: `Farman (${farman.category}): ${farman.urdu}${farman.arabic ? `\nArabic: ${farman.arabic}` : ''}${farman.english ? `\nMeaning: ${farman.english}` : ''}`,
                  key: Date.now(),
                });
                navigate('promptGenerator');
              }}
            />
          )}
          {activeSection === 'storyMaker' && (
            <FarmanStoryMaker
              selectedFarman={selectedFarman}
              onSelectFarman={(f) => setSelectedFarman(f)}
              onSendToRecording={(title, script) => {
                setRecordingSeed({ title, script });
                navigate('recording');
              }}
              onSendToPrompts={(topic, story) => {
                setPromptSeed({ topic, story, key: Date.now() });
                navigate('promptGenerator');
              }}
            />
          )}
          {activeSection === 'recording' && (
            <FarmanRecordingStudio
              initialTitle={recordingSeed.title}
              initialScript={recordingSeed.script}
            />
          )}
          {activeSection === 'miniGames' && <MiniGames3D />}
          {activeSection === 'hisabKitab' && <HisabKitab />}
          {activeSection === 'promptGenerator' && (
            <CartoonPromptGenerator
              seedTopic={promptSeed.topic}
              seedStory={promptSeed.story}
              seedKey={promptSeed.key}
            />
          )}
          {activeSection === 'myGallery' && <MyGalleryView />}
          {activeSection === 'myStories' && <MyStoriesView />}
          {activeSection === 'settings' && (
            <SettingsView onReplayIntro={() => setShowIntro(true)} />
          )}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/75 backdrop-blur-sm flex">
          <div className="w-72 bg-[#070a14] border-r border-white/10 p-5 flex flex-col h-full overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <span className="text-lg font-extrabold font-display text-white">{t.appName}</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1 flex-1">
              <button
                onClick={() => navigate('dashboard')}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-200 hover:bg-white/5 cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4" />
                {t.dashboard}
              </button>
              {dashboardCards.map((c) => (
                <button
                  key={c.id}
                  onClick={() => navigate(c.id)}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-200 hover:bg-white/5 cursor-pointer"
                >
                  <Studio3DIcon kind={c.icon} className="w-5 h-5 shrink-0" />
                  <span className="truncate">{c.title}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      <AuthModal />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioProvider>
        <StudioWorkspace />
      </StudioProvider>
    </ErrorBoundary>
  );
}
