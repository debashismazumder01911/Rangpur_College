import { collection, doc, setDoc, onSnapshot, writeBatch, getDocs, deleteDoc } from 'firebase/firestore';
import { db } from './firebase';
import { toEnglishDigits } from '../data/constants';
import { getCachedResultSettings } from './resultSettingsStore';

export interface ResultMarkEntry {
  roll: string;
  subject: string;
  exam: string;
  classYear: string;
  session: string;
  cq: string;
  mcq: string;
  pra: string;
  total: string;
  gpa: string;
  grade: string;
  updatedAt: string;
}

const STORAGE_KEY = 'result_marks_entries_v1';
const LAST_ROLL_KEY = 'last_result_active_roll';
const RESULT_MARKS_COLLECTION = 'result_marks';

// Helper to check if two roll values match (handles Bengali/English numerals and leading zeroes)
export const isRollMatch = (
  a: string | number | undefined | null,
  b: string | number | undefined | null
): boolean => {
  if (a === undefined || a === null || b === undefined || b === null) return false;
  const cleanA = toEnglishDigits(String(a).trim()).toLowerCase();
  const cleanB = toEnglishDigits(String(b).trim()).toLowerCase();
  if (!cleanA || !cleanB) return false;
  if (cleanA === cleanB) return true;
  const strippedA = cleanA.replace(/^0+/, '');
  const strippedB = cleanB.replace(/^0+/, '');
  if (strippedA && strippedB && strippedA === strippedB) return true;
  const numA = parseInt(cleanA, 10);
  const numB = parseInt(cleanB, 10);
  return !isNaN(numA) && !isNaN(numB) && numA === numB;
};

// Normalize exam name (strips whitespace, hyphens, and lowercase)
export const normalizeExamName = (str?: string): string => {
  if (!str) return '';
  return str.replace(/[\s\-_]/g, '').toLowerCase();
};

// Normalize session name
export const normalizeSessionName = (str?: string): string => {
  if (!str) return '';
  return toEnglishDigits(str).replace(/[\s\-_]/g, '').toLowerCase();
};

// Standardize roll to English digits for consistent database keys
export const standardizeRoll = (roll: string | number): string => {
  return toEnglishDigits(String(roll).trim());
};

