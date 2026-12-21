import React, { useState, useMemo, useEffect } from 'react';
import { StudentRecord } from '../types';
import {
  saveResultEntry,
  saveMultipleResultEntries,
  getResultEntry,
  getResultEntriesForRoll,
  isRollMatch,
  setLastActiveRoll,
  getLastActiveRoll,
} from '../lib/resultStore';
import {
  ResultSettingsConfig,
  getCachedResultSettings,
  subscribeToResultSettings,
  calculateSubjectGradeAndGPA,
  findSubjectRule,
} from '../lib/resultSettingsStore';
import { toEnglishDigits } from '../data/constants';
import {
  BookOpen,
  CheckCircle2,
  BarChart3,
  Calculator,
  UserCheck,
  Search,
  ExternalLink,
  Award,
  FileSpreadsheet,
  Edit,
  GraduationCap,
  Users,
} from 'lucide-react';

interface ResultGeneratorProps {
  records: StudentRecord[];
  onNavigateTab?: (tab: string, roll?: string) => void;
}

const ALL_SUBJECT_OPTIONS = [
  'বাংলা ১ম পত্র',
  'বাংলা ২য় পত্র',
  'বাংলা',
  'ইংরেজি ১ম পত্র',
  'ইংরেজি ২য় পত্র',
  'ইংরেজি',
  'তথ্য ও যোগাযোগ প্রযুক্তি',
  'পদার্থবিজ্ঞান ১ম পত্র',
  'পদার্থবিজ্ঞান ২য় পত্র',
  'পদার্থবিজ্ঞান',
  'রসায়ন ১ম পত্র',
  'রসায়ন ২য় পত্র',
  'রসায়ন',
  'উচ্চতর গণিত ১ম পত্র',
  'উচ্চতর গণিত ২য় পত্র',
  'উচ্চতর গণিত',
  'গণিত ১ম পত্র',
  'গণিত ২য় পত্র',
  'গণিত',
  'জীববিজ্ঞান ১ম পত্র',
  'জীববিজ্ঞান ২য় পত্র',
  'জীববিজ্ঞান',
  'পৌরনীতি ও সুশাসন ১ম পত্র',
  'পৌরনীতি ও সুশাসন ২য় পত্র',
  'পৌরনীতি ও সুশাসন',
  'অর্থনীতি ১ম পত্র',
  'অর্থনীতি ২য় পত্র',
  'অর্থনীতি',
  'যুক্তিবিদ্যা ১ম পত্র',
  'যুক্তিবিদ্যা ২য় পত্র',
  'যুক্তিবিদ্যা',
  'হিসাববিজ্ঞান ১ম পত্র',
  'হিসাববিজ্ঞান ২য় পত্র',
  'হিসাববিজ্ঞান',
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ১ম পত্র',
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ২য় পত্র',
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা',
  'উৎপাদন ব্যবস্থাপনা ও বিপণন ১ম পত্র',
  'উৎপাদন ব্যবস্থাপনা ও বিপণন ২য় পত্র',
  'উৎপাদন ব্যবস্থাপনা ও বিপণন',
  'কৃষিশিক্ষা ১ম পত্র',
  'কৃষিশিক্ষা ২য় পত্র',
  'কৃষিশিক্ষা',
  'সমাজকর্ম ১ম পত্র',
  'সমাজকর্ম ২য় পত্র',
  'সমাজকর্ম',
  'ভূগোল ১ম পত্র',
  'ভূগোল ২য় পত্র',
  'ভূগোল',
  'ইতিহাস ১ম পত্র',
  'ইতিহাস ২য় পত্র',
  'ইতিহাস',
  'সংস্কৃত ১ম পত্র',
  'সংস্কৃত ২য় পত্র',
  'সংস্কৃত',
];

