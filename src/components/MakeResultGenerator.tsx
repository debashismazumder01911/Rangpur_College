import React, { useState, useEffect, useMemo } from 'react';
import { StudentRecord } from '../types';
import { COLLEGE_INFO, toEnglishDigits } from '../data/constants';
import {
  getResultEntriesForRoll,
  saveMultipleResultEntries,
  deleteResultEntriesForRoll,
  ResultMarkEntry,
  resolveEntryForSubject,
  setLastActiveRoll,
  getLastActiveRoll,
  isRollMatch,
} from '../lib/resultStore';
import {
  ResultSettingsConfig,
  getCachedResultSettings,
  subscribeToResultSettings,
  calculateSubjectGradeAndGPA,
  calculateStudentOverallResult,
  findSubjectRule,
  getLetterGradeFromGPA,
} from '../lib/resultSettingsStore';
import {
  Award,
  Printer,
  Search,
  UserCheck,
  CheckCircle2,
  GraduationCap,
  RotateCcw,
  AlertCircle,
  FileSpreadsheet,
  BarChart3,
  ExternalLink,
  SlidersHorizontal,
  Info,
} from 'lucide-react';

interface MakeResultGeneratorProps {
  records: StudentRecord[];
  onNavigateTab?: (tab: string, roll?: string) => void;
}

const EXAM_OPTIONS = ['অর্ধ বার্ষিক', 'বার্ষিক', 'প্রাক নির্বাচনী', 'নির্বাচনী'];
const CLASS_OPTIONS = ['একাদশ', 'দ্বাদশ'];
const SESSION_OPTIONS = ['২০২৫-২০২৬', '২০২৪-২০২৫', '২০২৩-২০২৪', '২০২৬-২০২৭'];

