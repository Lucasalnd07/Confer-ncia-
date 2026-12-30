import {
  collection,
  collectionGroup,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { LabelEntry, LabelFormInput } from '../types/label';
import { sanitizeLabelInput, sortLabelsByOrder } from '../utils/labelLogic';
import { db, handleFirestoreError, OperationType } from './firebase';

function docToLabelEntry(id: string, data: Record<string, unknown>): LabelEntry {
  const createdAt = data.createdAt as { toMillis?: () => number } | undefined;
  const updatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
  return {
    id,
    dateKey: String(data.dateKey ?? ''),
    orderIndex: Number(data.orderIndex ?? 1),
    cargaNumber: String(data.cargaNumber ?? ''),
    loja: String(data.loja ?? ''),
    setor: String(data.setor ?? ''),
    empresa: String(data.empresa ?? ''),
    labelTimestamp: String(data.labelTimestamp ?? ''),
    notes: String(data.notes ?? ''),
    hasLocalPhoto: Boolean(data.hasLocalPhoto),
    createdAtMs: createdAt?.toMillis ? createdAt.toMillis() : Date.now(),
    updatedAtMs: updatedAt?.toMillis ? updatedAt.toMillis() : Date.now(),
  };
}

export function subscribeUserLabelsForDate(
  uid: string,
  dateKey: string,
  onData: (labels: LabelEntry[]) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = `users/${uid}/labelDays/${dateKey}/labels`;
  const q = query(
    collection(db, path),
    where('ownerId', '==', uid),
    orderBy('orderIndex', 'asc'),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => docToLabelEntry(d.id, d.data()));
      onData(sortLabelsByOrder(items));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export function subscribeUserLabelDays(
  uid: string,
  onData: (days: Array<{ dateKey: string; totalLabels: number }>) => void,
  onError: (err: unknown) => void,
): Unsubscribe {
  const path = `users/${uid}/labelDays`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(120));
  return onSnapshot(
    q,
    (snapshot) => {
      const days = snapshot.docs
        .map((d) => ({
          dateKey: String(d.data().dateKey ?? d.id),
          totalLabels: Number(d.data().totalLabels ?? 0),
        }))
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
      onData(days);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped);
      }
    },
  );
}

export async function createLabelInFirestore(
  uid: string,
  labelId: string,
  input: LabelFormInput,
  currentDayCount: number,
  hasLocalPhoto: boolean,
  dayExists: boolean,
): Promise<void> {
  const cleaned = sanitizeLabelInput(input);
  const dayPath = `users/${uid}/labelDays/${cleaned.dateKey}`;
  const labelPath = `${dayPath}/labels/${labelId}`;

  try {
    const batch = writeBatch(db);
    const dayRef = doc(db, dayPath);
    const labelRef = doc(db, labelPath);

    if (!dayExists) {
      batch.set(dayRef, {
        ownerId: uid,
        dateKey: cleaned.dateKey,
        totalLabels: currentDayCount + 1,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(dayRef, {
        totalLabels: currentDayCount + 1,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(labelRef, {
      ownerId: uid,
      dateKey: cleaned.dateKey,
      orderIndex: currentDayCount + 1,
      cargaNumber: cleaned.cargaNumber,
      loja: cleaned.loja,
      setor: cleaned.setor,
      empresa: cleaned.empresa,
      labelTimestamp: cleaned.labelTimestamp,
      notes: cleaned.notes,
      hasLocalPhoto,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, labelPath);
  }
}

export async function updateLabelInFirestore(
  uid: string,
  labelId: string,
  input: LabelFormInput,
  orderIndex: number,
  hasLocalPhoto: boolean,
): Promise<void> {
  const cleaned = sanitizeLabelInput(input);
  const labelPath = `users/${uid}/labelDays/${cleaned.dateKey}/labels/${labelId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, labelPath), {
      cargaNumber: cleaned.cargaNumber,
      loja: cleaned.loja,
      setor: cleaned.setor,
      empresa: cleaned.empresa,
      labelTimestamp: cleaned.labelTimestamp,
      notes: cleaned.notes,
      hasLocalPhoto,
      orderIndex,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, labelPath);
  }
}

export async function saveOrderInFirestore(
  uid: string,
  dateKey: string,
  reordered: LabelEntry[],
): Promise<void> {
  const dayPath = `users/${uid}/labelDays/${dateKey}`;
  try {
    const batch = writeBatch(db);
    for (const item of reordered) {
      batch.update(doc(db, `${dayPath}/labels/${item.id}`), {
        orderIndex: item.orderIndex,
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, dayPath), {
      totalLabels: reordered.length,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, dayPath);
  }
}

export async function deleteLabelInFirestore(
  uid: string,
  dateKey: string,
  labelId: string,
  remainingOrdered: LabelEntry[],
): Promise<void> {
  const dayPath = `users/${uid}/labelDays/${dateKey}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, `${dayPath}/labels/${labelId}`));
    for (const item of remainingOrdered) {
      batch.update(doc(db, `${dayPath}/labels/${item.id}`), {
        orderIndex: item.orderIndex,
        updatedAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, dayPath), {
      totalLabels: remainingOrdered.length,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${dayPath}/labels/${labelId}`);
  }
}

export async function importLocalLabelsToFirestore(
  uid: string,
  localLabels: LabelEntry[],
): Promise<void> {
  if (localLabels.length === 0) return;

  // Group by dateKey
  const byDate = new Map<string, LabelEntry[]>();
  for (const label of localLabels) {
    const arr = byDate.get(label.dateKey) ?? [];
    arr.push(label);
    byDate.set(label.dateKey, arr);
  }

  for (const [dateKey, items] of byDate.entries()) {
    const existingSnap = await getDocs(
      query(
        collection(db, `users/${uid}/labelDays/${dateKey}/labels`),
        where('ownerId', '==', uid),
        limit(1),
      ),
    );
    if (!existingSnap.empty) {
      // Do not overwrite dates already stored in cloud
      continue;
    }

    const ordered = sortLabelsByOrder(items);
    const batch = writeBatch(db);
    const dayRef = doc(db, `users/${uid}/labelDays/${dateKey}`);
    batch.set(dayRef, {
      ownerId: uid,
      dateKey,
      totalLabels: ordered.length,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (let i = 0; i < ordered.length; i++) {
      const item = ordered[i];
      const safeId = item.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || `lbl_${i + 1}`;
      batch.set(doc(db, `users/${uid}/labelDays/${dateKey}/labels/${safeId}`), {
        ownerId: uid,
        dateKey,
        orderIndex: i + 1,
        cargaNumber: item.cargaNumber.slice(0, 40),
        loja: item.loja.slice(0, 80),
        setor: item.setor.slice(0, 80),
        empresa: item.empresa.slice(0, 100),
        labelTimestamp: item.labelTimestamp.slice(0, 40),
        notes: item.notes.slice(0, 240),
        hasLocalPhoto: Boolean(item.hasLocalPhoto),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
}

// Keep unused import suppressed cleanly if needed
void collectionGroup;