// Helper to make safe document ID for Firestore
const makeDocId = (roll: string, session: string, exam: string, subject: string) => {
  const stdRoll = standardizeRoll(roll);
  return `${stdRoll}_${session}_${exam}_${subject}`
    .replace(/[/\\#?%]/g, '_')
    .replace(/\s+/g, '_')
    .trim();
};

// Track the last active roll number for seamless cross-tab navigation
export const setLastActiveRoll = (roll: string | number) => {
  try {
    const std = standardizeRoll(roll);
    if (std) {
      localStorage.setItem(LAST_ROLL_KEY, std);
      window.dispatchEvent(new CustomEvent('last_result_roll_changed', { detail: std }));
    }
  } catch {}
};

export const getLastActiveRoll = (): string => {
  try {
    return localStorage.getItem(LAST_ROLL_KEY) || '';
  } catch {
    return '';
  }
};

// Real-time listener for result marks across all devices
export const subscribeToResultMarks = (
  onData?: (entries: ResultMarkEntry[]) => void
) => {
  const colRef = collection(db, RESULT_MARKS_COLLECTION);

  return onSnapshot(
    colRef,
    async (snapshot) => {
      if (snapshot.empty) {
        // If snapshot is from offline cache, DO NOT assume DB is empty and DO NOT wipe local marks!
        if (snapshot.metadata.fromCache) {
          const localStr = localStorage.getItem(STORAGE_KEY);
          if (localStr && onData) {
            try {
              onData(JSON.parse(localStr));
              return;
            } catch {}
          }
          if (onData) onData([]);
          return;
        }

        // If Firestore is confirmed empty on server, check if we have local entries to upload
        const localStr = localStorage.getItem(STORAGE_KEY);
        if (localStr) {
          try {
            const localEntries: ResultMarkEntry[] = JSON.parse(localStr);
            if (localEntries.length > 0) {
              const CHUNK_SIZE = 450;
              for (let i = 0; i < localEntries.length; i += CHUNK_SIZE) {
                const chunk = localEntries.slice(i, i + CHUNK_SIZE);
                const batch = writeBatch(db);
                chunk.forEach((entry) => {
                  const docId = makeDocId(entry.roll, entry.session, entry.exam, entry.subject);
                  const docRef = doc(db, RESULT_MARKS_COLLECTION, docId);
                  batch.set(docRef, { ...entry, roll: standardizeRoll(entry.roll) });
                });
                await batch.commit();
              }
              if (onData) onData(localEntries);
              return;
            }
          } catch (e: any) {
            if (e?.code !== 'unavailable' && !e?.message?.includes('offline')) {
              console.warn('Notice migrating local marks:', e?.message || e);
            }
          }
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
        window.dispatchEvent(new Event('result_marks_updated'));
        if (onData) onData([]);
      } else {
        const liveEntries: ResultMarkEntry[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as ResultMarkEntry;
          liveEntries.push({
            ...data,
            roll: standardizeRoll(data.roll || ''),
          });
        });

        localStorage.setItem(STORAGE_KEY, JSON.stringify(liveEntries));
        window.dispatchEvent(new Event('result_marks_updated'));

        if (onData) {
          onData(liveEntries);
        }
      }
    },
    (error) => {
      if (error?.code !== 'unavailable' && !error?.message?.includes('offline')) {
        console.warn('Firestore result_marks snapshot notice:', error?.message || error);
      }
      const localStr = localStorage.getItem(STORAGE_KEY);
      if (localStr && onData) {
        try {
          onData(JSON.parse(localStr));
        } catch (e) {
          console.error(e);
        }
      }
    }
  );
};

export const saveResultEntry = async (entry: ResultMarkEntry) => {
  try {
    const cleanRoll = standardizeRoll(entry.roll);
    const cleanSub = entry.subject.trim();
    const updatedEntry: ResultMarkEntry = {
      ...entry,
      roll: cleanRoll,
      subject: cleanSub,
      updatedAt: new Date().toISOString(),
    };

    // 1. Immediate local update
    const existingStr = localStorage.getItem(STORAGE_KEY);
    const existing: ResultMarkEntry[] = existingStr ? JSON.parse(existingStr) : [];

    const normExam = normalizeExamName(entry.exam);
    const normSession = normalizeSessionName(entry.session);

    const idx = existing.findIndex(
      (e) =>
        isRollMatch(e.roll, cleanRoll) &&
        e.subject.trim() === cleanSub &&
        normalizeExamName(e.exam) === normExam &&
        normalizeSessionName(e.session) === normSession
    );

    if (idx >= 0) {
      existing[idx] = updatedEntry;
    } else {
      existing.push(updatedEntry);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
    setLastActiveRoll(cleanRoll);
    window.dispatchEvent(new Event('result_marks_updated'));

    // 2. Real-time Firebase Firestore cloud persistence
    const docId = makeDocId(cleanRoll, entry.session, entry.exam, cleanSub);
    const docRef = doc(db, RESULT_MARKS_COLLECTION, docId);
    await setDoc(docRef, updatedEntry);
  } catch (err) {
    console.error('Error saving result entry to Firestore:', err);
  }
};

// Batch save multiple result entries atomically for absolute permanence
export const saveMultipleResultEntries = async (entries: ResultMarkEntry[]) => {
  if (!entries || entries.length === 0) return;
  try {
    const existingStr = localStorage.getItem(STORAGE_KEY);
    const existing: ResultMarkEntry[] = existingStr ? JSON.parse(existingStr) : [];

    const updatedList = [...existing];
    const cleanedEntries: ResultMarkEntry[] = [];

    entries.forEach((entry) => {
      const cleanRoll = standardizeRoll(entry.roll);
      const cleanSub = entry.subject.trim();
      const updatedEntry: ResultMarkEntry = {
        ...entry,
        roll: cleanRoll,
        subject: cleanSub,
        updatedAt: new Date().toISOString(),
      };
      cleanedEntries.push(updatedEntry);

      const normExam = normalizeExamName(entry.exam);
      const normSession = normalizeSessionName(entry.session);

      const idx = updatedList.findIndex(
        (e) =>
          isRollMatch(e.roll, cleanRoll) &&
          e.subject.trim() === cleanSub &&
          normalizeExamName(e.exam) === normExam &&
          normalizeSessionName(e.session) === normSession
      );

      if (idx !== -1) {
        updatedList[idx] = updatedEntry;
      } else {
        updatedList.push(updatedEntry);
      }
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
    if (cleanedEntries.length > 0) {
      setLastActiveRoll(cleanedEntries[0].roll);
    }
    window.dispatchEvent(new Event('result_marks_updated'));

    // Batch write to Firebase Firestore
    const CHUNK_SIZE = 450;
    for (let i = 0; i < cleanedEntries.length; i += CHUNK_SIZE) {
      const chunk = cleanedEntries.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((entry) => {
        const docId = makeDocId(entry.roll, entry.session, entry.exam, entry.subject);
        const docRef = doc(db, RESULT_MARKS_COLLECTION, docId);
        batch.set(docRef, entry);
      });
      await batch.commit();
    }
  } catch (err) {
    console.error('Error batch saving result entries to Firestore:', err);
    throw err;
  }
};

// Retrieve saved result entries for a student roll
// Prioritizes matching session, but falls back to matching roll+exam so entered results are NEVER hidden
export const getResultEntriesForRoll = (
  roll: string | number,
  exam?: string,
  session?: string
): Record<string, ResultMarkEntry> => {
  try {
    const existingStr = localStorage.getItem(STORAGE_KEY);
    if (!existingStr) return {};
    const existing: ResultMarkEntry[] = JSON.parse(existingStr);

    const normExam = normalizeExamName(exam);
    const normSession = normalizeSessionName(session);

    const directSessionEntries: ResultMarkEntry[] = [];
    const fallbackEntries: ResultMarkEntry[] = [];

    existing.forEach((entry) => {
      if (isRollMatch(entry.roll, roll)) {
        const matchesExam = !normExam || normalizeExamName(entry.exam) === normExam;
        if (matchesExam) {
          const matchesSession = !normSession || normalizeSessionName(entry.session) === normSession;
          if (matchesSession) {
            directSessionEntries.push(entry);
          } else {
            fallbackEntries.push(entry);
          }
        }
      }
    });

    const map: Record<string, ResultMarkEntry> = {};
    // First fill fallback entries
    fallbackEntries.forEach((entry) => {
      map[entry.subject] = entry;
    });
    // Then overwrite with direct session matches (highest precedence)
    directSessionEntries.forEach((entry) => {
      map[entry.subject] = entry;
    });

    return map;
  } catch (err) {
    return {};
  }
};

export const getResultEntry = (
  roll: string | number,
  subject: string,
  exam?: string,
  session?: string
): ResultMarkEntry | null => {
  const map = getResultEntriesForRoll(roll, exam, session);
  if (map[subject]) return map[subject];

  const normTarget = normalizeExamName(subject);
  for (const key of Object.keys(map)) {
    if (normalizeExamName(key) === normTarget) {
      return map[key];
    }
  }
  return null;
};

export const getAllResultEntries = (): ResultMarkEntry[] => {
  try {
    const existingStr = localStorage.getItem(STORAGE_KEY);
    return existingStr ? JSON.parse(existingStr) : [];
  } catch (err) {
    return [];
  }
};

export const deleteResultEntriesForRoll = async (
  roll: string | number,
  exam?: string,
  session?: string,
  studentId?: string
) => {
  try {
    const cleanRoll = standardizeRoll(roll);
    if (!cleanRoll) return;

    const normExam = normalizeExamName(exam);

    // 1. Remove from localStorage result_marks_entries_v1
    const existingStr = localStorage.getItem(STORAGE_KEY);
    const existing: ResultMarkEntry[] = existingStr ? JSON.parse(existingStr) : [];

    const toDelete: ResultMarkEntry[] = [];
    const remaining: ResultMarkEntry[] = [];

    existing.forEach((entry) => {
      const matchesRoll = isRollMatch(entry.roll, cleanRoll);
      const matchesExam = !normExam || normalizeExamName(entry.exam) === normExam || !entry.exam;

      if (matchesRoll && matchesExam) {
        toDelete.push(entry);
      } else {
        remaining.push(entry);
      }
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(remaining));

    // Clear last active roll if it's the deleted student
    const lastRoll = getLastActiveRoll();
    if (isRollMatch(lastRoll, cleanRoll)) {
      try {
        localStorage.removeItem(LAST_ROLL_KEY);
      } catch {}
    }

    // 2. Query and delete from Firestore RESULT_MARKS_COLLECTION directly by doc ref
    try {
      const snap = await getDocs(collection(db, RESULT_MARKS_COLLECTION));
      const batch = writeBatch(db);
      let deleteCount = 0;

      snap.forEach((docSnap) => {
        const data = docSnap.data() as Partial<ResultMarkEntry>;
        if (isRollMatch(data.roll, cleanRoll)) {
          const entryExamNorm = normalizeExamName(data.exam);
          if (!normExam || entryExamNorm === normExam || !entryExamNorm) {
            batch.delete(docSnap.ref);
            deleteCount++;
          }
        }
      });

      // Also ensure any docId matching makeDocId is explicitly added to batch
      toDelete.forEach((entry) => {
        const docId = makeDocId(entry.roll, entry.session || '', entry.exam || '', entry.subject);
        batch.delete(doc(db, RESULT_MARKS_COLLECTION, docId));
        deleteCount++;
      });

      if (deleteCount > 0) {
        await batch.commit();
      }
    } catch (fsErr) {
      console.error('Error deleting from Firestore result_marks:', fsErr);
    }

    // 3. Clear student's subjectMarks from students collection in Firestore and localStorage cache
    try {
      // Find matching student in cached students
      const cacheStr = localStorage.getItem('college_students_cache');
      if (cacheStr) {
        const cachedStudents: any[] = JSON.parse(cacheStr);
        let modified = false;
        const updatedStudents = cachedStudents.map((st) => {
          if (isRollMatch(st.classRoll, cleanRoll) || (studentId && st.id === studentId)) {
            modified = true;
            return {
              ...st,
              subjectMarks: {},
              updatedAt: new Date().toISOString(),
            };
          }
          return st;
        });

        if (modified) {
          localStorage.setItem('college_students_cache', JSON.stringify(updatedStudents));
          window.dispatchEvent(new Event('college_students_cache_updated'));
        }
      }

      // Also clear subjectMarks in Firestore students collection
      const stuSnap = await getDocs(collection(db, 'students'));
      const stuBatch = writeBatch(db);
      let stuModifiedCount = 0;

      stuSnap.forEach((docSnap) => {
        const st = docSnap.data() as any;
        if (isRollMatch(st.classRoll, cleanRoll) || (studentId && (docSnap.id === studentId || st.id === studentId))) {
          if (st.subjectMarks && Object.keys(st.subjectMarks).length > 0) {
            stuBatch.set(docSnap.ref, { subjectMarks: {} }, { merge: true });
            stuModifiedCount++;
          }
        }
      });

      if (stuModifiedCount > 0) {
        await stuBatch.commit();
      }
    } catch (stuErr) {
      console.error('Error clearing student subjectMarks in Firestore:', stuErr);
    }

    // 4. Broadcast global event so all open views (Result Entry, Make Result, Excel Sheet) re-render immediately
    window.dispatchEvent(new Event('result_marks_updated'));
  } catch (err) {
    console.error('Error deleting result entries from Firestore:', err);
  }
};

// Helper: Calculate GPA and letter grade from marks based on Result Settings grading scale
export const getGradeInfoFromMark = (marks?: number): { gpa: number; grade: string } => {
  if (marks === undefined || marks === null || isNaN(marks)) {
    return { gpa: 0, grade: '' };
  }
  try {
    const settings = getCachedResultSettings();
    if (settings && Array.isArray(settings.gradingScale) && settings.gradingScale.length > 0) {
      const scaleMax = Math.max(...settings.gradingScale.map((b) => b.maxMark), 50);
      let markForGrading = marks;
      if (scaleMax === 50 && marks > 50) {
        markForGrading = (marks / 100) * 50;
      }
      const rounded = Math.round(markForGrading);
      const sorted = [...settings.gradingScale].sort((a, b) => b.minMark - a.minMark);
      for (const band of sorted) {
        if (rounded >= band.minMark && (band.maxMark === undefined || rounded <= band.maxMark)) {
          return { gpa: band.gpa, grade: band.grade };
        }
      }
    }
  } catch {}

  // Fallback 50-mark policy
  let norm = marks;
  if (marks > 50) norm = (marks / 100) * 50;
  const r = Math.round(norm);
  if (r >= 40) return { gpa: 5.0, grade: 'A+' };
  if (r >= 35) return { gpa: 4.0, grade: 'A' };
  if (r >= 30) return { gpa: 3.5, grade: 'A-' };
  if (r >= 25) return { gpa: 3.0, grade: 'B' };
  if (r >= 20) return { gpa: 2.0, grade: 'C' };
  if (r >= 17) return { gpa: 1.0, grade: 'D' };
  return { gpa: 0.0, grade: 'F' };
};

// Check if two subject base names are equivalent (e.g. গণিত vs উচ্চতর গণিত, ICT vs তথ্য ও যোগাযোগ প্রযুক্তি)
export const areSubjectBasesEquivalent = (subA: string, subB: string): boolean => {
  const normA = subA.trim();
  const normB = subB.trim();
  if (normA === normB) return true;

  // Math equivalence
  const isMathA = normA === 'গণিত' || normA === 'উচ্চতর গণিত';
  const isMathB = normB === 'গণিত' || normB === 'উচ্চতর গণিত';
  if (isMathA && isMathB) return true;

  // ICT equivalence
  const isIctA = normA.includes('তথ্য') || normA.toLowerCase().includes('ict') || normA.includes('আইসিটি');
  const isIctB = normB.includes('তথ্য') || normB.toLowerCase().includes('ict') || normB.includes('আইসিটি');
  if (isIctA && isIctB) return true;

  // Civics equivalence
  const isCivicsA = normA === 'পৌরনীতি' || normA === 'পৌরনীতি ও সুশাসন';
  const isCivicsB = normB === 'পৌরনীতি' || normB === 'পৌরনীতি ও সুশাসন';
  if (isCivicsA && isCivicsB) return true;

  // Business equivalence
  const isBusA = normA.includes('ব্যবসায় সংগঠন');
  const isBusB = normB.includes('ব্যবসায় সংগঠন');
  if (isBusA && isBusB) return true;

  // Production equivalence
  const isProdA = normA.includes('উৎপাদন ব্যবস্থাপনা');
  const isProdB = normB.includes('উৎপাদন ব্যবস্থাপনা');
  if (isProdA && isProdB) return true;

  // Sanskrit equivalence
  const isSanA = normA === 'সংস্কৃত' || normA === 'সংস্কৃতি';
  const isSanB = normB === 'সংস্কৃত' || normB === 'সংস্কৃতি';
  if (isSanA && isSanB) return true;

  return false;
};

// Unified resolver for subject entries across Make Result and Excel Sheet
export const resolveEntryForSubject = (
  subName: string,
  savedEntries: Record<string, ResultMarkEntry>,
  studentSubjectMarks?: Record<string, number>
): ResultMarkEntry | null => {
  const cleanSub = subName.replace(/\s*\(৪র্থ বিষয়\)\s*/g, '').replace(/\s*\(৪র্থ\)\s*/g, '').trim();
  const baseSub = cleanSub.replace(/\s*(১ম|২য়|২য়)\s*পত্র/, '').trim();

  // 1. Direct exact key match
  if (savedEntries[subName]) return savedEntries[subName];
  if (savedEntries[cleanSub]) return savedEntries[cleanSub];
  if (savedEntries[baseSub]) return savedEntries[baseSub];

  // 2. Search for all matching keys (exact, equivalent alias, or paper-wise like "বাংলা ১ম পত্র")
  const matchingKeys = Object.keys(savedEntries).filter((k) => {
    const kClean = k.replace(/\s*\(৪র্থ বিষয়\)\s*/g, '').replace(/\s*\(৪র্থ\)\s*/g, '').trim();
    const kBase = kClean.replace(/\s*(১ম|২য়|২য়)\s*পত্র/, '').trim();
    return areSubjectBasesEquivalent(kBase, baseSub) || areSubjectBasesEquivalent(kClean, cleanSub);
  });

  if (matchingKeys.length === 1) {
    return savedEntries[matchingKeys[0]];
  }

  if (matchingKeys.length > 1) {
    let totalCq = 0, countCq = 0;
    let totalMcq = 0, countMcq = 0;
    let totalPra = 0, countPra = 0;
    let totalMarksSum = 0, countTotal = 0;

    matchingKeys.forEach((key) => {
      const e = savedEntries[key];
      const c = parseFloat(e.cq);
      if (!isNaN(c)) { totalCq += c; countCq++; }
      const m = parseFloat(e.mcq);
      if (!isNaN(m)) { totalMcq += m; countMcq++; }
      const p = parseFloat(e.pra);
      if (!isNaN(p)) { totalPra += p; countPra++; }
      const t = parseFloat(e.total);
      if (!isNaN(t)) { totalMarksSum += t; countTotal++; }
    });

    const avgTotal = countTotal > 0 ? Math.round(totalMarksSum / countTotal) : undefined;
    const avgCq = countCq > 0 ? (totalCq / countCq).toString() : '';
    const avgMcq = countMcq > 0 ? (totalMcq / countMcq).toString() : '';
    const avgPra = countPra > 0 ? (totalPra / countPra).toString() : '';

    let gpaStr = '', gradeStr = '';
    if (avgTotal !== undefined) {
      const info = getGradeInfoFromMark(avgTotal);
      gpaStr = info.gpa.toFixed(2);
      gradeStr = info.grade;
    }

    return {
      roll: '',
      subject: subName,
      exam: '',
      classYear: '',
      session: '',
      cq: avgCq,
      mcq: avgMcq,
      pra: avgPra,
      total: avgTotal !== undefined ? avgTotal.toString() : '',
      gpa: gpaStr,
      grade: gradeStr,
      updatedAt: '',
    };
  }

  // 3. Fallback to studentRecord.subjectMarks
  if (studentSubjectMarks) {
    for (const [k, mark] of Object.entries(studentSubjectMarks)) {
      if (areSubjectBasesEquivalent(k, baseSub) || areSubjectBasesEquivalent(k, cleanSub)) {
        if (mark !== undefined && mark !== null) {
          const info = getGradeInfoFromMark(mark);
          return {
            roll: '',
            subject: subName,
            exam: '',
            classYear: '',
            session: '',
            cq: '',
            mcq: '',
            pra: '',
            total: mark.toString(),
            gpa: info.gpa.toFixed(2),
            grade: info.grade,
            updatedAt: '',
          };
        }
      }
    }
  }

  return null;
};