const EXAM_OPTIONS = ['অর্ধ বার্ষিক', 'বার্ষিক', 'প্রাক নির্বাচনী', 'নির্বাচনী'];
const CLASS_OPTIONS = ['একাদশ', 'দ্বাদশ'];
const SESSION_OPTIONS = ['২০২৫-২০২৬', '২০২৪-২০২৫', '২০২৩-২০২৪', '২০২৬-২০২৭'];

export const ResultGenerator: React.FC<ResultGeneratorProps> = ({ records, onNavigateTab }) => {
  // Result Settings state - synchronized live with ResultSettings and Firestore
  const [resultSettings, setResultSettings] = useState<ResultSettingsConfig>(() => getCachedResultSettings());

  useEffect(() => {
    const unsub = subscribeToResultSettings((updated) => {
      setResultSettings(updated);
    });
    return () => unsub();
  }, []);

  // Top Row Filters
  const [selectedSubject, setSelectedSubject] = useState<string>('বাংলা ১ম পত্র');
  const [selectedExam, setSelectedExam] = useState<string>('অর্ধ বার্ষিক');
  const [selectedClass, setSelectedClass] = useState<string>('একাদশ');
  const [selectedSession, setSelectedSession] = useState<string>('২০২৫-২০২৬');

  // Second Row Marks Fields (Roll, CQ, MCQ, PRA, TOTAL, GPA, GRADE)
  const [rollInput, setRollInput] = useState<string>(() => getLastActiveRoll());
  const [cqInput, setCqInput] = useState<string>('');
  const [mcqInput, setMcqInput] = useState<string>('');
  const [praInput, setPraInput] = useState<string>('');
  const [totalInput, setTotalInput] = useState<string>('');
  const [gpaInput, setGpaInput] = useState<string>('');
  const [gradeInput, setGradeInput] = useState<string>('');

  const [savedSuccessMsg, setSavedSuccessMsg] = useState<string>('');
  const [lastSavedRoll, setLastSavedRoll] = useState<string>('');
  const [marksVersion, setMarksVersion] = useState<number>(0);
  const [tableSearch, setTableSearch] = useState<string>('');

  // Listen to cross-device real-time marks updates
  useEffect(() => {
    const handleMarksUpdate = () => {
      setMarksVersion((v) => v + 1);
    };
    window.addEventListener('result_marks_updated', handleMarksUpdate);
    return () => window.removeEventListener('result_marks_updated', handleMarksUpdate);
  }, []);

  // Matched Student for the entered roll
  const matchedStudent = useMemo(() => {
    const cleanRoll = rollInput.trim();
    if (!cleanRoll) return null;
    return records.find((r) => isRollMatch(r.classRoll, cleanRoll)) || null;
  }, [records, rollInput]);

  // When a student is matched, automatically synchronize selectedSession to student's registered session
  useEffect(() => {
    if (matchedStudent) {
      const studentSess = matchedStudent.session || matchedStudent.year;
      if (studentSess && studentSess !== selectedSession) {
        setSelectedSession(studentSess);
      }
    }
  }, [matchedStudent]);

  // When roll, subject, exam, or session changes, auto-load previously saved marks
  useEffect(() => {
    const cleanRoll = rollInput.trim();
    if (cleanRoll) {
      const existing = getResultEntry(cleanRoll, selectedSubject, selectedExam, selectedSession);
      if (existing) {
        setCqInput(existing.cq || '');
        setMcqInput(existing.mcq || '');
        setPraInput(existing.pra || '');
        const evalRes = calculateSubjectGradeAndGPA(
          selectedSubject,
          existing.cq,
          existing.mcq,
          existing.pra,
          existing.total,
          resultSettings
        );
        setTotalInput(evalRes.total || existing.total || '');
        setGpaInput(evalRes.gpa > 0 || evalRes.grade === 'F' ? evalRes.gpa.toFixed(2) : (existing.gpa || ''));
        setGradeInput(evalRes.grade || existing.grade || '');
      } else {
        setCqInput('');
        setMcqInput('');
        setPraInput('');
        setTotalInput('');
        setGpaInput('');
        setGradeInput('');
      }
    }
  }, [rollInput, selectedSubject, selectedExam, selectedSession, marksVersion, resultSettings]);

  // Auto-calculate Total, GPA, Grade strictly using Result Settings
  const handleMarksFieldChange = (field: 'cq' | 'mcq' | 'pra', val: string) => {
    const cVal = field === 'cq' ? val : cqInput;
    const mVal = field === 'mcq' ? val : mcqInput;
    const pVal = field === 'pra' ? val : praInput;

    if (field === 'cq') setCqInput(val);
    if (field === 'mcq') setMcqInput(val);
    if (field === 'pra') setPraInput(val);

    const evalRes = calculateSubjectGradeAndGPA(
      selectedSubject,
      cVal,
      mVal,
      pVal,
      undefined,
      resultSettings
    );

    if (evalRes.total !== undefined && evalRes.total !== '') {
      setTotalInput(evalRes.total);
      setGpaInput(evalRes.gpa > 0 || evalRes.grade === 'F' ? evalRes.gpa.toFixed(2) : '');
      setGradeInput(evalRes.grade);
    }
  };

  // Handle Total input change manually strictly using Result Settings
  const handleTotalChange = (val: string) => {
    setTotalInput(val);
    const evalRes = calculateSubjectGradeAndGPA(
      selectedSubject,
      cqInput,
      mcqInput,
      praInput,
      val,
      resultSettings
    );
    if (evalRes.total !== undefined && evalRes.total !== '') {
      setGpaInput(evalRes.gpa > 0 || evalRes.grade === 'F' ? evalRes.gpa.toFixed(2) : '');
      setGradeInput(evalRes.grade);
    } else {
      setGpaInput('');
      setGradeInput('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRoll = rollInput.trim();
    if (!cleanRoll) {
      setSavedSuccessMsg('অনুগ্রহ করে শিক্ষার্থীর রোল নম্বর প্রদান করুন।');
      setTimeout(() => setSavedSuccessMsg(''), 4000);
      return;
    }

    const sessionToSave = matchedStudent?.session || matchedStudent?.year || selectedSession;

    // Strict evaluation against Result Settings policy (e.g. 40-50: A+ 5.0, 35-39: A 4.0, ..., 0-16: F 0.0)
    const evalRes = calculateSubjectGradeAndGPA(
      selectedSubject,
      cqInput,
      mcqInput,
      praInput,
      totalInput,
      resultSettings
    );

    const finalTotal = evalRes.total || totalInput;
    const finalGpa = evalRes.gpa > 0 || evalRes.grade === 'F' ? evalRes.gpa.toFixed(2) : gpaInput;
    const finalGrade = evalRes.grade || gradeInput;

    // Save entry into persistent result store (updates localStorage + Firestore and notifies all listeners)
    await saveResultEntry({
      roll: cleanRoll,
      subject: selectedSubject,
      exam: selectedExam,
      classYear: selectedClass,
      session: sessionToSave,
      cq: cqInput,
      mcq: mcqInput,
      pra: praInput,
      total: finalTotal,
      gpa: finalGpa,
      grade: finalGrade,
      updatedAt: new Date().toISOString(),
    });

    setLastActiveRoll(cleanRoll);
    setLastSavedRoll(cleanRoll);
    setSavedSuccessMsg(
      `রোল ${cleanRoll} (${selectedSubject}) এর রেজাল্ট সংরক্ষিত হয়েছে! মেক রেজাল্ট এবং Excell Sheet উভয় অপশনে হালনাগাদ ফলাফল দৃশ্যমান।`
    );

    setTimeout(() => {
      setSavedSuccessMsg('');
    }, 6000);
  };

  // Helper to load a student from the table into the entry form
  const handleLoadStudent = (student: StudentRecord) => {
    setRollInput(student.classRoll);
    if (student.session) {
      setSelectedSession(student.session);
    }
    // Scroll smoothly to form
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Enrolled students in selected subject
  const enrolledStudents = useMemo(() => {
    if (!selectedSubject) return [];
    const baseSub = selectedSubject.replace(/\s*(১ম|২য়|২য়)\s*পত্র/, '').trim();
    const isMath = baseSub === 'উচ্চতর গণিত' || baseSub === 'গণিত';

    return records
      .filter((student) => {
        const matchesSubject =
          student.compulsorySubjects?.some((s) => s === selectedSubject || s === baseSub || (isMath && (s === 'গণিত' || s === 'উচ্চতর গণিত'))) ||
          student.groupSubjects?.some((s) => s === selectedSubject || s === baseSub || (isMath && (s === 'গণিত' || s === 'উচ্চতর গণিত'))) ||
          student.fourthSubject === selectedSubject ||
          student.fourthSubject === baseSub ||
          (isMath && (student.fourthSubject === 'গণিত' || student.fourthSubject === 'উচ্চতর গণিত'));

        const matchesSession = !selectedSession || student.session === selectedSession;
        return matchesSubject && matchesSession;
      })
      .sort((a, b) => {
        const rollA = parseInt(toEnglishDigits(a.classRoll), 10) || 0;
        const rollB = parseInt(toEnglishDigits(b.classRoll), 10) || 0;
        return rollA - rollB;
      });
  }, [records, selectedSubject, selectedSession]);

  // Filtered enrolled students by search query
  const displayedEnrolledStudents = useMemo(() => {
    if (!tableSearch.trim()) return enrolledStudents;
    const clean = toEnglishDigits(tableSearch.trim()).toLowerCase();
    return enrolledStudents.filter(
      (s) =>
        s.studentName.toLowerCase().includes(clean) ||
        toEnglishDigits(s.classRoll).includes(clean) ||
        s.classRoll.includes(clean)
    );
  }, [enrolledStudents, tableSearch]);

  // List of subjects enrolled by the currently matched student
  const studentSubjectsList = useMemo(() => {
    if (!matchedStudent) return [];
    const list: string[] = [];
    (matchedStudent.compulsorySubjects || []).forEach((s) => list.push(s));
    (matchedStudent.groupSubjects || []).forEach((s) => list.push(s));
    if (matchedStudent.fourthSubject) {
      list.push(`${matchedStudent.fourthSubject} (৪র্থ বিষয়)`);
    }
    return list;
  }, [matchedStudent]);

  return (
    <div className="space-y-6">
      {/* Control Palette & Form Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-sky-400" />
              রেজাল্ট এন্ট্রি (Result Entry)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              রোল নম্বরের বিপরীতে বিষয়ভিত্তিক নম্বর এন্ট্রি করুন। এখানে এন্ট্রি করা ফলাফল সরাসরি{' '}
              <span className="text-emerald-400 font-semibold">মেক রেজাল্ট</span> এবং{' '}
              <span className="text-sky-400 font-semibold">Excell Sheet</span> উভয় অপশনে দৃশ্যমান হবে।
            </p>
          </div>

          {/* Quick Cross-Tab Navigation Shortcuts */}
          {onNavigateTab && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('makeresult', rollInput || undefined)}
                className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
              >
                <Award className="w-4 h-4 text-emerald-400" />
                মেক রেজাল্ট এ দেখুন
                <ExternalLink className="w-3.5 h-3.5 ml-0.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('excel', rollInput || undefined)}
                className="px-3 py-1.5 bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all"
              >
                <FileSpreadsheet className="w-4 h-4 text-sky-400" />
                Excell Sheet এ দেখুন
                <ExternalLink className="w-3.5 h-3.5 ml-0.5" />
              </button>
            </div>
          )}
        </div>

        {/* Input Form Palette */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Row 1: Subject, Exam, Class, Session */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
            {/* Subject Selection */}
            <div className="space-y-1.5 md:col-span-2 lg:col-span-2">
              <label className="text-xs font-semibold text-sky-400 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" />
                বিষয় নির্বাচন করুন (ড্রপ ডাউন)
              </label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-sky-500 font-medium"
              >
                {ALL_SUBJECT_OPTIONS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>

            {/* Exam Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">পরীক্ষার নাম</label>
              <select
                value={selectedExam}
                onChange={(e) => setSelectedExam(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-sky-500"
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
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-sky-500"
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
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-sky-500 font-mono"
              >
                {SESSION_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Roll, CQ, MCQ, PRA, TOTAL, GPA, GRADE fields */}
          <div className="pt-2 border-t border-slate-800 space-y-3">
            <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-xl p-2.5 px-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-bold text-emerald-300">
                  গ্রেডিং নীতিমালা (৫০ নম্বর স্কেল):
                </span>
                <span className="text-slate-300 text-[11px]">
                  ৪০-৫০ (A+ | ৫.০০) • ৩৫-৩৯ (A | ৪.০০) • ৩০-৩৪ (A- | ৩.৫০) • ২৫-২৯ (B | ৩.০০) • ২০-২৪ (C | ২.০০) • ১৭-১৯ (D | ১.০০) • ০-১৬ (F | ০.০০)
                </span>
              </div>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-mono font-bold">
                পাস: ১৭
              </span>
            </div>

            <p className="text-xs font-bold text-sky-400 mb-1 flex items-center gap-1.5">
              <Calculator className="w-4 h-4" />
              নম্বর ও গ্রেড সংক্রান্ত ফিল্ড (Roll, CQ, MCQ, PRA, TOTAL, GPA, GRADE)
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
              {/* Roll */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                  <span>Roll (রোল)</span>
                  {matchedStudent && <span className="text-[10px] text-emerald-400">✓ পাওয়া গেছে</span>}
                </label>
                <input
                  type="text"
                  value={rollInput}
                  onChange={(e) => setRollInput(toEnglishDigits(e.target.value))}
                  placeholder="যেমন: 101"
                  className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-2.5 py-1.5 text-sm focus:outline-none focus:border-sky-500 font-mono font-medium tracking-wider"
                />
              </div>

              {/* CQ */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">CQ</label>
                <input
                  type="text"
                  value={cqInput}
                  onChange={(e) => handleMarksFieldChange('cq', e.target.value)}
                  placeholder="যেমন: ৩০"
                  className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-2.5 py-1.5 text-sm focus:outline-none focus:border-sky-500 font-mono"
                />
              </div>

              {/* MCQ */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">MCQ</label>
                <input
                  type="text"
                  value={mcqInput}
                  onChange={(e) => handleMarksFieldChange('mcq', e.target.value)}
                  placeholder="যেমন: ১০"
                  className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-2.5 py-1.5 text-sm focus:outline-none focus:border-sky-500 font-mono"
                />
              </div>

              {/* PRA */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">PRA</label>
                <input
                  type="text"
                  value={praInput}
                  onChange={(e) => handleMarksFieldChange('pra', e.target.value)}
                  placeholder="যেমন: ১০"
                  className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-2.5 py-1.5 text-sm focus:outline-none focus:border-sky-500 font-mono"
                />
              </div>

              {/* TOTAL */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">TOTAL</label>
                <input
                  type="text"
                  value={totalInput}
                  onChange={(e) => handleTotalChange(e.target.value)}
                  placeholder="যেমন: ৫০"
                  className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-2.5 py-1.5 text-sm focus:outline-none focus:border-sky-500 font-mono font-bold text-sky-300"
                />
              </div>

              {/* GPA */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">GPA</label>
                <input
                  type="text"
                  value={gpaInput}
                  onChange={(e) => setGpaInput(e.target.value)}
                  placeholder="যেমন: ৫.০০"
                  className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-2.5 py-1.5 text-sm focus:outline-none focus:border-sky-500 font-mono font-bold text-emerald-400"
                />
              </div>

              {/* GRADE */}
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">GRADE</label>
                <input
                  type="text"
                  value={gradeInput}
                  onChange={(e) => setGradeInput(e.target.value)}
                  placeholder="যেমন: A+"
                  className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-2.5 py-1.5 text-sm focus:outline-none focus:border-sky-500 font-mono font-bold text-emerald-400"
                />
              </div>
            </div>

            {/* Matched Student Information Ribbon */}
            {matchedStudent && (
              <div className="mt-3 p-3 bg-sky-950/40 border border-sky-800/60 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sky-200 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-sky-400" />
                    {matchedStudent.studentName}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-sky-900/60 text-sky-200 font-mono">
                    রোল: {matchedStudent.classRoll}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                    বিভাগ: {matchedStudent.department}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-900/60 text-emerald-200 font-mono">
                    শিক্ষাবর্ষ: {matchedStudent.session || matchedStudent.year}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                    রেজি: {matchedStudent.regNo}
                  </span>
                </div>

                {/* Quick Subject Picker for this student */}
                {studentSubjectsList.length > 0 && (
                  <div className="w-full flex flex-wrap items-center gap-1.5 pt-2 border-t border-sky-800/40">
                    <span className="text-[11px] text-slate-400">এই শিক্ষার্থীর বিষয়সমূহ:</span>
                    {studentSubjectsList.map((sub) => {
                      const clean = sub.replace(/\s*\(৪র্থ বিষয়\)\s*/g, '').trim();
                      const isCurrent =
                        selectedSubject.includes(clean) || selectedSubject === sub || selectedSubject === clean;
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => {
                            if (sub.includes('তথ্য')) {
                              setSelectedSubject('তথ্য ও যোগাযোগ প্রযুক্তি');
                            } else if (sub.includes('বাংলা')) {
                              setSelectedSubject('বাংলা ১ম পত্র');
                            } else if (sub.includes('ইংরেজি')) {
                              setSelectedSubject('ইংরেজি ১ম পত্র');
                            } else if (sub.includes('গণিত')) {
                              setSelectedSubject('উচ্চতর গণিত ১ম পত্র');
                            } else {
                              setSelectedSubject(`${clean} ১ম পত্র`);
                            }
                          }}
                          className={`text-[11px] px-2 py-0.5 rounded-lg border transition-all ${
                            isCurrent
                              ? 'bg-sky-500 text-slate-950 border-sky-400 font-bold'
                              : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-sky-500'
                          }`}
                        >
                          {sub}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Submit Button & Success Banner */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <div>
              {savedSuccessMsg && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-emerald-300 bg-emerald-950/80 border border-emerald-700/80 px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 shadow-md">
                    <UserCheck className="w-4 h-4 text-emerald-400" />
                    {savedSuccessMsg}
                  </span>
                  {onNavigateTab && lastSavedRoll && (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onNavigateTab('makeresult', lastSavedRoll)}
                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center gap-1"
                      >
                        মেক রেজাল্ট এ দেখুন →
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateTab('excel', lastSavedRoll)}
                        className="px-2.5 py-1 bg-sky-600 hover:bg-sky-500 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center gap-1"
                      >
                        Excell Sheet এ দেখুন →
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold px-6 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              সাবমিট করুন
            </button>
          </div>
        </form>
      </div>

      {/* Enrolled Students Table with Saved Results Status */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-4 bg-slate-850 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-400" />
            <h3 className="text-sm font-bold text-slate-200">
              {selectedSubject} এর শিক্ষার্থী তালিকা ও সংরক্ষিত ফলাফল ({selectedExam} - {selectedSession})
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-slate-800 text-xs font-mono text-slate-300">
              মোট: {displayedEnrolledStudents.length}
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              placeholder="রোল বা নাম দিয়ে খুঁজুন..."
              className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-800/80 text-slate-300 font-semibold border-b border-slate-700">
                <th className="p-3 w-16 text-center">রোল</th>
                <th className="p-3">শিক্ষার্থীর নাম</th>
                <th className="p-3">বিভাগ</th>
                <th className="p-3">শিক্ষাবর্ষ</th>
                <th className="p-3 text-center">CQ</th>
                <th className="p-3 text-center">MCQ</th>
                <th className="p-3 text-center">PRA</th>
                <th className="p-3 text-center font-bold text-sky-300">TOTAL</th>
                <th className="p-3 text-center font-bold text-emerald-400">GPA</th>
                <th className="p-3 text-center font-bold text-emerald-400">গ্রেড</th>
                <th className="p-3 text-center w-40">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-sans">
              {displayedEnrolledStudents.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-6 text-center text-slate-400">
                    এই বিষয়ের ও শিক্ষাবর্ষের কোনো শিক্ষার্থী পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                displayedEnrolledStudents.map((student) => {
                  const saved = getResultEntry(
                    student.classRoll,
                    selectedSubject,
                    selectedExam,
                    student.session || selectedSession
                  );
                  const isCurrentEditing = isRollMatch(student.classRoll, rollInput);

                  // Live calculation based on active Result Settings 50-mark policy
                  const evalRes = saved && (saved.cq || saved.mcq || saved.pra || saved.total)
                    ? calculateSubjectGradeAndGPA(
                        selectedSubject,
                        saved.cq,
                        saved.mcq,
                        saved.pra,
                        saved.total,
                        resultSettings
                      )
                    : null;

                  const displayTotal = evalRes?.total || saved?.total || '-';
                  const displayGpa = evalRes
                    ? (evalRes.gpa > 0 || evalRes.grade === 'F' ? evalRes.gpa.toFixed(2) : '-')
                    : (saved?.gpa || '-');
                  const displayGrade = evalRes?.grade || saved?.grade || '';

                  return (
                    <tr
                      key={student.id}
                      className={`transition-colors ${
                        isCurrentEditing
                          ? 'bg-sky-950/40 border-l-4 border-l-sky-500'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="p-3 text-center font-mono font-bold text-sky-400">
                        {student.classRoll}
                      </td>
                      <td className="p-3 font-medium text-slate-200">
                        {student.studentName}
                      </td>
                      <td className="p-3 text-slate-300">{student.department}</td>
                      <td className="p-3 font-mono text-slate-400">
                        {student.session || student.year}
                      </td>
                      <td className="p-3 text-center font-mono text-slate-300">
                        {saved?.cq || '-'}
                      </td>
                      <td className="p-3 text-center font-mono text-slate-300">
                        {saved?.mcq || '-'}
                      </td>
                      <td className="p-3 text-center font-mono text-slate-300">
                        {saved?.pra || '-'}
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-sky-300">
                        {displayTotal}
                      </td>
                      <td className="p-3 text-center font-mono font-bold text-emerald-400">
                        {displayGpa}
                      </td>
                      <td className="p-3 text-center font-mono font-bold">
                        {displayGrade ? (
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] ${
                              displayGrade === 'F'
                                ? 'bg-red-500/20 text-red-300'
                                : 'bg-emerald-500/20 text-emerald-300'
                            }`}
                          >
                            {displayGrade}
                          </span>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleLoadStudent(student)}
                            className="p-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30 transition-all text-[11px] flex items-center gap-1"
                            title="নম্বর এন্ট্রি / সম্পাদনা করুন"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            এন্ট্রি
                          </button>
                          {onNavigateTab && (
                            <>
                              <button
                                type="button"
                                onClick={() => onNavigateTab('makeresult', student.classRoll)}
                                className="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 transition-all text-[11px] flex items-center gap-1"
                                title="মেক রেজাল্ট অপশনে দেখুন"
                              >
                                <Award className="w-3.5 h-3.5" />
                                মেক রেজাল্ট
                              </button>
                              <button
                                type="button"
                                onClick={() => onNavigateTab('excel', student.classRoll)}
                                className="p-1.5 rounded-lg bg-teal-600/20 hover:bg-teal-600/30 text-teal-300 border border-teal-500/30 transition-all text-[11px] flex items-center gap-1"
                                title="Excell Sheet অপশনে দেখুন"
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                এক্সেল
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
