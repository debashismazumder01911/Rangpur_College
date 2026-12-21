import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';
import { DEFAULT_SUBJECT_ROUTINES } from '../data/constants';

export interface RoutineRow {
  id: string;
  date: string;
  day: string;
  subject: string;
}

export const INITIAL_ROUTINE_ROWS: RoutineRow[] = Object.entries(DEFAULT_SUBJECT_ROUTINES).map(
  ([sub, info], idx) => ({
    id: String(idx + 1),
    date: info.date,
    day: info.day,
    subject: sub,
  })
);

const ROUTINE_STORAGE_KEY = 'exam_routine_schedule_v1';
const ROUTINE_DOC = 'exam_routine';
const SETTINGS_COLLECTION = 'system_settings';

export const normalizeRoutineList = (items: RoutineRow[]): { list: RoutineRow[]; hasChanges: boolean } => {
  let hasChanges = false;
  const seenIds = new Set<string>();

  const list = items.map((r, idx) => {
    let id = r.id ? String(r.id).trim() : '';
    if (!id || seenIds.has(id)) {
      id = `routine-row-${idx + 1}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      hasChanges = true;
    }
    seenIds.add(id);

    const s = r.subject ? r.subject.trim() : '';
    const isBiology2nd =
      s === 'জীববিজ্ঞান ২য় পত্র' ||
      s === 'জীববিজ্ঞান ২য় পত্র' ||
      (s.includes('জীববিজ্ঞান') && (s.includes('২') || s.includes('2nd')));

    if (isBiology2nd) {
      if (r.date === '১৮/০৫/২০২৪' || r.date === '18/05/2024') {
        hasChanges = true;
        return {
          ...r,
          id,
          subject: 'জীববিজ্ঞান ২য় পত্র',
          date: '১২/১০/২০২৬',
          day: 'সোমবার',
        };
      }
    } else if (s === 'জীববিজ্ঞান' && (r.date === '১৮/০৫/২০২৪' || r.date === '18/05/2024')) {
      hasChanges = true;
      return {
        ...r,
        id,
        date: '১২/১০/২০২৬',
        day: 'সোমবার',
      };
    }
    return {
      ...r,
      id,
    };
  });

  return { list, hasChanges };
};

export const getCachedRoutine = (): RoutineRow[] => {
  try {
    const cached = localStorage.getItem(ROUTINE_STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const { list, hasChanges } = normalizeRoutineList(parsed);
        if (hasChanges) {
          saveRoutineToCache(list);
        }
        return list;
      }
    }
  } catch (e) {
    console.error('Error reading cached routine:', e);
  }
  return INITIAL_ROUTINE_ROWS;
};

export const saveRoutineToCache = (routine: RoutineRow[]) => {
  try {
    localStorage.setItem(ROUTINE_STORAGE_KEY, JSON.stringify(routine));
  } catch (e) {
    console.error('Error saving routine to cache:', e);
  }
};

export const subscribeToRoutine = (onData: (routine: RoutineRow[]) => void) => {
  const docRef = doc(db, SETTINGS_COLLECTION, ROUTINE_DOC);

  return onSnapshot(
    docRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data && Array.isArray(data.items)) {
          const { list, hasChanges } = normalizeRoutineList(data.items);
          saveRoutineToCache(list);
          onData(list);
          if (hasChanges) {
            setDoc(docRef, {
              items: list,
              updatedAt: new Date().toISOString(),
            }).catch((e) => console.error('Error updating normalized routine to Firebase:', e));
          }
          return;
        }
      }
      const initialCached = getCachedRoutine();
      onData(initialCached);
    },
    (err) => {
      const errCode = (err as { code?: string })?.code;
      const errMsg = (err as Error)?.message || '';
      if (errCode !== 'unavailable' && !errMsg.includes('offline')) {
        console.warn('Notice in routine snapshot:', err);
      }
      onData(getCachedRoutine());
    }
  );
};

export const saveRoutineToFirebase = async (routine: RoutineRow[]) => {
  saveRoutineToCache(routine);
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, ROUTINE_DOC);
    await setDoc(docRef, {
      items: routine,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const errCode = (err as { code?: string })?.code;
    const errMsg = (err as Error)?.message || '';
    if (errCode !== 'unavailable' && !errMsg.includes('offline')) {
      console.warn('Failed to save routine to Firebase (stored in local cache):', err);
    }
  }
};
