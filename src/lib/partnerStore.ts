import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ATTRIBUTE_KEYS,
  AttributeKey,
  AvatarId,
  getLevelProgress,
  getRankFromXp,
  Goal,
  HunterRank,
  normalizeAvatarId,
  TaskDifficulty,
} from './systemEngine';
import { CloudHunterProfile, sanitizePartnerTaskBank } from './cloudStore';
import { HabitScheduleMode, HabitTimeOfDay } from './habits';
import {
  isBuiltInShift,
  normalizeRotaSettings,
  PaintedShiftType,
  SHIFT_ENTRY_ID_REGEX,
  ShiftRotaState,
} from './shiftRotaEngine';

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
const INVITE_CODE_REGEX = /^[A-HJ-NP-Z2-9]{6}$/;

export interface PartnerInviteDoc {
  code: string;
  creatorUid: string;
  creatorName: string;
  creatorRank: HunterRank;
  creatorLevel: number;
  creatorAvatarId?: AvatarId;
  creatorStreak?: number;
  status: 'pending' | 'claimed' | 'revoked';
  claimedByUid?: string;
  partnershipId?: string;
  expiresAt: number;
}

export interface PartnerMemberSnapshot {
  displayName: string;
  rank: HunterRank;
  level: number;
  avatarId: AvatarId;
  currentStreak: number;
  inPenaltyDimension: boolean;
  penaltyExpiresAt: number | null;
}

export interface LivePenaltyTaskPayload {
  task: string;
  assignedByUid: string;
  assignedAt: number;
}

export interface PartnershipDoc {
  id: string;
  memberUids: [string, string];
  status: 'active' | 'ended';
  members: Record<string, PartnerMemberSnapshot>;
  penaltyBankFor: Record<string, string[]>;
  livePenaltyTaskFor: Record<string, LivePenaltyTaskPayload | null>;
  inviteCode?: string;
}

export type SharedItemKind =
  | 'shared_quest'
  | 'assigned_quest'
  | 'shared_goal'
  | 'shared_habit';

export interface SharedItemMemberProgress {
  completed?: boolean;
  completedAt?: string;
  completedDates?: string[];
  completedUnits?: number;
}

export interface SharedPartnerItem {
  id: string;
  partnershipId: string;
  memberUids: [string, string];
  kind: SharedItemKind;
  createdByUid: string;
  assigneeUid?: string;
  title: string;
  difficulty: TaskDifficulty;
  primaryStat?: AttributeKey;
  scheduledDate?: string;
  category?: Goal['category'];
  targetDays?: number;
  targetUnits?: number;
  unitLabel?: string;
  scheduleMode?: HabitScheduleMode;
  customDays?: number[];
  timeOfDay?: HabitTimeOfDay;
  memberProgress: Record<string, SharedItemMemberProgress>;
  createdAt: string;
}

export function normalizeInviteCodeInput(raw: string): string {
  return raw.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 6);
}

function generateRandomInviteCode(): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += INVITE_ALPHABET[Math.floor(Math.random() * INVITE_ALPHABET.length)];
  }
  return out;
}

export function buildMemberSnapshotFromProfile(
  profile: CloudHunterProfile
): PartnerMemberSnapshot {
  const level = getLevelProgress(profile.totalXp).level;
  const rank = getRankFromXp(profile.totalXp).rank;
  const inPenaltyDimension = profile.penalty?.mode === 'dimension';
  return {
    displayName: (profile.displayName || 'Hunter').trim().slice(0, 80) || 'Hunter',
    rank,
    level,
    avatarId: normalizeAvatarId(profile.avatarId),
    currentStreak: Math.max(0, profile.currentStreak || 0),
    inPenaltyDimension,
    penaltyExpiresAt:
      inPenaltyDimension && typeof profile.penalty?.dimensionExpiresAt === 'number'
        ? profile.penalty.dimensionExpiresAt
        : null,
  };
}

function sanitizeRotaEntriesForSnapshot(
  entries: Record<string, PaintedShiftType>
): Record<string, PaintedShiftType> {
  // Keep up to 220 recent/upcoming date keys centered around current date
  const validKeys = Object.keys(entries)
    .filter((k) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) return false;
      const v = entries[k];
      return typeof v === 'string' && (isBuiltInShift(v) || SHIFT_ENTRY_ID_REGEX.test(v));
    })
    .sort();
  const sliced = validKeys.length > 220 ? validKeys.slice(-220) : validKeys;
  const out: Record<string, PaintedShiftType> = {};
  for (const k of sliced) {
    out[k] = entries[k];
  }
  return out;
}

