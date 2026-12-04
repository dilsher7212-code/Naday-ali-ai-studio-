import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { AppLanguage } from '../lib/i18n';
import { soundEngine } from '../lib/audio';
import { FarmanEntry } from '../data/farmanDatabase';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  language: AppLanguage;
  soundEnabled: boolean;
  introEnabled: boolean;
  themeAccent: 'royal' | 'gold' | 'electric';
  openingCash: number;
}

export interface UsedFarmanRecord {
  id: string;
  farmanId: string;
  title: string;
  category: string;
  usedAt?: unknown;
}

export interface GalleryItem {
  id: string;
  prompt: string;
  enhancedPrompt?: string;
  style: string;
  aspectRatio: string;
  imageData: string;
  createdAt?: unknown;
}

export interface StoryScene {
  sceneNumber: number;
  sceneRole: string;
  sceneTitle: string;
  descriptionUrdu: string;
  imagePrompt: string;
  characterConsistencyNote: string;
  cameraAngle: string;
  backgroundAndLighting: string;
  expressions: string;
  voiceOverUrdu: string;
  videoPrompt10s?: string;
  imageUrl?: string;
}

export interface FarmanStoryRecord {
  id: string;
  farmanId: string;
  title: string;
  farmanUrdu: string;
  farmanArabic?: string;
  fullStoryUrdu: string;
  charactersSummary: string;
  bgmSuggestion?: string;
  transitions?: string;
  scenes: StoryScene[];
  createdAt?: unknown;
}

export interface VoiceRecordingRecord {
  id: string;
  title: string;
  storyId?: string;
  language: string;
  durationSec: number;
  audioData: string;
  createdAt?: unknown;
}

export interface GameScoreRecord {
  gameId: 'bike' | 'airplane' | 'car';
  highScore: number;
  gamesPlayed: number;
}

export interface ShopTransaction {
  id: string;
  type: 'earning' | 'expense';
  date: string;
  description: string;
  amount: number;
  paymentMethod: 'Cash' | 'JazzCash' | 'Easypaisa' | 'Bank' | 'Credit';
  category: string;
  createdAt?: unknown;
}

export interface KhataCustomer {
  id: string;
  name: string;
  phone?: string;
  previousBalance: number;
  totalBilled: number;
  totalPaid: number;
  remainingBalance: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface KhataEntry {
  id: string;
  customerId: string;
  entryType: 'purchase' | 'payment';
  itemDescription: string;
  totalBill: number;
  amountPaid: number;
  date: string;
  createdAt?: unknown;
}

export interface PromptSetRecord {
  id: string;
  mode: 'image' | 'video' | 'short3d' | 'short2d';
  topic: string;
  summary?: string;
  style: string;
  aspectRatio: string;
  promptCount: number;
  resultJson: string;
  createdAt?: unknown;
}

interface StudioContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserProfile;
  usedFarmans: UsedFarmanRecord[];
  customFarmans: FarmanEntry[];
  gallery: GalleryItem[];
  stories: FarmanStoryRecord[];
  recordings: VoiceRecordingRecord[];
  gameScores: Record<'bike' | 'airplane' | 'car', GameScoreRecord>;
  transactions: ShopTransaction[];
  customers: KhataCustomer[];
  promptSets: PromptSetRecord[];
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, pass: string) => Promise<string>;
  logout: () => Promise<void>;
  updateProfileSettings: (patch: Partial<UserProfile>) => Promise<void>;
  markFarmanUsed: (farmanId: string, title: string, category: string) => Promise<void>;
  resetUsedFarmans: () => Promise<void>;
  addCustomFarman: (input: {
    title: string;
    category: string;
    urdu: string;
    arabic?: string;
    english?: string;
    source?: string;
  }) => Promise<FarmanEntry>;
  deleteCustomFarman: (farmanId: string) => Promise<void>;
  saveGalleryItem: (item: Omit<GalleryItem, 'id' | 'createdAt'>) => Promise<void>;
  deleteGalleryItem: (id: string) => Promise<void>;
  saveStory: (story: Omit<FarmanStoryRecord, 'id' | 'createdAt'>) => Promise<string>;
  deleteStory: (id: string) => Promise<void>;
  saveRecording: (rec: Omit<VoiceRecordingRecord, 'id' | 'createdAt'>) => Promise<void>;
  deleteRecording: (id: string) => Promise<void>;
  recordGameResult: (gameId: 'bike' | 'airplane' | 'car', score: number) => Promise<void>;
  addTransaction: (tx: Omit<ShopTransaction, 'id' | 'createdAt'>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;
  addCustomer: (name: string, phone: string, previousBalance: number) => Promise<string>;
  addKhataEntry: (
    customerId: string,
    entry: Omit<KhataEntry, 'id' | 'customerId' | 'createdAt'>
  ) => Promise<void>;
  updateKhataEntry: (
    customerId: string,
    entryId: string,
    updated: Omit<KhataEntry, 'id' | 'customerId' | 'createdAt'>
  ) => Promise<void>;
  deleteKhataEntry: (customerId: string, entryId: string) => Promise<void>;
  savePromptSet: (set: Omit<PromptSetRecord, 'id' | 'createdAt'>) => Promise<void>;
  exportBackupJson: () => string;
  restoreBackupJson: (raw: string) => Promise<void>;
}

