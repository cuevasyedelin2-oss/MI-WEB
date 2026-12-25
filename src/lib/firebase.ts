import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { getRankByQuestions } from '../data/ranks';
import type { LeaderboardEntryView, RankTier, UserProfile } from '../types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

const VALID_GROUPS = new Set<RankTier['group']>([
  'Inicial',
  'Técnico',
  'Comunidad',
  'Avanzado',
  'Élite',
  'Legendario',
]);

function sanitizeDisplayName(rawName: string | null | undefined, fallback?: string | null): string {
  const candidate = (rawName || fallback || 'Estudiante').replace(/\s+/g, ' ').trim();
  const sliced = candidate.slice(0, 32).trim();
  return sliced.length >= 2 ? sliced : 'Estudiante';
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function formatUpdatedAt(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    try {
      return (value as Timestamp).toDate().toISOString();
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function signInWithGoogleForRanking(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutFromRanking(): Promise<void> {
  await signOut(auth);
}

export async function fetchLeaderboardTopEntries(): Promise<LeaderboardEntryView[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('rankLevel', '>=', 1),
      where('rankLevel', '<=', 50),
      orderBy('rankLevel', 'desc'),
      limit(50),
    );
    const snapshot = await getDocs(q);
    const entries: LeaderboardEntryView[] = [];
    snapshot.forEach((docSnap) => {
      const d = docSnap.data();
      const totalQuestionsAnswered = Number(d.totalQuestionsAnswered) || 0;
      const totalCorrectAnswers = Math.min(
        totalQuestionsAnswered,
        Math.max(0, Number(d.totalCorrectAnswers) || 0),
      );
      const rankLevel = clampInt(Number(d.rankLevel) || 1, 1, 50);
      const rankGroup: RankTier['group'] = VALID_GROUPS.has(d.rankGroup)
        ? d.rankGroup
        : 'Inicial';
      entries.push({
        userId: String(d.userId || docSnap.id),
        displayName: String(d.displayName || 'Estudiante'),
        rankLevel,
        rankName: String(d.rankName || getRankByQuestions(totalQuestionsAnswered).name),
        rankGroup,
        totalQuestionsAnswered,
        totalCorrectAnswers,
        streakDays: clampInt(Number(d.streakDays) || 1, 1, 10000),
        updatedAtIso: formatUpdatedAt(d.updatedAt),
      });
    });

    entries.sort((a, b) => {
      if (b.rankLevel !== a.rankLevel) return b.rankLevel - a.rankLevel;
      if (b.totalQuestionsAnswered !== a.totalQuestionsAnswered) {
        return b.totalQuestionsAnswered - a.totalQuestionsAnswered;
      }
      if (b.totalCorrectAnswers !== a.totalCorrectAnswers) {
        return b.totalCorrectAnswers - a.totalCorrectAnswers;
      }
      if (b.streakDays !== a.streakDays) return b.streakDays - a.streakDays;
      return a.displayName.localeCompare(b.displayName, 'es');
    });

    return entries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncUserLeaderboardEntry(
  user: User,
  profile: UserProfile,
): Promise<LeaderboardEntryView> {
  if (!user.emailVerified) {
    throw new Error('Tu cuenta de Google debe tener el correo verificado para aparecer en el ranking.');
  }
  const path = `leaderboard/${user.uid}`;
  const docRef = doc(db, 'leaderboard', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const localQuestions = clampInt(profile.totalQuestionsAnswered, 0, 100000);
  const localCorrect = clampInt(profile.totalCorrectAnswers, 0, localQuestions);
  const localStreak = clampInt(profile.streakDays || 1, 1, 10000);

  let mergedQuestions = localQuestions;
  let mergedCorrect = localCorrect;
  let mergedStreak = localStreak;

  if (existingSnap.exists()) {
    const existingData = existingSnap.data();
    const remoteQuestions = clampInt(Number(existingData.totalQuestionsAnswered) || 0, 0, 100000);
    const remoteCorrect = clampInt(Number(existingData.totalCorrectAnswers) || 0, 0, remoteQuestions);
    const remoteStreak = clampInt(Number(existingData.streakDays) || 1, 1, 10000);

    if (remoteQuestions > localQuestions) {
      mergedQuestions = remoteQuestions;
      mergedCorrect = Math.min(mergedQuestions, Math.max(localCorrect, remoteCorrect));
    } else {
      mergedCorrect = Math.min(mergedQuestions, Math.max(localCorrect, remoteCorrect));
    }
    mergedStreak = Math.max(localStreak, remoteStreak);
  }

  const computedRank = getRankByQuestions(mergedQuestions);
  const displayName = sanitizeDisplayName(profile.name, user.displayName);

  const mutableFields = {
    displayName,
    rankLevel: computedRank.level,
    rankName: computedRank.name.slice(0, 40),
    rankGroup: computedRank.group,
    totalQuestionsAnswered: mergedQuestions,
    totalCorrectAnswers: mergedCorrect,
    streakDays: mergedStreak,
    updatedAt: serverTimestamp(),
  };

  if (existingSnap.exists()) {
    try {
      await updateDoc(docRef, mutableFields);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    try {
      await setDoc(docRef, {
        userId: user.uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  return {
    userId: user.uid,
    displayName,
    rankLevel: computedRank.level,
    rankName: computedRank.name,
    rankGroup: computedRank.group,
    totalQuestionsAnswered: mergedQuestions,
    totalCorrectAnswers: mergedCorrect,
    streakDays: mergedStreak,
    updatedAtIso: new Date().toISOString(),
  };
}

export async function removeUserLeaderboardEntry(user: User): Promise<void> {
  const path = `leaderboard/${user.uid}`;
  try {
    await deleteDoc(doc(db, 'leaderboard', user.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