function makePartnerItemId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
}

export async function generatePartnerInvite(
  uid: string,
  profile: CloudHunterProfile,
  previousCode?: string | null
): Promise<PartnerInviteDoc> {
  if (previousCode && INVITE_CODE_REGEX.test(previousCode)) {
    try {
      await revokePartnerInvite(previousCode);
    } catch {
      // Ignore if already claimed/expired
    }
  }

  const snap = buildMemberSnapshotFromProfile(profile);
  const expiresAt = Date.now() + INVITE_TTL_MS;

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRandomInviteCode();
    const ref = doc(db, 'partnerInvites', code);
    const existing = await getDoc(ref);
    if (existing.exists()) continue;

    const path = `partnerInvites/${code}`;
    try {
      await setDoc(ref, {
        code,
        creatorUid: uid,
        creatorName: snap.displayName,
        creatorRank: snap.rank,
        creatorLevel: snap.level,
        creatorAvatarId: snap.avatarId,
        creatorStreak: snap.currentStreak,
        status: 'pending',
        expiresAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        code,
        creatorUid: uid,
        creatorName: snap.displayName,
        creatorRank: snap.rank,
        creatorLevel: snap.level,
        creatorAvatarId: snap.avatarId,
        creatorStreak: snap.currentStreak,
        status: 'pending',
        expiresAt,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  throw new Error('Could not generate a unique pairing code. Please try again.');
}

export async function revokePartnerInvite(code: string): Promise<void> {
  const clean = normalizeInviteCodeInput(code);
  if (!INVITE_CODE_REGEX.test(clean)) return;
  const path = `partnerInvites/${clean}`;
  try {
    const ref = doc(db, 'partnerInvites', clean);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    if (snap.data()?.status === 'pending') {
      await updateDoc(ref, {
        status: 'revoked',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimPartnerInvite(
  rawCode: string,
  claimerUid: string,
  claimerProfile: CloudHunterProfile,
  claimerRota: ShiftRotaState
): Promise<string> {
  const code = normalizeInviteCodeInput(rawCode);
  if (!INVITE_CODE_REGEX.test(code)) {
    throw new Error('Enter a valid 6-character pairing code.');
  }

  const inviteRef = doc(db, 'partnerInvites', code);
  let inviteSnap;
  try {
    inviteSnap = await getDoc(inviteRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `partnerInvites/${code}`);
  }

  if (!inviteSnap || !inviteSnap.exists()) {
    throw new Error('Pairing code not found. Double-check the 6 characters.');
  }

  const data = inviteSnap.data();
  if (data.status !== 'pending') {
    throw new Error('This pairing code has already been used or revoked.');
  }
  if (typeof data.expiresAt === 'number' && Date.now() > data.expiresAt) {
    throw new Error('This pairing code has expired. Ask your partner for a new code.');
  }
  if (data.creatorUid === claimerUid) {
    throw new Error('You cannot pair with your own invite code.');
  }

  const creatorUid = String(data.creatorUid);
  const partnershipId = makePartnerItemId('pair');
  const claimerMember = buildMemberSnapshotFromProfile(claimerProfile);
  const creatorMember: PartnerMemberSnapshot = {
    displayName: String(data.creatorName || 'Partner').slice(0, 80),
    rank: (['E', 'D', 'C', 'B', 'A', 'S', 'SS'].includes(String(data.creatorRank))
      ? data.creatorRank
      : 'E') as HunterRank,
    level: Math.max(1, Number(data.creatorLevel || 1)),
    avatarId: normalizeAvatarId(data.creatorAvatarId ? String(data.creatorAvatarId) : undefined),
    currentStreak: Math.max(0, Number(data.creatorStreak || 0)),
    inPenaltyDimension: false,
    penaltyExpiresAt: null,
  };

  const partnershipRef = doc(db, 'partnerships', partnershipId);
  const claimerRotaRef = doc(db, 'partnerships', partnershipId, 'rotaSnapshots', claimerUid);

  try {
    const batch = writeBatch(db);
    batch.set(partnershipRef, {
      id: partnershipId,
      memberUids: [creatorUid, claimerUid],
      status: 'active',
      inviteCode: code,
      members: {
        [creatorUid]: creatorMember,
        [claimerUid]: claimerMember,
      },
      penaltyBankFor: {
        [creatorUid]: [],
        [claimerUid]: [],
      },
      livePenaltyTaskFor: {
        [creatorUid]: null,
        [claimerUid]: null,
      },
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(inviteRef, {
      status: 'claimed',
      claimedByUid: claimerUid,
      partnershipId,
      updatedAt: serverTimestamp(),
    });
    batch.set(claimerRotaRef, {
      uid: claimerUid,
      entries: sanitizeRotaEntriesForSnapshot(claimerRota.entries),
      settings: normalizeRotaSettings(claimerRota.settings),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return partnershipId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `partnerships/${partnershipId}`);
  }
}

export function subscribeActivePartnership(
  uid: string,
  callbacks: {
    onPartnership: (partnership: PartnershipDoc | null) => void;
    onSharedItems: (items: SharedPartnerItem[]) => void;
    onPartnerRota: (rota: ShiftRotaState | null) => void;
  }
): () => void {
  let unsubShared: (() => void) | null = null;
  let unsubRota: (() => void) | null = null;
  let currentSubKey: string | null = null;

  const cleanupChildren = () => {
    if (unsubShared) {
      unsubShared();
      unsubShared = null;
    }
    if (unsubRota) {
      unsubRota();
      unsubRota = null;
    }
    currentSubKey = null;
  };

  const partnershipsQuery = query(
    collection(db, 'partnerships'),
    where('memberUids', 'array-contains', uid),
    where('status', '==', 'active'),
    limit(1)
  );

  const unsubRoot = onSnapshot(
    partnershipsQuery,
    (snap) => {
      if (snap.empty) {
        cleanupChildren();
        callbacks.onPartnership(null);
        callbacks.onSharedItems([]);
        callbacks.onPartnerRota(null);
        return;
      }

      const docSnap = snap.docs[0];
      const d = docSnap.data();
      const memberUids = (Array.isArray(d.memberUids) ? d.memberUids.slice(0, 2) : []) as [
        string,
        string,
      ];
      if (memberUids.length !== 2) {
        cleanupChildren();
        callbacks.onPartnership(null);
        return;
      }

      const partnership: PartnershipDoc = {
        id: docSnap.id,
        memberUids,
        status: d.status === 'ended' ? 'ended' : 'active',
        members: (d.members ?? {}) as Record<string, PartnerMemberSnapshot>,
        penaltyBankFor: (d.penaltyBankFor ?? {}) as Record<string, string[]>,
        livePenaltyTaskFor: (d.livePenaltyTaskFor ?? {}) as Record<
          string,
          LivePenaltyTaskPayload | null
        >,
        inviteCode: typeof d.inviteCode === 'string' ? d.inviteCode : undefined,
      };

      callbacks.onPartnership(partnership);

      const partnerUid = memberUids.find((m) => m !== uid) ?? '';
      const subKey = `${docSnap.id}:${partnerUid}`;
      if (currentSubKey !== subKey && partnerUid) {
        cleanupChildren();
        currentSubKey = subKey;

        const sharedPath = `partnerships/${docSnap.id}/sharedItems`;
        unsubShared = onSnapshot(
          query(
            collection(db, 'partnerships', docSnap.id, 'sharedItems'),
            where('memberUids', 'array-contains', uid)
          ),
          (itemsSnap) => {
            const items: SharedPartnerItem[] = itemsSnap.docs.map((itemDoc) => {
              const x = itemDoc.data();
              return {
                id: itemDoc.id,
                partnershipId: docSnap.id,
                memberUids,
                kind: x.kind as SharedItemKind,
                createdByUid: String(x.createdByUid ?? ''),
                assigneeUid: typeof x.assigneeUid === 'string' ? x.assigneeUid : undefined,
                title: String(x.title ?? ''),
                difficulty: (['E', 'D', 'C', 'B', 'A', 'S'].includes(String(x.difficulty))
                  ? x.difficulty
                  : 'D') as TaskDifficulty,
                primaryStat:
                  x.primaryStat && ATTRIBUTE_KEYS.includes(x.primaryStat as AttributeKey)
                    ? (x.primaryStat as AttributeKey)
                    : undefined,
                scheduledDate:
                  typeof x.scheduledDate === 'string' ? x.scheduledDate : undefined,
                category: typeof x.category === 'string' ? (x.category as Goal['category']) : undefined,
                targetDays: typeof x.targetDays === 'number' ? x.targetDays : undefined,
                targetUnits: typeof x.targetUnits === 'number' ? x.targetUnits : undefined,
                unitLabel: typeof x.unitLabel === 'string' ? x.unitLabel : undefined,
                scheduleMode:
                  typeof x.scheduleMode === 'string'
                    ? (x.scheduleMode as HabitScheduleMode)
                    : undefined,
                customDays: Array.isArray(x.customDays) ? x.customDays.map(Number) : undefined,
                timeOfDay:
                  typeof x.timeOfDay === 'string'
                    ? (x.timeOfDay as HabitTimeOfDay)
                    : undefined,
                memberProgress: (x.memberProgress ?? {}) as Record<
                  string,
                  SharedItemMemberProgress
                >,
                createdAt:
                  x.createdAt?.toDate?.()?.toISOString?.() ?? new Date().toISOString(),
              };
            });
            callbacks.onSharedItems(items);
          },
          (error) => handleFirestoreError(error, OperationType.LIST, sharedPath)
        );

        const rotaPath = `partnerships/${docSnap.id}/rotaSnapshots/${partnerUid}`;
        unsubRota = onSnapshot(
          doc(db, 'partnerships', docSnap.id, 'rotaSnapshots', partnerUid),
          (rotaSnap) => {
            if (!rotaSnap.exists()) {
              callbacks.onPartnerRota(null);
              return;
            }
            const r = rotaSnap.data();
            const entries: Record<string, PaintedShiftType> = {};
            if (r.entries && typeof r.entries === 'object') {
              for (const [k, v] of Object.entries(r.entries as Record<string, unknown>)) {
                if (
                  /^\d{4}-\d{2}-\d{2}$/.test(k) &&
                  typeof v === 'string' &&
                  (isBuiltInShift(v) || SHIFT_ENTRY_ID_REGEX.test(v))
                ) {
                  entries[k] = v;
                }
              }
            }
            callbacks.onPartnerRota({
              entries,
              settings: normalizeRotaSettings(r.settings),
            });
          },
          (error) => handleFirestoreError(error, OperationType.GET, rotaPath)
        );
      }
    },
    (error) => handleFirestoreError(error, OperationType.LIST, 'partnerships')
  );

  return () => {
    cleanupChildren();
    unsubRoot();
  };
}

export async function syncOwnPartnerMemberSnapshot(
  partnershipId: string,
  uid: string,
  profile: CloudHunterProfile
): Promise<void> {
  const path = `partnerships/${partnershipId}`;
  try {
    const snap = buildMemberSnapshotFromProfile(profile);
    await updateDoc(doc(db, 'partnerships', partnershipId), {
      [`members.${uid}`]: snap,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function syncOwnRotaSnapshot(
  partnershipId: string,
  uid: string,
  rota: ShiftRotaState
): Promise<void> {
  const path = `partnerships/${partnershipId}/rotaSnapshots/${uid}`;
  try {
    const ref = doc(db, 'partnerships', partnershipId, 'rotaSnapshots', uid);
    const existing = await getDoc(ref);
    const cleanEntries = sanitizeRotaEntriesForSnapshot(rota.entries);
    const cleanSettings = normalizeRotaSettings(rota.settings);
    if (existing.exists()) {
      await updateDoc(ref, {
        entries: cleanEntries,
        settings: cleanSettings,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid,
        entries: cleanEntries,
        settings: cleanSettings,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function endPartnership(partnershipId: string): Promise<void> {
  const path = `partnerships/${partnershipId}`;
  try {
    await updateDoc(doc(db, 'partnerships', partnershipId), {
      status: 'ended',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updatePartnerCuratedPenaltyBank(
  partnershipId: string,
  targetUid: string,
  tasks: string[]
): Promise<void> {
  const path = `partnerships/${partnershipId}`;
  try {
    await updateDoc(doc(db, 'partnerships', partnershipId), {
      [`penaltyBankFor.${targetUid}`]: sanitizePartnerTaskBank(tasks),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function sendPartnerLivePenaltyTask(
  partnershipId: string,
  targetUid: string,
  assignedByUid: string,
  taskText: string
): Promise<void> {
  const clean = taskText.trim().slice(0, 120);
  if (!clean) return;
  const path = `partnerships/${partnershipId}`;
  try {
    await updateDoc(doc(db, 'partnerships', partnershipId), {
      [`livePenaltyTaskFor.${targetUid}`]: {
        task: clean,
        assignedByUid,
        assignedAt: Date.now(),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearPartnerLivePenaltyTask(
  partnershipId: string,
  targetUid: string
): Promise<void> {
  const path = `partnerships/${partnershipId}`;
  try {
    await updateDoc(doc(db, 'partnerships', partnershipId), {
      [`livePenaltyTaskFor.${targetUid}`]: null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createSharedPartnerItem(
  partnership: PartnershipDoc,
  createdByUid: string,
  draft: {
    kind: SharedItemKind;
    title: string;
    difficulty: TaskDifficulty;
    primaryStat?: AttributeKey;
    assigneeUid?: string;
    scheduledDate?: string;
    category?: Goal['category'];
    targetDays?: number;
    targetUnits?: number;
    unitLabel?: string;
    scheduleMode?: HabitScheduleMode;
    customDays?: number[];
    timeOfDay?: HabitTimeOfDay;
  }
): Promise<string> {
  const itemId = makePartnerItemId('sh');
  const path = `partnerships/${partnership.id}/sharedItems/${itemId}`;
  const cleanTitle = draft.title.trim().slice(0, 160);
  if (!cleanTitle) {
    throw new Error('Enter a title.');
  }

  const initialProgress: Record<string, SharedItemMemberProgress> = {
    [partnership.memberUids[0]]: {
      completed: false,
      ...(draft.kind === 'shared_habit' ? { completedDates: [] } : {}),
      ...(draft.kind === 'shared_goal' ? { completedUnits: 0 } : {}),
    },
    [partnership.memberUids[1]]: {
      completed: false,
      ...(draft.kind === 'shared_habit' ? { completedDates: [] } : {}),
      ...(draft.kind === 'shared_goal' ? { completedUnits: 0 } : {}),
    },
  };

  const payload: Record<string, unknown> = {
    id: itemId,
    partnershipId: partnership.id,
    memberUids: partnership.memberUids,
    kind: draft.kind,
    createdByUid,
    title: cleanTitle,
    difficulty: draft.difficulty,
    memberProgress: initialProgress,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (draft.primaryStat && ATTRIBUTE_KEYS.includes(draft.primaryStat)) {
    payload.primaryStat = draft.primaryStat;
  }
  if (draft.assigneeUid) {
    payload.assigneeUid = draft.assigneeUid;
  }
  if (draft.scheduledDate && /^\d{4}-\d{2}-\d{2}$/.test(draft.scheduledDate)) {
    payload.scheduledDate = draft.scheduledDate;
  }
  if (draft.category) {
    payload.category = draft.category;
  }
  if (typeof draft.targetDays === 'number' && draft.targetDays >= 1) {
    payload.targetDays = Math.min(365, Math.max(1, Math.round(draft.targetDays)));
  }
  if (typeof draft.targetUnits === 'number' && draft.targetUnits > 0) {
    payload.targetUnits = Math.min(100000, Math.max(1, Math.round(draft.targetUnits * 100) / 100));
  }
  if (draft.unitLabel && draft.unitLabel.trim()) {
    payload.unitLabel = draft.unitLabel.trim().slice(0, 32);
  }
  if (draft.scheduleMode) {
    payload.scheduleMode = draft.scheduleMode;
  }
  if (Array.isArray(draft.customDays)) {
    payload.customDays = Array.from(
      new Set(draft.customDays.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6))
    ).slice(0, 7);
  }
  if (draft.timeOfDay) {
    payload.timeOfDay = draft.timeOfDay;
  }

  try {
    await setDoc(doc(db, 'partnerships', partnership.id, 'sharedItems', itemId), payload);
    return itemId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSharedItemMemberProgress(
  partnershipId: string,
  itemId: string,
  uid: string,
  nextProgress: SharedItemMemberProgress
): Promise<void> {
  const path = `partnerships/${partnershipId}/sharedItems/${itemId}`;
  const clean: SharedItemMemberProgress = {
    completed: Boolean(nextProgress.completed),
    ...(nextProgress.completedAt ? { completedAt: nextProgress.completedAt.slice(0, 40) } : {}),
    ...(Array.isArray(nextProgress.completedDates)
      ? {
          completedDates: Array.from(
            new Set(
              nextProgress.completedDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
            )
          )
            .sort()
            .slice(-60),
        }
      : {}),
    ...(typeof nextProgress.completedUnits === 'number' && Number.isFinite(nextProgress.completedUnits)
      ? { completedUnits: Math.max(0, Math.min(100000, Math.round(nextProgress.completedUnits * 100) / 100)) }
      : {}),
  };

  try {
    await updateDoc(doc(db, 'partnerships', partnershipId, 'sharedItems', itemId), {
      [`memberProgress.${uid}`]: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSharedPartnerItem(
  partnershipId: string,
  itemId: string
): Promise<void> {
  const path = `partnerships/${partnershipId}/sharedItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'partnerships', partnershipId, 'sharedItems', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
