import { initializeApp } from 'firebase/app';
import { getAuth, User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { CameraMode, SimulationState } from './scene/types';
import { AtmospherePresetId } from './services/liveWeather';
import { buildSimulationSnapshot } from './simulation/stationSimulation';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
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

const VALID_ATMO_PRESETS: readonly AtmospherePresetId[] = [
  'auto',
  'day',
  'night',
  'cloudy',
  'fog',
  'night_fog',
  'rain',
  'storm',
  'dust',
];

function stripUndefinedDeep(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null || typeof value === 'boolean' || typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out;
  }
  return null;
}

export interface CloudStationSnapshotPayload {
  stateData: Record<string, unknown>;
  cameraMode: CameraMode;
  atmoPreset: AtmospherePresetId;
  dockOpen: boolean;
  selectionEnabled: boolean;
  label: string;
  updatedAtMs: number | null;
}

const LATEST_SAVE_DOC_ID = 'latest';

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.emailVerified || !user.email) return;
  const path = `users/${user.uid}`;
  const profileRef = doc(db, 'users', user.uid);
  const safeDisplayName = (user.displayName || user.email.split('@')[0] || 'Operator').slice(0, 80);
  try {
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      await setDoc(profileRef, {
        uid: user.uid,
        email: user.email.slice(0, 254),
        displayName: safeDisplayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveStationSnapshotToCloud(
  user: User,
  sim: SimulationState,
  prefs: {
    cameraMode: CameraMode;
    atmoPreset: AtmospherePresetId;
    dockOpen: boolean;
    selectionEnabled: boolean;
    label?: string;
  },
): Promise<{ updatedAtMs: number }> {
  if (!user.emailVerified) {
    throw new Error('EMAIL_NOT_VERIFIED');
  }
  await ensureUserProfile(user);

  const path = `users/${user.uid}/saves/${LATEST_SAVE_DOC_ID}`;
  const saveRef = doc(db, 'users', user.uid, 'saves', LATEST_SAVE_DOC_ID);
  const cleanedState = stripUndefinedDeep(buildSimulationSnapshot(sim)) as Record<string, unknown>;
  const safeLabel = (prefs.label?.trim() || 'الحالة الأخيرة للمحطة').slice(0, 80);
  const safeCameraMode: CameraMode =
    prefs.cameraMode === 'buttons' ? 'buttons' : 'orbit';
  const safeAtmo: AtmospherePresetId = VALID_ATMO_PRESETS.includes(prefs.atmoPreset)
    ? prefs.atmoPreset
    : 'auto';

  try {
    const existing = await getDoc(saveRef);
    if (!existing.exists()) {
      await setDoc(saveRef, {
        ownerId: user.uid,
        schemaVersion: 1,
        label: safeLabel,
        stateData: cleanedState,
        cameraMode: safeCameraMode,
        atmoPreset: safeAtmo,
        dockOpen: Boolean(prefs.dockOpen),
        selectionEnabled: Boolean(prefs.selectionEnabled),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(saveRef, {
        label: safeLabel,
        stateData: cleanedState,
        cameraMode: safeCameraMode,
        atmoPreset: safeAtmo,
        dockOpen: Boolean(prefs.dockOpen),
        selectionEnabled: Boolean(prefs.selectionEnabled),
        updatedAt: serverTimestamp(),
      });
    }
    return { updatedAtMs: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadStationSnapshotFromCloud(
  user: User,
): Promise<CloudStationSnapshotPayload | null> {
  if (!user.emailVerified) return null;
  const path = `users/${user.uid}/saves/${LATEST_SAVE_DOC_ID}`;
  const saveRef = doc(db, 'users', user.uid, 'saves', LATEST_SAVE_DOC_ID);
  try {
    const snap = await getDoc(saveRef);
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    const updatedAt = data.updatedAt;
    const updatedAtMs =
      updatedAt instanceof Timestamp
        ? updatedAt.toMillis()
        : null;
    const rawAtmo = data.atmoPreset;
    const atmoPreset: AtmospherePresetId =
      typeof rawAtmo === 'string' && VALID_ATMO_PRESETS.includes(rawAtmo as AtmospherePresetId)
        ? (rawAtmo as AtmospherePresetId)
        : 'auto';
    const cameraMode: CameraMode =
      data.cameraMode === 'buttons' ? 'buttons' : 'orbit';
    const stateData =
      data.stateData && typeof data.stateData === 'object'
        ? (data.stateData as Record<string, unknown>)
        : {};
    return {
      stateData,
      cameraMode,
      atmoPreset,
      dockOpen: typeof data.dockOpen === 'boolean' ? data.dockOpen : false,
      selectionEnabled:
        typeof data.selectionEnabled === 'boolean' ? data.selectionEnabled : true,
      label: typeof data.label === 'string' ? data.label : 'الحالة الأخيرة للمحطة',
      updatedAtMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function deleteStationSnapshotFromCloud(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}/saves/${LATEST_SAVE_DOC_ID}`;
  const saveRef = doc(db, 'users', user.uid, 'saves', LATEST_SAVE_DOC_ID);
  try {
    await deleteDoc(saveRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
