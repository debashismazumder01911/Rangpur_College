import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  setLogLevel,
  collection,
  onSnapshot,
  doc,
  setDoc,
  deleteDoc,
  writeBatch,
  getDocs,
  getDoc,
} from 'firebase/firestore';
import { StudentRecord } from '../types';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Silence benign connection retry warnings in console
try {
  setLogLevel('error');
} catch {}

export const db = firebaseConfig.firestoreDatabaseId
  ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
  : getFirestore(app);

const STUDENTS_COLLECTION = 'students';

export const TARGET_2024_2025_ROLLS = new Set<string>([
  '105',
  '307', '308', '311', '312', '314', '318',
  '319', '323', '326', '338', '346', '347', '352', '355',
  '357', '358', '363', '364', '367', '369', '370', '371', '372', '373',
  '374', '375', '376', '378', '379', '380', '382', '383', '384',
]);

const toEngDigits = (s: unknown): string => {
  if (!s) return '';
  const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(s).replace(/[০-৯]/g, (d) => bn.indexOf(d).toString()).trim();
};

export const sanitizeStudentSession = (student: StudentRecord): StudentRecord => {
  if (!student) return student;
  const roll = toEngDigits(student.classRoll);
  if (TARGET_2024_2025_ROLLS.has(roll)) {
    return {
      ...student,
      session: '২০২৪-২০২৫',
      year: '২০২৪-২০২৫',
    };
  }
  return student;
};

// Real-time listener for students list
export const subscribeToStudents = (
  onData: (students: StudentRecord[]) => void,
  initialFallback: StudentRecord[]
) => {
  const colRef = collection(db, STUDENTS_COLLECTION);

  return onSnapshot(
    colRef,
    async (snapshot) => {
      if (snapshot.empty) {
        // If snapshot is from offline cache, DO NOT assume DB is empty and DO NOT try network getDoc!
        if (snapshot.metadata.fromCache) {
          try {
            const local = localStorage.getItem('college_students_cache');
            if (local) {
              const parsed = JSON.parse(local);
              if (Array.isArray(parsed) && parsed.length > 0) {
                onData(parsed.map(sanitizeStudentSession));
                return;
              }
            }
          } catch {}
          onData(initialFallback.map(sanitizeStudentSession));
          return;
        }

        // Snapshot is confirmed from server and is empty
        try {
          // If already seeded locally, respect that user intentionally cleared the list
          const hasSeededLocally = localStorage.getItem('students_seeded_v1');
          if (hasSeededLocally) {
            onData([]);
            return;
          }

          const initDocRef = doc(db, 'system_settings', 'metadata');
          const initSnap = await getDoc(initDocRef);
          if (!initSnap.exists()) {
            // First time ever on this database: seed initial default records
            const batch = writeBatch(db);
            initialFallback.forEach((st) => {
              const docRef = doc(db, STUDENTS_COLLECTION, st.id);
              batch.set(docRef, { ...st, updatedAt: new Date().toISOString() });
            });
            batch.set(initDocRef, { initialized: true, createdAt: new Date().toISOString() });
            await batch.commit();
            localStorage.setItem('students_seeded_v1', 'true');
            onData(initialFallback);
            return;
          } else {
            // Intentionally empty (e.g. user removed all records)
            localStorage.setItem('students_seeded_v1', 'true');
            onData([]);
            return;
          }
        } catch (err: any) {
          // If offline or network unavailable, fall back quietly to cached data
          if (err?.code === 'unavailable' || err?.message?.includes('offline') || err?.message?.includes('client is offline')) {
            onData(initialFallback);
            return;
          }
          console.warn('Student initialization check notice:', err?.message || err);
          onData(initialFallback);
        }
      } else {
        const studentList: StudentRecord[] = [];
        snapshot.forEach((docSnap) => {
          const raw = docSnap.data() as StudentRecord;
          studentList.push(sanitizeStudentSession(raw));
        });
        // Sort by classRoll or name
        studentList.sort((a, b) => (a.classRoll || '').localeCompare(b.classRoll || '', undefined, { numeric: true }));
        try {
          localStorage.setItem('college_students_cache', JSON.stringify(studentList));
          localStorage.setItem('students_seeded_v1', 'true');
        } catch (e) {
          console.error('Error caching students:', e);
        }
        onData(studentList);
      }
    },
    (error) => {
      if (error?.code !== 'unavailable' && !error?.message?.includes('offline')) {
        console.warn('Firestore students listener notice:', error?.message || error);
      }
      try {
        const local = localStorage.getItem('college_students_cache');
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed) && parsed.length > 0) {
            onData(parsed.map(sanitizeStudentSession));
            return;
          }
        }
      } catch (e) {
        console.error(e);
      }
      onData(initialFallback.map(sanitizeStudentSession));
    }
  );
};