export const MakeResultGenerator: React.FC<MakeResultGeneratorProps> = ({ records, onNavigateTab }) => {
  // Result Settings state - synchronized live with ResultSettings and Firestore
  const [resultSettings, setResultSettings] = useState<ResultSettingsConfig>(() => getCachedResultSettings());

  useEffect(() => {
    const unsub = subscribeToResultSettings((updated) => {
      setResultSettings(updated);
    });
    const handleSettingsUpdated = (e: any) => {
      if (e.detail) {
        setResultSettings(e.detail);
      } else {
        setResultSettings(getCachedResultSettings());
      }
    };
    window.addEventListener('result_settings_updated', handleSettingsUpdated);
    return () => {
      unsub();
      window.removeEventListener('result_settings_updated', handleSettingsUpdated);
    };
  }, []);

  const [inputRoll, setInputRoll] = useState<string>(() => getLastActiveRoll());
  const [searchedRoll, setSearchedRoll] = useState<string>(() => getLastActiveRoll());
  const [searchError, setSearchError] = useState<string>('');
  const [selectedExam, setSelectedExam] = useState<string>(
    () => resultSettings.examDefaults?.defaultExam || 'অর্ধ বার্ষিক'
  );
  const [selectedClass, setSelectedClass] = useState<string>(
    () => resultSettings.examDefaults?.defaultClassYear || 'একাদশ'
  );
  const [selectedSession, setSelectedSession] = useState<string>(
    () => resultSettings.examDefaults?.defaultSession || '২০২৫-২০২৬'
  );
  const [examYear, setExamYear] = useState<string>('২০২৪');

  // State to hold saved entries from resultStore
  const [savedEntries, setSavedEntries] = useState<Record<string, ResultMarkEntry>>({});
  // Local state for live editing marks on the Make Result page
  const [localMarks, setLocalMarks] = useState<
    Record<string, { cq: string; mcq: string; pra: string; total: string; gpa: string; grade: string }>
  >({});
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string>('');

  // Find currently searched student
  const activeStudent = useMemo(() => {
    if (!searchedRoll.trim()) return null;
    return (
      records.find(
        (r) => isRollMatch(r.classRoll, searchedRoll) || isRollMatch(r.regNo, searchedRoll)
      ) || null
    );
  }, [records, searchedRoll]);

  // Synchronize student session when active student changes
  useEffect(() => {
    if (activeStudent) {
      const sess = activeStudent.session || activeStudent.year;
      if (sess && sess !== selectedSession) {
        setSelectedSession(sess);
      }
      setLastActiveRoll(activeStudent.classRoll);
    }
  }, [activeStudent]);

  // Listen to external roll change (e.g. from ResultGenerator)
  useEffect(() => {
    const handleRollChange = (e: any) => {
      if (e.detail) {
        setInputRoll(e.detail);
        setSearchedRoll(e.detail);
      }
    };
    window.addEventListener('last_result_roll_changed', handleRollChange);
    return () => window.removeEventListener('last_result_roll_changed', handleRollChange);
  }, []);

  // Handle Search action
  const handleSearch = () => {
    const trimmed = inputRoll.trim();
    if (!trimmed) {
      setSearchedRoll('');
      setSearchError('অনুগ্রহ করে রোল নম্বর টাইপ করে সার্চ করুন।');
      return;
    }

    const found = records.find(
      (r) => isRollMatch(r.classRoll, trimmed) || isRollMatch(r.regNo, trimmed)
    );

    if (found) {
      setSearchedRoll(found.classRoll);
      setSearchError('');
      setLastActiveRoll(found.classRoll);
      const sess = found.session || found.year;
      if (sess) setSelectedSession(sess);
    } else {
      setSearchedRoll('');
      setSearchError(`রোল "${trimmed}" এর কোনো শিক্ষার্থী পাওয়া যায়নি।`);
    }
  };

  const [isResetting, setIsResetting] = useState<boolean>(false);

  // Handle Reset action - Clears inputs and completely deletes marks across all stores and database
  const handleReset = async () => {
    const rollToDelete = activeStudent?.classRoll || searchedRoll.trim() || inputRoll.trim();

    if (rollToDelete) {
      setIsResetting(true);
      try {
        await deleteResultEntriesForRoll(
          rollToDelete,
          selectedExam,
          selectedSession,
          activeStudent?.id
        );
        if (activeStudent) {
          activeStudent.subjectMarks = {};
        }
        setSaveSuccessMsg(`রোল ${rollToDelete} এর সকল বিষয়ের নম্বর সফলভাবে সকল জায়গা (মেক রেজাল্ট, রেজাল্ট এন্ট্রি, এক্সেল শিট ও ডেটাবেজ) হতে মুছে ফেলা হয়েছে।`);
      } catch (err) {
        console.error('Reset error:', err);
      } finally {
        setIsResetting(false);
      }
    } else {
      setSaveSuccessMsg('তথ্য রিসেট সম্পন্ন হয়েছে।');
    }

    setInputRoll('');
    setSearchedRoll('');
    setSearchError('');
    setSavedEntries({});
    setLocalMarks({});

    setTimeout(() => {
      setSaveSuccessMsg('');
    }, 4500);
  };

  // Subject List matching Admit Card subjects exactly (7 subjects)
  const fullSubjectList = useMemo(() => {
    if (!activeStudent) return [];

    const fourthSubRaw = activeStudent.fourthSubject ? String(activeStudent.fourthSubject).trim() : '';

    const isFourthMatch = (subName: string) => {
      if (!fourthSubRaw) return false;
      const normSub = subName.replace(/\s*\(৪র্থ বিষয়\)\s*/g, '').trim();
      const normFourth = fourthSubRaw.replace(/\s*\(৪র্থ বিষয়\)\s*/g, '').trim();
      if (normSub === normFourth) return true;
      if (
        (normSub === 'গণিত' || normSub === 'উচ্চতর গণিত') &&
        (normFourth === 'গণিত' || normFourth === 'উচ্চতর গণিত')
      ) {
        return true;
      }
      return false;
    };

    const getCode = (subjectName: string): string => {
      const norm = subjectName.replace(/\s*\(৪র্থ বিষয়\)\s*/g, '').trim();
      if (norm.includes('বাংলা')) return '১০১/১০২';
      if (norm.includes('ইংরেজি') || norm.includes('English')) return '১০৭/১০৮';
      if (norm.includes('তথ্য') || norm.includes('ICT')) return '২৭৫';
      if (norm.includes('পদার্থ')) return '১৭৪/১৭৫';
      if (norm.includes('রসায়ন')) return '১৭৬/১৭৭';
      if (norm.includes('জীববিজ্ঞান')) return '১৭৮/১৭৯';
      if (norm.includes('গণিত')) return '২৬৫/২৬৬';
      if (norm.includes('পৌরনীতি')) return '২৬৯/২৭০';
      if (norm.includes('অর্থনীতি')) return '১০৯/১১০';
      if (norm.includes('যুক্তিবিদ্যা')) return '১২১/১২২';
      if (norm.includes('হিসাববিজ্ঞান')) return '২৫৩/২৫৪';
      if (norm.includes('ব্যবসায়')) return '২৭৭/২৭৮';
      if (norm.includes('উৎপাদন')) return '২৮৬/২৮৭';
      if (norm.includes('কৃষি')) return '২৩৯/২৪০';
      if (norm.includes('ভূগোল')) return '১২৫/১২৬';
      if (norm.includes('সমাজকর্ম')) return '২৭১/২৭২';
      if (norm.includes('ইতিহাস')) return '৩০৪/৩০৫';
      return '১০১';
    };

    const subjectList: Array<{ name: string; code: string; isFourth?: boolean }> = [];
    const addedRawNames = new Set<string>();

    // 1. Compulsory Subjects
    (activeStudent.compulsorySubjects || []).forEach((sub) => {
      if (!isFourthMatch(sub) && !addedRawNames.has(sub)) {
        addedRawNames.add(sub);
        subjectList.push({ name: sub, code: getCode(sub), isFourth: false });
      }
    });

    // 2. Group Subjects (excluding fourth subject)
    (activeStudent.groupSubjects || []).forEach((sub) => {
      if (!isFourthMatch(sub) && !addedRawNames.has(sub)) {
        addedRawNames.add(sub);
        subjectList.push({ name: sub, code: getCode(sub), isFourth: false });
      }
    });

    // Limit compulsory + group subjects to first 6 subjects
    const mainSubjects = subjectList.slice(0, 6);

    // 3. Fourth Subject at the VERY END (7th subject)
    if (fourthSubRaw) {
      mainSubjects.push({
        name: `${fourthSubRaw} (৪র্থ বিষয়)`,
        code: getCode(fourthSubRaw),
        isFourth: true,
      });
    }

    return mainSubjects;
  }, [activeStudent]);

  // Load saved entries whenever searchedRoll, activeStudent, selectedExam, or selectedSession changes
  const loadSavedEntries = () => {
    if (!activeStudent) return;
    const entries = getResultEntriesForRoll(activeStudent.classRoll, selectedExam, selectedSession);
    setSavedEntries(entries);

    // Initialize localMarks with resolved entries for current student's subject list
    // Evaluated strictly according to Result Settings
    const initialLocal: Record<
      string,
      { cq: string; mcq: string; pra: string; total: string; gpa: string; grade: string }
    > = {};
    fullSubjectList.forEach((sub) => {
      const resolved = resolveEntryForSubject(sub.name, entries, activeStudent?.subjectMarks);
      if (resolved) {
        const evalRes = calculateSubjectGradeAndGPA(
          sub.name,
          resolved.cq,
          resolved.mcq,
          resolved.pra,
          resolved.total,
          resultSettings
        );
        initialLocal[sub.name] = {
          cq: resolved.cq || '',
          mcq: resolved.mcq || '',
          pra: resolved.pra || '',
          total: evalRes.total || resolved.total || '',
          gpa: evalRes.gpa > 0 || evalRes.grade === 'F' ? evalRes.gpa.toFixed(2) : (resolved.gpa || ''),
          grade: evalRes.grade || resolved.grade || '',
        };
      }
    });
    setLocalMarks(initialLocal);
  };

  useEffect(() => {
    loadSavedEntries();
  }, [searchedRoll, selectedExam, selectedSession, fullSubjectList, activeStudent, resultSettings]);

  // Listen to custom window event if marks were saved in ResultGenerator or cloud
  useEffect(() => {
    const handleUpdate = () => {
      loadSavedEntries();
    };
    window.addEventListener('result_marks_updated', handleUpdate);
    return () => window.removeEventListener('result_marks_updated', handleUpdate);
  }, [searchedRoll, selectedExam, selectedSession, activeStudent, resultSettings]);

  // Handler for changing local inputs with live Result Settings evaluation
  const handleLocalMarkChange = (
    subjectName: string,
    field: 'cq' | 'mcq' | 'pra' | 'total',
    value: string
  ) => {
    setLocalMarks((prev) => {
      const existing = prev[subjectName] || { cq: '', mcq: '', pra: '', total: '', gpa: '', grade: '' };
      const updated = { ...existing, [field]: value };

      // Calculate total, GPA, Grade strictly using Result Settings
      const evalRes = calculateSubjectGradeAndGPA(
        subjectName,
        field === 'cq' ? value : updated.cq,
        field === 'mcq' ? value : updated.mcq,
        field === 'pra' ? value : updated.pra,
        field === 'total' ? value : undefined,
        resultSettings
      );

      if (evalRes.total !== undefined && evalRes.total !== '') {
        updated.total = evalRes.total;
        updated.gpa = evalRes.gpa > 0 || evalRes.grade === 'F' ? evalRes.gpa.toFixed(2) : '';
        updated.grade = evalRes.grade;
      }

      return {
        ...prev,
        [subjectName]: updated,
      };
    });
  };

  // Save changes to resultStore with permanent cloud and local persistence
  const handleSaveAll = async () => {
    if (!activeStudent) return;

    const entriesToSave: ResultMarkEntry[] = [];
    const sessionToSave = activeStudent.session || activeStudent.year || selectedSession;

    fullSubjectList.forEach((sub) => {
      const entryData = localMarks[sub.name] || savedEntries[sub.name];
      if (entryData && (entryData.cq || entryData.mcq || entryData.pra || entryData.total)) {
        entriesToSave.push({
          roll: activeStudent.classRoll,
          subject: sub.name,
          exam: selectedExam,
          classYear: selectedClass,
          session: sessionToSave,
          cq: entryData.cq || '',
          mcq: entryData.mcq || '',
          pra: entryData.pra || '',
          total: entryData.total || '',
          gpa: entryData.gpa || '',
          grade: entryData.grade || '',
          updatedAt: new Date().toISOString(),
        });
      }
    });

    if (entriesToSave.length > 0) {
      await saveMultipleResultEntries(entriesToSave);
      setLastActiveRoll(activeStudent.classRoll);
    }

    setSaveSuccessMsg(
      `রোল ${activeStudent.classRoll} এর সকল বিষয়ের রেজাল্ট সংরক্ষিত হয়েছে! মেক রেজাল্ট ও Excell Sheet উভয় অপশনে হালনাগাদ ফলাফল দৃশ্যমান।`
    );
    setTimeout(() => {
      setSaveSuccessMsg('');
    }, 4500);
  };

  // Compute Overall GPA and Summary strictly adhering to Result Settings
  const resultSummary = useMemo(() => {
    if (!fullSubjectList.length) {
      return {
        totalMarks: 0,
        overallGPA: '-',
        overallGrade: '-',
        status: 'অপেক্ষমাণ',
        hasF: false,
        hasAnyMarks: false,
        isPass: false,
        fourthSubjectBonus: 0,
        evaluatedSubjects: [],
      };
    }

    const prepared = fullSubjectList.map((sub) => {
      const saved = resolveEntryForSubject(sub.name, savedEntries, activeStudent?.subjectMarks);
      const local = localMarks[sub.name];
      return {
        name: sub.name,
        isFourth: !!sub.isFourth,
        cq: local?.cq ?? saved?.cq ?? '',
        mcq: local?.mcq ?? saved?.mcq ?? '',
        pra: local?.pra ?? saved?.pra ?? '',
        total: local?.total ?? saved?.total ?? '',
      };
    });

    return calculateStudentOverallResult(prepared, resultSettings);
  }, [fullSubjectList, localMarks, savedEntries, activeStudent, resultSettings]);

  const handlePrint = () => {
    if (!activeStudent) {
      setSearchError('প্রিন্ট করার জন্য প্রথমে রোল নম্বর দিয়ে সার্চ করুন।');
      return;
    }
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Top Filter and Selection Palette (Hidden when printing) */}
      <div className="print:hidden bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Award className="w-6 h-6 text-emerald-400" />
              মেক রেজাল্ট (Make Result Generator)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              রোল নম্বরের বিপরীতে এন্ট্রি করা নম্বরসমূহ স্বয়ংক্রিয়ভাবে এখানে দৃশ্যমান হবে। প্রয়োজন অনুসারে সরাসরি নম্বর সম্পাদনা করে সংরক্ষণ করতে পারবেন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onNavigateTab && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigateTab('result', activeStudent?.classRoll || inputRoll)}
                  className="px-3 py-1.5 bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  <BarChart3 className="w-4 h-4 text-sky-400" />
                  রেজাল্ট এন্ট্রি করুন
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('excel', activeStudent?.classRoll || inputRoll)}
                  className="px-3 py-1.5 bg-teal-600/20 hover:bg-teal-600/30 text-teal-300 border border-teal-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
                >
                  <FileSpreadsheet className="w-4 h-4 text-teal-400" />
                  Excell Sheet এ দেখুন
                  <ExternalLink className="w-3.5 h-3.5 ml-0.5" />
                </button>
              </>
            )}

            <button
              onClick={handleSaveAll}
              disabled={!activeStudent}
              className={`font-bold px-4 py-2 rounded-xl text-sm transition-all shadow-md flex items-center gap-2 ${
                activeStudent
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              সংরক্ষণ ও আপডেট করুন
            </button>
            <button
              onClick={handlePrint}
              disabled={!activeStudent}
              className={`font-bold px-4 py-2 rounded-xl text-sm transition-all shadow-md flex items-center gap-2 ${
                activeStudent
                  ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
              }`}
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট রেজাল্ট
            </button>
          </div>
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          {/* Roll Input Box with Search and Reset Buttons */}
          <div className="space-y-1.5 lg:col-span-3">
            <label className="text-xs font-semibold text-emerald-400 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" />
                রোল (Roll)
              </span>
              {activeStudent && (
                <span className="text-[10px] text-emerald-400 font-normal">
                  {activeStudent.studentName} ({activeStudent.department})
                </span>
              )}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inputRoll}
                onChange={(e) => setInputRoll(toEnglishDigits(e.target.value))}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="রোল নম্বর লিখুন (যেমন: 101)"
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 font-mono font-medium tracking-wider placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={handleSearch}
                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-4 py-2 rounded-xl text-sm transition-all shadow-md flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                সার্চ
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={isResetting}
                title="এই রোল নম্বরের বিপরীতে মেক রেজাল্ট, রেজাল্ট এন্ট্রি, এক্সেল শিট ও ডেটাবেজ হতে সকল নম্বর মুছে ফেলুন"
                className={`border border-slate-700 font-bold px-3.5 py-2 rounded-xl text-sm transition-all shadow-md flex items-center gap-1.5 shrink-0 ${
                  isResetting
                    ? 'bg-rose-950/60 text-rose-300 border-rose-800 cursor-wait'
                    : 'bg-slate-800 hover:bg-rose-900/40 hover:text-rose-200 hover:border-rose-700/60 text-slate-200 cursor-pointer'
                }`}
              >
                <RotateCcw className={`w-4 h-4 ${isResetting ? 'animate-spin text-rose-400' : 'text-slate-400'}`} />
                {isResetting ? 'মুছে ফেলা হচ্ছে...' : 'রিসেট'}
              </button>
            </div>
          </div>

          {/* Exam Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">পরীক্ষার নাম</label>
            <select
              value={selectedExam}
              onChange={(e) => setSelectedExam(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            >
              {EXAM_OPTIONS.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>
          </div>

          {/* Class */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">শ্রেণি</label>
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            >
              {CLASS_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Session */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-300">শিক্ষাবর্ষ</label>
            <select
              value={selectedSession}
              onChange={(e) => setSelectedSession(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 font-mono"
            >
              {SESSION_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {searchError && (
          <div className="bg-rose-950/80 border border-rose-800 text-rose-300 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400" />
            {searchError}
          </div>
        )}

        {saveSuccessMsg && (
          <div className="bg-emerald-950/80 border border-emerald-800 text-emerald-300 px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-400" />
            {saveSuccessMsg}
          </div>
        )}
      </div>

      {/* Main Academic Marksheet / Result Sheet Container */}
      {activeStudent ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 print:bg-white print:text-black print:p-0 print:border-none print:shadow-none">
          {/* Official Marksheet Header */}
          <div className="text-center space-y-2 pb-5 border-b border-slate-800 print:border-black">
            <div className="inline-block bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-3 py-0.5 rounded-full text-xs font-mono mb-1 print:hidden">
              স্থাপিত: {COLLEGE_INFO.established} | EIIN: {COLLEGE_INFO.eiin} | কলেজ কোড: {COLLEGE_INFO.code}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-wide print:text-black print:text-2xl">
              {COLLEGE_INFO.name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 print:text-gray-800 font-medium">
              {COLLEGE_INFO.location}
            </p>
            <div className="pt-2">
              <span className="bg-emerald-600 text-slate-950 font-black px-4 py-1 rounded-lg text-sm tracking-wider uppercase inline-block print:bg-gray-200 print:text-black print:border print:border-gray-400">
                একাডেমিক ট্রান্সক্রিপ্ট / ফলাফল শিট (ACADEMIC TRANSCRIPT)
              </span>
            </div>
            <p className="text-xs font-bold text-sky-400 print:text-black mt-1">
              {selectedExam} পরীক্ষা - {examYear} (শ্রেণি: {selectedClass})
            </p>
          </div>

          {/* Student Info Box */}
          <div className="bg-slate-800/60 border border-slate-700/80 rounded-xl p-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs print:bg-gray-50 print:border-gray-300 print:text-black">
            <div>
              <span className="text-slate-400 print:text-gray-600 block">শিক্ষার্থীর নাম:</span>
              <strong className="text-slate-100 print:text-black text-sm font-bold">{activeStudent.studentName}</strong>
            </div>
            <div>
              <span className="text-slate-400 print:text-gray-600 block">শ্রেণি রোল (Class Roll):</span>
              <strong className="text-emerald-400 print:text-black text-sm font-mono font-bold">{activeStudent.classRoll}</strong>
            </div>
            <div>
              <span className="text-slate-400 print:text-gray-600 block">রেজিস্ট্রেশন নং (Reg No):</span>
              <strong className="text-slate-100 print:text-black font-mono font-bold">{activeStudent.regNo}</strong>
            </div>
            <div>
              <span className="text-slate-400 print:text-gray-600 block">বিভাগ (Department):</span>
              <strong className="text-slate-100 print:text-black font-bold">{activeStudent.department}</strong>
            </div>
            <div>
              <span className="text-slate-400 print:text-gray-600 block">শিক্ষাবর্ষ (Session):</span>
              <strong className="text-slate-100 print:text-black font-mono font-bold">{activeStudent.session}</strong>
            </div>
            <div>
              <span className="text-slate-400 print:text-gray-600 block">৪র্থ বিষয় (4th Subject):</span>
              <strong className="text-sky-300 print:text-black font-bold">{activeStudent.fourthSubject}</strong>
            </div>
          </div>

          {/* Detailed Marks Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-700 print:border-black">
            <table className="w-full text-left text-xs text-slate-200 print:text-black border-collapse">
              <thead className="bg-slate-800 print:bg-gray-200 text-slate-100 print:text-black font-bold uppercase border-b border-slate-700 print:border-black">
                <tr>
                  <th className="p-2.5 text-center w-12 border-r border-slate-700 print:border-black">SN</th>
                  <th className="p-2.5 border-r border-slate-700 print:border-black">বিষয় (Subject Name)</th>
                  <th className="p-2.5 text-center w-16 border-r border-slate-700 print:border-black">কোড</th>
                  <th className="p-2.5 text-center w-16 border-r border-slate-700 print:border-black">CQ</th>
                  <th className="p-2.5 text-center w-16 border-r border-slate-700 print:border-black">MCQ</th>
                  <th className="p-2.5 text-center w-16 border-r border-slate-700 print:border-black">PRA</th>
                  <th className="p-2.5 text-center w-20 border-r border-slate-700 print:border-black">TOTAL</th>
                  <th className="p-2.5 text-center w-16 border-r border-slate-700 print:border-black">GPA</th>
                  <th className="p-2.5 text-center w-20">GRADE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 print:divide-gray-300 font-medium">
                {fullSubjectList.map((sub, idx) => {
                  const rule = findSubjectRule(sub.name, resultSettings.subjectRules);
                  const hasPractical = rule?.hasPractical || (rule?.fullMarks?.pra ?? 0) > 0;
                  const saved = resolveEntryForSubject(sub.name, savedEntries, activeStudent?.subjectMarks);
                  const local = localMarks[sub.name] || {
                    cq: saved?.cq || '',
                    mcq: saved?.mcq || '',
                    pra: saved?.pra || '',
                    total: saved?.total || '',
                    gpa: saved?.gpa || '',
                    grade: saved?.grade || '',
                  };

                  return (
                    <tr key={sub.name} className="hover:bg-slate-800/50 print:hover:bg-transparent transition-colors">
                      <td className="p-2 text-center font-mono text-slate-400 print:text-black border-r border-slate-800 print:border-gray-300">
                        {idx + 1}
                      </td>
                      <td className="p-2 font-semibold text-slate-100 print:text-black border-r border-slate-800 print:border-gray-300">
                        <div className="flex flex-col">
                          <span>
                            {sub.name} {sub.isFourth && <span className="text-[10px] text-sky-400 print:text-gray-600 font-mono">(৪র্থ বিষয়)</span>}
                          </span>
                          {rule && (
                            <span className="text-[9.5px] text-emerald-400/80 print:text-gray-500 font-normal">
                              CQ: {rule.passMarks.cq}/{rule.fullMarks.cq} | MCQ: {rule.passMarks.mcq}/{rule.fullMarks.mcq}
                              {hasPractical ? ` | PRA: ${rule.passMarks.pra}/${rule.fullMarks.pra}` : ''}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-2 text-center font-mono text-slate-400 print:text-black border-r border-slate-800 print:border-gray-300">
                        {sub.code}
                      </td>

                      {/* CQ Input / View */}
                      <td className="p-1.5 text-center border-r border-slate-800 print:border-gray-300">
                        <input
                          type="text"
                          value={local.cq}
                          onChange={(e) => handleLocalMarkChange(sub.name, 'cq', e.target.value)}
                          placeholder={rule ? `${rule.passMarks.cq}` : '-'}
                          title={rule ? `পূর্ণনম্বর: ${rule.fullMarks.cq}, পাস নম্বর: ${rule.passMarks.cq}` : 'CQ নম্বর'}
                          className="w-full bg-slate-800/80 border border-slate-700 text-center text-slate-100 rounded px-1 py-1 font-mono focus:outline-none focus:border-emerald-500 print:hidden placeholder:text-slate-600"
                        />
                        <span className="hidden print:block text-center font-mono text-xs font-semibold text-black">
                          {local.cq || '-'}
                        </span>
                      </td>

                      {/* MCQ Input / View */}
                      <td className="p-1.5 text-center border-r border-slate-800 print:border-gray-300">
                        <input
                          type="text"
                          value={local.mcq}
                          disabled={rule ? rule.fullMarks.mcq === 0 : false}
                          onChange={(e) => handleLocalMarkChange(sub.name, 'mcq', e.target.value)}
                          placeholder={rule && rule.fullMarks.mcq === 0 ? 'N/A' : (rule ? `${rule.passMarks.mcq}` : '-')}
                          title={rule ? `পূর্ণনম্বর: ${rule.fullMarks.mcq}, পাস নম্বর: ${rule.passMarks.mcq}` : 'MCQ নম্বর'}
                          className={`w-full border text-center rounded px-1 py-1 font-mono focus:outline-none focus:border-emerald-500 print:hidden ${
                            rule && rule.fullMarks.mcq === 0
                              ? 'bg-slate-900/40 border-slate-800 text-slate-600 cursor-not-allowed'
                              : 'bg-slate-800/80 border-slate-700 text-slate-100 placeholder:text-slate-600'
                          }`}
                        />
                        <span className="hidden print:block text-center font-mono text-xs font-semibold text-black">
                          {rule && rule.fullMarks.mcq === 0 ? '-' : (local.mcq || '-')}
                        </span>
                      </td>

                      {/* PRA Input / View */}
                      <td className="p-1.5 text-center border-r border-slate-800 print:border-gray-300">
                        <input
                          type="text"
                          value={local.pra}
                          disabled={!hasPractical}
                          onChange={(e) => handleLocalMarkChange(sub.name, 'pra', e.target.value)}
                          placeholder={!hasPractical ? 'N/A' : (rule ? `${rule.passMarks.pra}` : '-')}
                          title={hasPractical && rule ? `ব্যবহারিক পূর্ণনম্বর: ${rule.fullMarks.pra}, পাস নম্বর: ${rule.passMarks.pra}` : 'ব্যবহারিক নেই'}
                          className={`w-full border text-center rounded px-1 py-1 font-mono focus:outline-none focus:border-emerald-500 print:hidden ${
                            !hasPractical
                              ? 'bg-slate-900/40 border-slate-800 text-slate-600 cursor-not-allowed'
                              : 'bg-slate-800/80 border-slate-700 text-slate-100 placeholder:text-slate-600'
                          }`}
                        />
                        <span className="hidden print:block text-center font-mono text-xs font-semibold text-black">
                          {!hasPractical ? '-' : (local.pra || '-')}
                        </span>
                      </td>

                      {/* TOTAL Input / View */}
                      <td className="p-1.5 text-center border-r border-slate-800 print:border-gray-300">
                        <input
                          type="text"
                          value={local.total}
                          onChange={(e) => handleLocalMarkChange(sub.name, 'total', e.target.value)}
                          placeholder="-"
                          className="w-full bg-slate-800/80 border border-slate-700 text-center text-sky-300 font-bold rounded px-1 py-1 font-mono focus:outline-none focus:border-sky-500 print:hidden"
                        />
                        <span className="hidden print:block text-center font-mono text-xs font-bold text-black">
                          {local.total || '-'}
                        </span>
                      </td>

                      {/* GPA Input / View */}
                      <td className="p-1.5 text-center border-r border-slate-800 print:border-gray-300">
                        <span className="font-mono font-bold text-emerald-400 print:text-black">
                          {local.gpa || '-'}
                        </span>
                      </td>

                      {/* GRADE View */}
                      <td className="p-1.5 text-center">
                        <div className="flex flex-col items-center justify-center">
                          <span
                            className={`font-mono font-bold px-2 py-0.5 rounded text-xs ${
                              local.grade === 'F'
                                ? 'bg-rose-500/20 text-rose-300 print:bg-transparent print:text-black'
                                : 'bg-emerald-500/20 text-emerald-300 print:bg-transparent print:text-black'
                            }`}
                          >
                            {local.grade || '-'}
                          </span>
                          {/* Show failure reason if failed under Result Settings */}
                          {local.grade === 'F' && (
                            (() => {
                              const subEval = resultSummary.evaluatedSubjects?.find((s) => s.name === sub.name);
                              if (subEval && subEval.failReasons.length > 0) {
                                return (
                                  <span className="text-[9px] text-rose-400 font-sans block mt-0.5 max-w-[120px] truncate" title={subEval.failReasons.join(', ')}>
                                    {subEval.failReasons[0]}
                                  </span>
                                );
                              }
                              return null;
                            })()
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Result Summary & Grade Scale */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {/* Left: Dynamic Grade Scale Table from Result Settings */}
            <div className="bg-slate-800/40 border border-slate-700/80 rounded-xl p-3 text-[11px] space-y-1 print:bg-white print:border-black print:text-black">
              <span className="font-bold text-slate-300 print:text-black block border-b border-slate-700 print:border-black pb-1">
                গ্রেডিং স্কেল (Grading Scale - রেজাল্ট সেটিংস):
              </span>
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 font-mono">
                {resultSettings.gradingScale.map((band) => (
                  <span key={band.grade}>
                    {band.minMark} - {band.maxMark} : {band.grade} ({band.gpa.toFixed(2)})
                  </span>
                ))}
              </div>
            </div>

            {/* Middle & Right: Result Badges */}
            <div className="md:col-span-2 bg-slate-800/80 border border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 print:bg-gray-100 print:border-black">
              <div className="space-y-1 text-center sm:text-left">
                <span className="text-xs text-slate-400 print:text-gray-700 block">সর্বমোট নম্বর ও জিপিএ:</span>
                <div className="flex items-center justify-center sm:justify-start gap-3">
                  <div>
                    <span className="text-[10px] text-slate-400 print:text-gray-600 block">মোট নম্বর:</span>
                    <span className="text-xl font-bold font-mono text-sky-400 print:text-black">{resultSummary.totalMarks}</span>
                  </div>
                  <div className="w-px h-8 bg-slate-700 print:bg-gray-400" />
                  <div>
                    <span className="text-[10px] text-slate-400 print:text-gray-600 block">অর্জিত GPA:</span>
                    <span className="text-2xl font-black font-mono text-emerald-400 print:text-black">{resultSummary.overallGPA}</span>
                  </div>
                  {resultSummary.fourthSubjectBonus > 0 && (
                    <>
                      <div className="w-px h-8 bg-slate-700 print:bg-gray-400" />
                      <div>
                        <span className="text-[10px] text-sky-400 print:text-gray-600 block">৪র্থ বিষয় বোনাস:</span>
                        <span className="text-sm font-bold font-mono text-sky-300 print:text-black">+{resultSummary.fourthSubjectBonus.toFixed(2)}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="text-center sm:text-right">
                <span className="text-xs text-slate-400 print:text-gray-700 block mb-1">ফলাফল স্ট্যাটাস & গ্রেড:</span>
                <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-xl print:bg-white print:border-black">
                  <span className={`text-lg font-black ${resultSummary.hasF ? 'text-red-400 print:text-black' : 'text-emerald-400 print:text-black'}`}>
                    {resultSummary.overallGrade}
                  </span>
                  <span className="text-xs font-bold text-slate-200 print:text-black">
                    ({resultSummary.status})
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Remarks Note from Result Settings */}
          {resultSettings.examDefaults?.remarksNote && (
            <div className="text-xs text-slate-300 print:text-black bg-slate-800/40 print:bg-gray-50 border border-slate-700/60 print:border-gray-300 rounded-xl p-3 flex items-start gap-2">
              <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 print:hidden" />
              <span>
                <strong>বিশেষ দ্রষ্টব্য:</strong> {resultSettings.examDefaults.remarksNote}
              </span>
            </div>
          )}

          {/* Official Signatures Row (Print focused) based on Result Settings titles */}
          <div className="pt-10 grid grid-cols-3 gap-4 text-center text-xs font-semibold text-slate-300 print:text-black">
            <div className="border-t border-slate-700 print:border-black pt-1">
              {resultSettings.examDefaults?.tabulatorTitle || 'শ্রেণি শিক্ষকের স্বাক্ষর'}
            </div>
            <div className="border-t border-slate-700 print:border-black pt-1">
              {resultSettings.examDefaults?.examControllerTitle || 'পরীক্ষা আহ্বায়ক / নিয়ন্ত্রক'}
            </div>
            <div className="border-t border-slate-700 print:border-black pt-1">
              {resultSettings.examDefaults?.headOfInstituteTitle || 'অধ্যক্ষের স্বাক্ষর'}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 space-y-3">
          <GraduationCap className="w-12 h-12 text-slate-600 mx-auto" />
          <p className="text-base font-semibold text-slate-300">
            কোনো শিক্ষার্থীর ফলাফল প্রদর্শিত হচ্ছে না।
          </p>
          <p className="text-xs text-slate-500">
            উপরে <span className="text-emerald-400 font-bold">রোল (Roll)</span> নম্বর লিখে <span className="bg-emerald-500 text-slate-950 px-2 py-0.5 rounded font-bold text-[11px]">সার্চ</span> বাটনে ক্লিক করুন অথবা রেজাল্ট এন্ট্রি থেকে সরাসরি যেকোনো রোল নির্বাচন করুন।
          </p>
        </div>
      )}
    </div>
  );
};