const defaultProfile: UserProfile = {
  uid: 'guest',
  displayName: 'Creator',
  email: '',
  photoURL: '',
  language: 'en',
  soundEnabled: true,
  introEnabled: true,
  themeAccent: 'gold',
  openingCash: 0,
};

const defaultScores: Record<'bike' | 'airplane' | 'car', GameScoreRecord> = {
  bike: { gameId: 'bike', highScore: 0, gamesPlayed: 0 },
  airplane: { gameId: 'airplane', highScore: 0, gamesPlayed: 0 },
  car: { gameId: 'car', highScore: 0, gamesPlayed: 0 },
};

const StudioContext = createContext<StudioContextValue | null>(null);

export const StudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(() => {
    const savedLang = (localStorage.getItem('ali_studio_lang') as AppLanguage) || 'en';
    const savedSound = localStorage.getItem('ali_studio_sound') !== 'false';
    const savedIntro = localStorage.getItem('ali_studio_intro') !== 'false';
    return { ...defaultProfile, language: savedLang, soundEnabled: savedSound, introEnabled: savedIntro };
  });

  const [usedFarmans, setUsedFarmans] = useState<UsedFarmanRecord[]>([]);
  const [localCustomFarmans, setLocalCustomFarmans] = useState<FarmanEntry[]>(() => {
    try {
      const raw = localStorage.getItem('ali_studio_custom_farmans');
      return raw ? (JSON.parse(raw) as FarmanEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [cloudCustomFarmans, setCloudCustomFarmans] = useState<FarmanEntry[]>([]);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [stories, setStories] = useState<FarmanStoryRecord[]>([]);
  const [recordings, setRecordings] = useState<VoiceRecordingRecord[]>([]);
  const [gameScores, setGameScores] = useState(defaultScores);
  const [transactions, setTransactions] = useState<ShopTransaction[]>([]);
  const [customers, setCustomers] = useState<KhataCustomer[]>([]);
  const [promptSets, setPromptSets] = useState<PromptSetRecord[]>([]);

  const customFarmans = user && user.emailVerified ? cloudCustomFarmans : localCustomFarmans;

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser && firebaseUser.emailVerified) {
        const ref = doc(db, 'users', firebaseUser.uid);
        unsubProfile = onSnapshot(
          ref,
          async (snap) => {
            if (!snap.exists()) {
              const initial: UserProfile = {
                uid: firebaseUser.uid,
                displayName: (firebaseUser.displayName || 'Creator').slice(0, 100),
                email: (firebaseUser.email || '').slice(0, 150),
                photoURL: (firebaseUser.photoURL || '').slice(0, 500),
                language: (localStorage.getItem('ali_studio_lang') as AppLanguage) || 'en',
                soundEnabled: localStorage.getItem('ali_studio_sound') !== 'false',
                introEnabled: localStorage.getItem('ali_studio_intro') !== 'false',
                themeAccent: 'gold',
                openingCash: 0,
              };
              try {
                await setDoc(ref, {
                  ...initial,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              } catch (e) {
                handleFirestoreError(e, OperationType.CREATE, `users/${firebaseUser.uid}`);
              }
            } else {
              const d = snap.data() as UserProfile;
              setProfile(d);
              soundEngine.enabled = d.soundEnabled;
              localStorage.setItem('ali_studio_lang', d.language);
              localStorage.setItem('ali_studio_sound', String(d.soundEnabled));
              localStorage.setItem('ali_studio_intro', String(d.introEnabled));
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`)
        );
      } else {
        setUsedFarmans([]);
        setCloudCustomFarmans([]);
        setGallery([]);
        setStories([]);
        setRecordings([]);
        setGameScores(defaultScores);
        setTransactions([]);
        setCustomers([]);
        setPromptSets([]);
      }
    });
    return () => {
      if (unsubProfile) unsubProfile();
      unsub();
    };
  }, []);

  // Attach user-scoped collection listeners when authenticated & verified
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;
    const uid = user.uid;

    const byTimeDesc = <T extends { createdAt?: unknown; updatedAt?: unknown }>(
      items: T[],
      field: 'createdAt' | 'updatedAt' = 'createdAt'
    ) =>
      items.sort((a, b) => {
        const ta = (a[field] as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        const tb = (b[field] as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        return tb - ta;
      });

    const unsubs = [
      onSnapshot(
        query(collection(db, 'users', uid, 'usedFarmans'), where('userId', '==', uid)),
        (snap) => {
          setUsedFarmans(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UsedFarmanRecord, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/usedFarmans`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'customFarmans'), where('userId', '==', uid)),
        (snap) => {
          const rows = snap.docs.map((d) => {
            const raw = d.data() as {
              farmanId: string;
              category: string;
              title: string;
              urdu: string;
              arabic?: string;
              english?: string;
              source: string;
              createdAt?: unknown;
            };
            return {
              id: raw.farmanId || d.id,
              category: raw.category,
              title: raw.title,
              urdu: raw.urdu,
              arabic: raw.arabic || '',
              english: raw.english || '',
              source: raw.source,
              attributionStatus: 'Attribution Uncertain' as const,
              isCustom: true,
              createdAt: raw.createdAt,
            };
          });
          byTimeDesc(rows, 'createdAt');
          setCloudCustomFarmans(rows.map(({ createdAt: _c, ...rest }) => rest));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/customFarmans`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'gallery'), where('userId', '==', uid)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItem, 'id'>) }));
          setGallery(byTimeDesc(list, 'createdAt'));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/gallery`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'stories'), where('userId', '==', uid)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FarmanStoryRecord, 'id'>) }));
          setStories(byTimeDesc(list, 'createdAt'));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/stories`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'recordings'), where('userId', '==', uid)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VoiceRecordingRecord, 'id'>) }));
          setRecordings(byTimeDesc(list, 'createdAt'));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/recordings`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'gameScores'), where('userId', '==', uid)),
        (snap) => {
          const next = { ...defaultScores };
          snap.docs.forEach((d) => {
            const data = d.data() as GameScoreRecord;
            if (data.gameId in next) next[data.gameId] = data;
          });
          setGameScores(next);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/gameScores`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'transactions'), where('userId', '==', uid)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShopTransaction, 'id'>) }));
          setTransactions(byTimeDesc(list, 'createdAt'));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/transactions`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'customers'), where('userId', '==', uid)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<KhataCustomer, 'id'>) }));
          setCustomers(byTimeDesc(list, 'updatedAt'));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/customers`)
      ),
      onSnapshot(
        query(collection(db, 'users', uid, 'promptSets'), where('userId', '==', uid)),
        (snap) => {
          const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PromptSetRecord, 'id'>) }));
          setPromptSets(byTimeDesc(list, 'createdAt'));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/promptSets`)
      ),
    ];

    return () => unsubs.forEach((u) => u());
  }, [authReady, user]);

  const requireVerifiedUid = (): string => {
    if (!user) {
      setAuthModalOpen(true);
      throw new Error('Please sign in first to save your data to your private cloud account.');
    }
    if (!user.emailVerified) {
      throw new Error('Please verify your email address before saving changes.');
    }
    return user.uid;
  };

  const loginWithGoogle = async () => {
    await signInWithPopup(auth, googleProvider);
    setAuthModalOpen(false);
  };

  const loginWithEmail = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
    setAuthModalOpen(false);
  };

  const registerWithEmail = async (name: string, email: string, pass: string): Promise<string> => {
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    await updateProfile(cred.user, { displayName: name });
    await sendEmailVerification(cred.user);
    return 'Account created. Please check your inbox and verify your email address, or sign in instantly with Google.';
  };

  const logout = async () => {
    await signOut(auth);
  };

  const updateProfileSettings = async (patch: Partial<UserProfile>) => {
    const next = { ...profile, ...patch };
    setProfile(next);
    if (patch.language) localStorage.setItem('ali_studio_lang', patch.language);
    if (typeof patch.soundEnabled === 'boolean') {
      soundEngine.enabled = patch.soundEnabled;
      localStorage.setItem('ali_studio_sound', String(patch.soundEnabled));
    }
    if (typeof patch.introEnabled === 'boolean') {
      localStorage.setItem('ali_studio_intro', String(patch.introEnabled));
    }
    if (user && user.emailVerified) {
      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: next.displayName.slice(0, 100),
          photoURL: (next.photoURL || '').slice(0, 500),
          language: next.language,
          soundEnabled: next.soundEnabled,
          introEnabled: next.introEnabled,
          themeAccent: next.themeAccent,
          openingCash: Math.max(0, Number(next.openingCash) || 0),
          updatedAt: serverTimestamp(),
        });
      } catch (e) {
        handleFirestoreError(e, OperationType.UPDATE, path);
      }
    }
  };

  const makeId = (prefix: string) =>
    `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`.replace(/[^a-zA-Z0-9_-]/g, '');

  const markFarmanUsed = async (farmanId: string, title: string, category: string) => {
    const uid = requireVerifiedUid();
    const cleanId = farmanId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    const path = `users/${uid}/usedFarmans/${cleanId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'usedFarmans', cleanId), {
        userId: uid,
        farmanId: cleanId,
        title: title.slice(0, 200),
        category: category.slice(0, 64),
        usedAt: serverTimestamp(),
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  const resetUsedFarmans = async () => {
    const uid = requireVerifiedUid();
    const path = `users/${uid}/usedFarmans`;
    try {
      const snap = await getDocs(query(collection(db, 'users', uid, 'usedFarmans'), where('userId', '==', uid)));
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, path);
    }
  };

  const addCustomFarman = async (input: {
    title: string;
    category: string;
    urdu: string;
    arabic?: string;
    english?: string;
    source?: string;
  }): Promise<FarmanEntry> => {
    const cleanId = makeId('custom').slice(0, 64);
    const entry: FarmanEntry = {
      id: cleanId,
      category: (input.category || 'Custom').trim().slice(0, 64),
      title: input.title.trim().slice(0, 200),
      urdu: input.urdu.trim().slice(0, 2000),
      arabic: (input.arabic || '').trim().slice(0, 2000),
      english: (input.english || '').trim().slice(0, 2000),
      source: (input.source || 'User Added (Custom Farman)').trim().slice(0, 300),
      attributionStatus: 'Attribution Uncertain',
      isCustom: true,
    };

    if (user && user.emailVerified) {
      const uid = user.uid;
      const path = `users/${uid}/customFarmans/${cleanId}`;
      try {
        await setDoc(doc(db, 'users', uid, 'customFarmans', cleanId), {
          userId: uid,
          farmanId: cleanId,
          category: entry.category,
          title: entry.title,
          urdu: entry.urdu,
          ...(entry.arabic ? { arabic: entry.arabic } : {}),
          ...(entry.english ? { english: entry.english } : {}),
          source: entry.source,
          createdAt: serverTimestamp(),
        });
      } catch (e) {
        handleFirestoreError(e, OperationType.CREATE, path);
      }
    } else {
      const next = [entry, ...localCustomFarmans];
      setLocalCustomFarmans(next);
      localStorage.setItem('ali_studio_custom_farmans', JSON.stringify(next));
    }
    return entry;
  };

  const deleteCustomFarman = async (farmanId: string) => {
    if (user && user.emailVerified) {
      const uid = user.uid;
      const cleanId = farmanId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      const path = `users/${uid}/customFarmans/${cleanId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'customFarmans', cleanId));
      } catch (e) {
        handleFirestoreError(e, OperationType.DELETE, path);
      }
    } else {
      const next = localCustomFarmans.filter((f) => f.id !== farmanId);
      setLocalCustomFarmans(next);
      localStorage.setItem('ali_studio_custom_farmans', JSON.stringify(next));
    }
  };

  const saveGalleryItem = async (item: Omit<GalleryItem, 'id' | 'createdAt'>) => {
    const uid = requireVerifiedUid();
    const id = makeId('img');
    const path = `users/${uid}/gallery/${id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'gallery', id), {
        userId: uid,
        prompt: item.prompt.slice(0, 2000),
        ...(item.enhancedPrompt ? { enhancedPrompt: item.enhancedPrompt.slice(0, 3000) } : {}),
        style: item.style.slice(0, 80),
        aspectRatio: item.aspectRatio.slice(0, 20),
        imageData: item.imageData.slice(0, 800000),
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  const deleteGalleryItem = async (id: string) => {
    const uid = requireVerifiedUid();
    const path = `users/${uid}/gallery/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'gallery', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, path);
    }
  };

  const saveStory = async (story: Omit<FarmanStoryRecord, 'id' | 'createdAt'>) => {
    const uid = requireVerifiedUid();
    const id = makeId('story');
    const path = `users/${uid}/stories/${id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'stories', id), {
        userId: uid,
        farmanId: story.farmanId.slice(0, 64),
        title: story.title.slice(0, 200),
        farmanUrdu: story.farmanUrdu.slice(0, 2000),
        farmanArabic: (story.farmanArabic || '').slice(0, 2000),
        fullStoryUrdu: story.fullStoryUrdu.slice(0, 5000),
        charactersSummary: story.charactersSummary.slice(0, 1500),
        bgmSuggestion: (story.bgmSuggestion || '').slice(0, 300),
        transitions: (story.transitions || '').slice(0, 500),
        scenes: story.scenes.slice(0, 3).map((s) => ({
          ...s,
          imageUrl: s.imageUrl ? s.imageUrl.slice(0, 220000) : '',
        })),
        createdAt: serverTimestamp(),
      });
      return id;
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  const deleteStory = async (id: string) => {
    const uid = requireVerifiedUid();
    const path = `users/${uid}/stories/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'stories', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, path);
    }
  };

  const saveRecording = async (rec: Omit<VoiceRecordingRecord, 'id' | 'createdAt'>) => {
    const uid = requireVerifiedUid();
    const id = makeId('rec');
    const path = `users/${uid}/recordings/${id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'recordings', id), {
        userId: uid,
        title: rec.title.slice(0, 200),
        ...(rec.storyId ? { storyId: rec.storyId.slice(0, 64) } : {}),
        language: rec.language.slice(0, 20),
        durationSec: Math.max(0, Number(rec.durationSec) || 0),
        audioData: rec.audioData.slice(0, 800000),
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  const deleteRecording = async (id: string) => {
    const uid = requireVerifiedUid();
    const path = `users/${uid}/recordings/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'recordings', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, path);
    }
  };

  const recordGameResult = async (gameId: 'bike' | 'airplane' | 'car', score: number) => {
    if (!user || !user.emailVerified) return;
    const uid = user.uid;
    const current = gameScores[gameId];
    const nextHigh = Math.max(current.highScore, Math.floor(score));
    const nextPlayed = current.gamesPlayed + 1;
    const path = `users/${uid}/gameScores/${gameId}`;
    try {
      await setDoc(doc(db, 'users', uid, 'gameScores', gameId), {
        userId: uid,
        gameId,
        highScore: nextHigh,
        gamesPlayed: nextPlayed,
        updatedAt: serverTimestamp(),
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, path);
    }
  };

  const addTransaction = async (tx: Omit<ShopTransaction, 'id' | 'createdAt'>) => {
    const uid = requireVerifiedUid();
    const id = makeId('tx');
    const path = `users/${uid}/transactions/${id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'transactions', id), {
        userId: uid,
        type: tx.type,
        date: tx.date.slice(0, 20),
        description: tx.description.slice(0, 300),
        amount: Math.max(0.01, Number(tx.amount) || 0),
        paymentMethod: tx.paymentMethod,
        category: tx.category.slice(0, 64),
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  const deleteTransaction = async (id: string) => {
    const uid = requireVerifiedUid();
    const path = `users/${uid}/transactions/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'transactions', id));
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, path);
    }
  };

  const addCustomer = async (name: string, phone: string, previousBalance: number) => {
    const uid = requireVerifiedUid();
    const id = makeId('cust');
    const path = `users/${uid}/customers/${id}`;
    const prev = Math.max(0, Number(previousBalance) || 0);
    try {
      await setDoc(doc(db, 'users', uid, 'customers', id), {
        userId: uid,
        name: name.trim().slice(0, 120),
        phone: phone.trim().slice(0, 30),
        previousBalance: prev,
        totalBilled: prev,
        totalPaid: 0,
        remainingBalance: prev,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return id;
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  const recomputeCustomerBalance = async (uid: string, customerId: string, prevBalance: number) => {
    const entriesSnap = await getDocs(
      query(collection(db, 'users', uid, 'customers', customerId, 'entries'), where('userId', '==', uid))
    );
    let billed = prevBalance;
    let paid = 0;
    entriesSnap.docs.forEach((d) => {
      const data = d.data() as KhataEntry;
      billed += Number(data.totalBill) || 0;
      paid += Number(data.amountPaid) || 0;
    });
    const remaining = billed - paid;
    await updateDoc(doc(db, 'users', uid, 'customers', customerId), {
      totalBilled: billed,
      totalPaid: paid,
      remainingBalance: remaining,
      updatedAt: serverTimestamp(),
    });
  };

  const addKhataEntry = async (
    customerId: string,
    entry: Omit<KhataEntry, 'id' | 'customerId' | 'createdAt'>
  ) => {
    const uid = requireVerifiedUid();
    const id = makeId('kentry');
    const path = `users/${uid}/customers/${customerId}/entries/${id}`;
    const cust = customers.find((c) => c.id === customerId);
    try {
      await setDoc(doc(db, 'users', uid, 'customers', customerId, 'entries', id), {
        userId: uid,
        customerId,
        entryType: entry.entryType,
        itemDescription: entry.itemDescription.slice(0, 300),
        totalBill: Math.max(0, Number(entry.totalBill) || 0),
        amountPaid: Math.max(0, Number(entry.amountPaid) || 0),
        date: entry.date.slice(0, 20),
        createdAt: serverTimestamp(),
      });
      await recomputeCustomerBalance(uid, customerId, cust?.previousBalance ?? 0);
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  const updateKhataEntry = async (
    customerId: string,
    entryId: string,
    updated: Omit<KhataEntry, 'id' | 'customerId' | 'createdAt'>
  ) => {
    const uid = requireVerifiedUid();
    const path = `users/${uid}/customers/${customerId}/entries/${entryId}`;
    const cust = customers.find((c) => c.id === customerId);
    try {
      await updateDoc(doc(db, 'users', uid, 'customers', customerId, 'entries', entryId), {
        entryType: updated.entryType,
        itemDescription: updated.itemDescription.slice(0, 300),
        totalBill: Math.max(0, Number(updated.totalBill) || 0),
        amountPaid: Math.max(0, Number(updated.amountPaid) || 0),
        date: updated.date.slice(0, 20),
      });
      await recomputeCustomerBalance(uid, customerId, cust?.previousBalance ?? 0);
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, path);
    }
  };

  const deleteKhataEntry = async (customerId: string, entryId: string) => {
    const uid = requireVerifiedUid();
    const path = `users/${uid}/customers/${customerId}/entries/${entryId}`;
    const cust = customers.find((c) => c.id === customerId);
    try {
      await deleteDoc(doc(db, 'users', uid, 'customers', customerId, 'entries', entryId));
      await recomputeCustomerBalance(uid, customerId, cust?.previousBalance ?? 0);
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, path);
    }
  };

  const savePromptSet = async (set: Omit<PromptSetRecord, 'id' | 'createdAt'>) => {
    const uid = requireVerifiedUid();
    const id = makeId('pset');
    const path = `users/${uid}/promptSets/${id}`;
    try {
      await setDoc(doc(db, 'users', uid, 'promptSets', id), {
        userId: uid,
        mode: set.mode,
        topic: set.topic.slice(0, 200),
        ...(set.summary ? { summary: set.summary.slice(0, 2000) } : {}),
        style: set.style.slice(0, 80),
        aspectRatio: set.aspectRatio.slice(0, 20),
        promptCount: Number(set.promptCount) || 1,
        resultJson: set.resultJson.slice(0, 40000),
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      handleFirestoreError(e, OperationType.CREATE, path);
    }
  };

  const exportBackupJson = () => {
    return JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'ALI AI STUDIO',
        profile,
        usedFarmans,
        customFarmans,
        transactions,
        customers,
        stories,
        promptSets,
        gameScores,
      },
      null,
      2
    );
  };

  const restoreBackupJson = async (raw: string) => {
    const uid = requireVerifiedUid();
    const data = JSON.parse(raw);
    if (data.profile) {
      await updateProfileSettings({
        language: data.profile.language || 'en',
        soundEnabled: data.profile.soundEnabled ?? true,
        introEnabled: data.profile.introEnabled ?? true,
        openingCash: Number(data.profile.openingCash) || 0,
      });
    }
    if (Array.isArray(data.customFarmans)) {
      for (const cf of data.customFarmans.slice(0, 100)) {
        if (cf.title && cf.urdu) {
          await addCustomFarman({
            title: String(cf.title),
            category: String(cf.category || 'Custom'),
            urdu: String(cf.urdu),
            arabic: cf.arabic ? String(cf.arabic) : '',
            english: cf.english ? String(cf.english) : '',
            source: cf.source ? String(cf.source) : 'Restored Custom Farman',
          });
        }
      }
    }
    if (Array.isArray(data.transactions)) {
      for (const tx of data.transactions.slice(0, 200)) {
        if (tx.description && tx.amount > 0) {
          await addTransaction({
            type: tx.type === 'expense' ? 'expense' : 'earning',
            date: tx.date || new Date().toISOString().slice(0, 10),
            description: String(tx.description),
            amount: Number(tx.amount),
            paymentMethod: tx.paymentMethod || 'Cash',
            category: tx.category || 'General',
          });
        }
      }
    }
    if (Array.isArray(data.usedFarmans)) {
      for (const uf of data.usedFarmans.slice(0, 300)) {
        if (uf.farmanId && uf.title) {
          await markFarmanUsed(uf.farmanId, uf.title, uf.category || 'Sabar');
        }
      }
    }
    void uid;
  };

  return (
    <StudioContext.Provider
      value={{
        user,
        authReady,
        profile,
        usedFarmans,
        customFarmans,
        gallery,
        stories,
        recordings,
        gameScores,
        transactions,
        customers,
        promptSets,
        authModalOpen,
        setAuthModalOpen,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        logout,
        updateProfileSettings,
        markFarmanUsed,
        resetUsedFarmans,
        addCustomFarman,
        deleteCustomFarman,
        saveGalleryItem,
        deleteGalleryItem,
        saveStory,
        deleteStory,
        saveRecording,
        deleteRecording,
        recordGameResult,
        addTransaction,
        deleteTransaction,
        addCustomer,
        addKhataEntry,
        updateKhataEntry,
        deleteKhataEntry,
        savePromptSet,
        exportBackupJson,
        restoreBackupJson,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
};

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error('useStudio must be used inside StudioProvider');
  return ctx;
}