// Add or update student
export const saveStudentToFirebase = async (student: StudentRecord) => {
  try {
    const sanitized = sanitizeStudentSession(student);
    const docRef = doc(db, STUDENTS_COLLECTION, sanitized.id);
    await setDoc(docRef, {
      ...sanitized,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Failed to save student to Firebase:', err);
    throw err;
  }
};

// Bulk add students with safe batch chunking (Firestore 500 limit)
export const saveMultipleStudentsToFirebase = async (students: StudentRecord[]) => {
  try {
    const CHUNK_SIZE = 450;
    const sanitizedStudents = students.map(sanitizeStudentSession);
    for (let i = 0; i < sanitizedStudents.length; i += CHUNK_SIZE) {
      const chunk = sanitizedStudents.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((st) => {
        const docRef = doc(db, STUDENTS_COLLECTION, st.id);
        batch.set(docRef, {
          ...st,
          updatedAt: new Date().toISOString(),
        });
      });
      await batch.commit();
    }
  } catch (err) {
    console.error('Failed to save multiple students to Firebase:', err);
    throw err;
  }
};

// Delete student
export const deleteStudentFromFirebase = async (id: string) => {
  try {
    const docRef = doc(db, STUDENTS_COLLECTION, id);
    await deleteDoc(docRef);
  } catch (err) {
    console.error('Failed to delete student from Firebase:', err);
    throw err;
  }
};

export interface CollegeInfoData {
  name: string;
  location: string;
  code: string;
  eiin: string;
  centerCode?: string;
  established?: string;
  updatedAt?: string;
}

const COLLEGE_INFO_DOC = 'college_info';
const SETTINGS_COLLECTION = 'system_settings';

export const subscribeToCollegeInfo = (
  onData: (info: CollegeInfoData) => void,
  defaultInfo: CollegeInfoData
) => {
  const docRef = doc(db, SETTINGS_COLLECTION, COLLEGE_INFO_DOC);

  return onSnapshot(
    docRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as CollegeInfoData;
        try {
          localStorage.setItem('college_info_cache', JSON.stringify(data));
        } catch (e) {
          console.error(e);
        }
        onData(data);
      } else {
        try {
          const cached = localStorage.getItem('college_info_cache');
          if (cached) {
            onData(JSON.parse(cached));
            return;
          }
        } catch (e) {
          console.error(e);
        }
        onData(defaultInfo);
      }
    },
    (err) => {
      console.error('Error fetching college info:', err);
      try {
        const cached = localStorage.getItem('college_info_cache');
        if (cached) {
          onData(JSON.parse(cached));
          return;
        }
      } catch (e) {
        console.error(e);
      }
      onData(defaultInfo);
    }
  );
};

export const saveCollegeInfoToFirebase = async (info: CollegeInfoData) => {
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, COLLEGE_INFO_DOC);
    const updated = {
      ...info,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem('college_info_cache', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
    await setDoc(docRef, updated);
  } catch (err) {
    console.error('Failed to save college info to Firebase:', err);
    throw err;
  }
};
