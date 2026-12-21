import React, { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { Sidebar, ActiveTab } from './components/Sidebar';
import { DataEntryForm } from './components/DataEntryForm';
import { StudentList } from './components/StudentList';
import { AttendanceGenerator } from './components/AttendanceGenerator';
import { AdmitCardGenerator } from './components/AdmitCardGenerator';
import { SeatPlanGenerator } from './components/SeatPlanGenerator';
import { RoomReportGenerator } from './components/RoomReportGenerator';
import { MarkListGenerator } from './components/MarkListGenerator';
import { ResultGenerator } from './components/ResultGenerator';
import { MakeResultGenerator } from './components/MakeResultGenerator';
import { ExcelSheetGenerator } from './components/ExcelSheetGenerator';
import { ResultSettings } from './components/ResultSettings';
import { CollegeInfo } from './components/CollegeInfo';
import { AppDownloadView } from './components/AppDownloadView';
import { StudentCardModal } from './components/StudentCardModal';
import { StudentRecord } from './types';
import { INITIAL_104_STUDENTS } from './data/defaultStudents104';
import {
  COMPULSORY_SUBJECTS,
  SCIENCE_SUBJECTS,
  HUMANITIES_SUBJECTS,
  BUSINESS_SUBJECTS,
  COLLEGE_INFO,
  toEnglishDigits,
} from './data/constants';

// Specific rolls that belong to the 2024-2025 academic session as requested
export const TARGET_2024_2025_ROLLS = new Set<string>([
  '105',
  '307', '308', '311', '312', '314', '318',
  '319', '323', '326', '338', '346', '347', '352', '355',
  '357', '358', '363', '364', '367', '369', '370', '371', '372', '373',
  '374', '375', '376', '378', '379', '380', '382', '383', '384',
]);

export const resolveStudentSession = (
  roll: string | number | undefined,
  currentSession?: string
): string => {
  if (!roll) return currentSession || '২০২৫-২০২৬';
  const cleanRoll = toEnglishDigits(String(roll).trim());
  if (TARGET_2024_2025_ROLLS.has(cleanRoll)) {
    return '২০২৪-২০২৫';
  }
  return currentSession || '২০২৫-২০২৬';
};
import {
  subscribeToStudents,
  saveStudentToFirebase,
  deleteStudentFromFirebase,
  saveMultipleStudentsToFirebase,
  subscribeToCollegeInfo,
  saveCollegeInfoToFirebase,
  CollegeInfoData,
} from './lib/firebase';
import { subscribeToResultMarks, setLastActiveRoll } from './lib/resultStore';
import {
  subscribeToRoutine,
  saveRoutineToFirebase,
  getCachedRoutine,
  RoutineRow,
} from './lib/routineStore';

const INITIAL_SAMPLE_RECORDS: StudentRecord[] = [
  {
    id: 'STU-1001',
    session: '২০২৫-২০২৬',
    year: '২০২৫-২০২৬',
    studentName: 'মোঃ রাশেদুল ইসলাম',
    department: 'বিজ্ঞান',
    classRoll: '101',
    regNo: '2015112233',
    compulsorySubjects: COMPULSORY_SUBJECTS,
    groupSubjects: ['পদার্থবিজ্ঞান', 'রসায়ন', 'গণিত'],
    fourthSubject: 'জীববিজ্ঞান',
    subjectMarks: {
      'বাংলা': 85,
      'ইংরেজি': 78,
      'তথ্য ও যোগাযোগ প্রযুক্তি': 90,
      'পদার্থবিজ্ঞান': 88,
      'রসায়ন': 84,
      'জীববিজ্ঞান': 91,
      'গণিত': 95,
    },
    createdAt: new Date().toISOString(),
  },
  {
    id: 'STU-1002',
    session: '২০২৫-২০২৬',
    year: '২০২৫-২০২৬',
    studentName: 'ফারজানা আক্তার তানিয়া',
    department: 'মানবিক',
    classRoll: '205',
    regNo: '2015445566',
    compulsorySubjects: COMPULSORY_SUBJECTS,
    groupSubjects: ['পৌরনীতি ও সুশাসন', 'অর্থনীতি', 'যুক্তিবিদ্যা'],
    fourthSubject: 'কৃষিশিক্ষা',
    subjectMarks: {
      'বাংলা': 78,
      'ইংরেজি': 80,
      'তথ্য ও যোগাযোগ প্রযুক্তি': 85,
    },
    createdAt: new Date().toISOString(),
  },
  {
    id: 'STU-1003',
    session: '২০২৫-২০২৬',
    year: '২০২৫-২০২৬',
    studentName: 'তানভীর আহমেদ',
    department: 'ব্যবসায় শিক্ষা',
    classRoll: '302',
    regNo: '2015778899',
    compulsorySubjects: COMPULSORY_SUBJECTS,
    groupSubjects: ['হিসাববিজ্ঞান', 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা', 'উৎপাদন ব্যবস্থাপনা ও বিপণন'],
    fourthSubject: 'গণিত',
    subjectMarks: {
      'বাংলা': 81,
      'ইংরেজি': 72,
      'তথ্য ও যোগাযোগ প্রযুক্তি': 88,
    },
    createdAt: new Date().toISOString(),
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('entry');
  const [records, setRecords] = useState<StudentRecord[]>(() => {
    try {
      const cached = localStorage.getItem('college_students_cache');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((r: StudentRecord) => {
            const sess = resolveStudentSession(r.classRoll, r.session);
            return {
              ...r,
              session: sess,
              year: sess,
            };
          });
        }
      }
    } catch (e) {
      console.error('Error reading cached students:', e);
    }
    return INITIAL_104_STUDENTS;
  });
  const [editingRecord, setEditingRecord] = useState<StudentRecord | null>(null);
  const [viewingRecordCard, setViewingRecordCard] = useState<StudentRecord | null>(null);
  const [collegeInfo, setCollegeInfo] = useState<CollegeInfoData>(() => {
    try {
      const cached = localStorage.getItem('college_info_cache');
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (e) {
      console.error(e);
    }
    return COLLEGE_INFO;
  });
  const [routine, setRoutine] = useState<RoutineRow[]>(() => getCachedRoutine());

  // Subscribe to real-time Firebase Firestore updates
  useEffect(() => {
    const unsubscribeStudents = subscribeToStudents((liveRecords) => {
      // Ensure students in the target roll list have session/year '২০২৪-২০২৫'
      // while other students retain their designated session
      if (liveRecords.length > 0) {
        const hasMisconfiguredSession = liveRecords.some((r) => {
          const expected = resolveStudentSession(r.classRoll, r.session);
          return r.session !== expected || r.year !== expected;
        });

        if (hasMisconfiguredSession) {
          const updated = liveRecords.map((r) => {
            const expected = resolveStudentSession(r.classRoll, r.session);
            return {
              ...r,
              session: expected,
              year: expected,
            };
          });
          setRecords(updated);
          try {
            localStorage.setItem('college_students_cache', JSON.stringify(updated));
          } catch (e) {
            console.error(e);
          }
          saveMultipleStudentsToFirebase(updated).catch((err) =>
            console.error('Failed to update sessions in Firebase:', err)
          );
          return;
        }
      }
      setRecords(liveRecords);
    }, INITIAL_104_STUDENTS);

    const unsubscribeMarks = subscribeToResultMarks();

    const unsubscribeCollegeInfo = subscribeToCollegeInfo((liveInfo) => {
      setCollegeInfo(liveInfo);
    }, COLLEGE_INFO);

    const unsubscribeRoutine = subscribeToRoutine((liveRoutine) => {
      setRoutine(liveRoutine);
    });

    const handleStudentsCacheUpdated = () => {
      try {
        const cached = localStorage.getItem('college_students_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setRecords(parsed);
          }
        }
      } catch (e) {
        console.error('Error handling students cache update:', e);
      }
    };
    window.addEventListener('college_students_cache_updated', handleStudentsCacheUpdated);

    return () => {
      unsubscribeStudents();
      unsubscribeMarks();
      unsubscribeCollegeInfo();
      unsubscribeRoutine();
      window.removeEventListener('college_students_cache_updated', handleStudentsCacheUpdated);
    };
  }, []);

  const handleUpdateRoutine = async (newRoutine: RoutineRow[]) => {
    setRoutine(newRoutine);
    try {
      await saveRoutineToFirebase(newRoutine);
    } catch (err) {
      console.error('Failed to update routine in Firebase:', err);
    }
  };

  const handleUpdateCollegeInfo = async (newInfo: CollegeInfoData) => {
    setCollegeInfo(newInfo);
    try {
      await saveCollegeInfoToFirebase(newInfo);
    } catch (err) {
      console.error('Failed to update college info:', err);
    }
  };

  const handleSaveRecord = async (newRecord: StudentRecord) => {
    // Optimistic state and local storage update for permanent preservation
    setRecords((prev) => {
      const exists = prev.some((r) => r.id === newRecord.id);
      const updated = exists
        ? prev.map((r) => (r.id === newRecord.id ? newRecord : r))
        : [newRecord, ...prev];
      try {
        localStorage.setItem('college_students_cache', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });

    setEditingRecord(null);

    // Save to Firebase Firestore for real-time live sync across devices
    try {
      await saveStudentToFirebase(newRecord);
    } catch (err) {
      console.error('Failed to sync to Firebase:', err);
    }
  };

  const handleDeleteRecord = async (id: string) => {
    // Optimistic deletion
    setRecords((prev) => {
      const updated = prev.filter((r) => r.id !== id);
      try {
        localStorage.setItem('college_students_cache', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });

    // Delete from Firebase Firestore
    try {
      await deleteStudentFromFirebase(id);
    } catch (err) {
      console.error('Failed to delete from Firebase:', err);
    }
  };

  const handleEditRecord = (record: StudentRecord) => {
    setEditingRecord(record);
    setActiveTab('entry');
  };

  const handleImportRecords = async (importedStudents: StudentRecord[]) => {
    setRecords((prev) => {
      const merged = [...importedStudents, ...prev];
      try {
        localStorage.setItem('college_students_cache', JSON.stringify(merged));
      } catch (e) {
        console.error(e);
      }
      return merged;
    });

    try {
      await saveMultipleStudentsToFirebase(importedStudents);
    } catch (err) {
      console.error('Failed to import records to Firebase:', err);
    }
  };

  const handleBatchUpdateSession = async (newSession: string = '২০২৫-২০২৬') => {
    setRecords((prev) => {
      const updated = prev.map((r) => {
        const sessionToApply = resolveStudentSession(r.classRoll, newSession);
        return {
          ...r,
          session: sessionToApply,
          year: sessionToApply,
        };
      });
      try {
        localStorage.setItem('college_students_cache', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      saveMultipleStudentsToFirebase(updated).catch((err) =>
        console.error('Failed to batch update students session in Firebase:', err)
      );
      return updated;
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
      {/* Top Banner Header */}
      <Header totalRecords={records.length} collegeInfo={collegeInfo} />

      {/* Main Body Layout (Sidebar on Left + Content View) */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex flex-col lg:flex-row min-h-[calc(100vh-65px)]">
        {/* Left Sidebar Menu */}
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          recordCount={records.length}
        />

        {/* Content Workspace Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 bg-slate-950 overflow-y-auto">
          {activeTab === 'entry' && (
            <DataEntryForm
              onSaveRecord={handleSaveRecord}
              editingRecord={editingRecord}
              onClearEdit={() => setEditingRecord(null)}
            />
          )}

          {activeTab === 'list' && (
            <StudentList
              records={records}
              onDeleteRecord={handleDeleteRecord}
              onEditRecord={handleEditRecord}
              onViewRecordCard={(rec) => setViewingRecordCard(rec)}
              onAddNew={() => {
                setEditingRecord(null);
                setActiveTab('entry');
              }}
              onImportRecords={handleImportRecords}
              onBatchUpdateSession={handleBatchUpdateSession}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendanceGenerator
              records={records}
              sharedRoutine={routine}
              onUpdateSharedRoutine={handleUpdateRoutine}
              collegeInfo={collegeInfo}
            />
          )}

          {activeTab === 'admit' && (
            <AdmitCardGenerator
              records={records}
              sharedRoutine={routine}
              onUpdateSharedRoutine={handleUpdateRoutine}
              collegeInfo={collegeInfo}
            />
          )}

          {activeTab === 'seatplan' && (
            <SeatPlanGenerator records={records} collegeInfo={collegeInfo} />
          )}

          {activeTab === 'roomreport' && (
            <RoomReportGenerator records={records} collegeInfo={collegeInfo} />
          )}

          {activeTab === 'marklist' && (
            <MarkListGenerator records={records} collegeInfo={collegeInfo} />
          )}

          {activeTab === 'result' && (
            <ResultGenerator
              records={records}
              onNavigateTab={(tab, roll) => {
                if (roll) setLastActiveRoll(roll);
                setActiveTab(tab as ActiveTab);
              }}
            />
          )}

          {activeTab === 'makeresult' && (
            <MakeResultGenerator
              records={records}
              onNavigateTab={(tab, roll) => {
                if (roll) setLastActiveRoll(roll);
                setActiveTab(tab as ActiveTab);
              }}
            />
          )}

          {activeTab === 'excel' && (
            <ExcelSheetGenerator
              records={records}
              onNavigateTab={(tab, roll) => {
                if (roll) setLastActiveRoll(roll);
                setActiveTab(tab as ActiveTab);
              }}
            />
          )}

          {activeTab === 'resultsettings' && (
            <ResultSettings
              onNavigateTab={(tab) => {
                setActiveTab(tab as ActiveTab);
              }}
            />
          )}

          {activeTab === 'appdownload' && (
            <AppDownloadView students={records} />
          )}

          {activeTab === 'info' && (
            <CollegeInfo
              collegeInfo={collegeInfo}
              onUpdateCollegeInfo={handleUpdateCollegeInfo}
            />
          )}
        </main>
      </div>

      {/* Printable Card Modal */}
      {viewingRecordCard && (
        <StudentCardModal
          record={viewingRecordCard}
          onClose={() => setViewingRecordCard(null)}
        />
      )}
    </div>
  );
}
