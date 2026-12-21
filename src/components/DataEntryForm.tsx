import React, { useState, useEffect } from 'react';
import {
  SESSION_OPTIONS,
  DEPARTMENT_OPTIONS,
  COMPULSORY_SUBJECTS,
  SCIENCE_SUBJECTS,
  HUMANITIES_SUBJECTS,
  BUSINESS_SUBJECTS,
  FOURTH_SUBJECT_OPTIONS,
  COLLEGE_INFO,
  toEnglishDigits,
} from '../data/constants';
import { Department, FourthSubject, StudentRecord } from '../types';
import { Save, CheckCircle, FileText, BookOpen, AlertCircle, Sparkles, Edit3 } from 'lucide-react';

interface DataEntryFormProps {
  onSaveRecord: (record: StudentRecord) => void;
  editingRecord?: StudentRecord | null;
  onClearEdit?: () => void;
}

export const DataEntryForm: React.FC<DataEntryFormProps> = ({
  onSaveRecord,
  editingRecord,
  onClearEdit,
}) => {
  // Form State
  const [session, setSession] = useState<string>('২০২৫-২০২৬');
  const [studentName, setStudentName] = useState<string>('');
  const [department, setDepartment] = useState<Department>('বিজ্ঞান');
  const [classRoll, setClassRoll] = useState<string>('');
  const [regNo, setRegNo] = useState<string>('');
  const [fourthSubject, setFourthSubject] = useState<FourthSubject>('জীববিজ্ঞান');

  // Selected compulsory subjects & group subjects state
  const [selectedCompulsorySubjects, setSelectedCompulsorySubjects] = useState<string[]>(COMPULSORY_SUBJECTS);
  const [selectedGroupSubjects, setSelectedGroupSubjects] = useState<string[]>([]);

  // Optional subject marks state
  const [subjectMarks, setSubjectMarks] = useState<Record<string, number>>({});
  const [showMarksEntry, setShowMarksEntry] = useState<boolean>(true);

  // Success message feedback
  const [showSuccess, setShowSuccess] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string>('');

  // Dynamically compute group subjects based on department
  const getGroupSubjects = (dept: Department): string[] => {
    switch (dept) {
      case 'বিজ্ঞান':
        return SCIENCE_SUBJECTS;
      case 'মানবিক':
        return HUMANITIES_SUBJECTS;
      case 'ব্যবসায় শিক্ষা':
        return BUSINESS_SUBJECTS;
      default:
        return SCIENCE_SUBJECTS;
    }
  };

  const currentGroupSubjects = getGroupSubjects(department);

  // Load editing record if available or reset on clear
  useEffect(() => {
    if (editingRecord) {
      setSession(editingRecord.session || editingRecord.year || '২০২৫-২০২৬');
      setStudentName(editingRecord.studentName);
      setDepartment(editingRecord.department);
      setClassRoll(editingRecord.classRoll);
      setRegNo(editingRecord.regNo);
      setFourthSubject(editingRecord.fourthSubject);
      setSelectedCompulsorySubjects(editingRecord.compulsorySubjects || COMPULSORY_SUBJECTS);
      setSelectedGroupSubjects(editingRecord.groupSubjects || getGroupSubjects(editingRecord.department));
      setSubjectMarks(editingRecord.subjectMarks || {});
    } else {
      setStudentName('');
      setClassRoll('');
      setRegNo('');
      setSession('২০২৫-২০২৬');
      setDepartment('বিজ্ঞান');
      setFourthSubject('জীববিজ্ঞান');
      setSelectedCompulsorySubjects(COMPULSORY_SUBJECTS);
      setSelectedGroupSubjects([]);
      setSubjectMarks({});
    }
  }, [editingRecord]);

  const handleDepartmentChange = (newDept: Department) => {
    setDepartment(newDept);
    setSelectedGroupSubjects([]);
    // Reset or adjust fourth subject default if needed
    if (newDept === 'বিজ্ঞান') {
      setFourthSubject('জীববিজ্ঞান');
    } else if (newDept === 'মানবিক') {
      setFourthSubject('পৌরনীতি ও সুশাসন');
    } else {
      setFourthSubject('কৃষিশিক্ষা');
    }
  };

  const toggleCompulsorySubject = (sub: string) => {
    setSelectedCompulsorySubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
  };

  const toggleGroupSubject = (sub: string) => {
    setSelectedGroupSubjects((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
  };

  const handleMarkChange = (subjectName: string, value: string) => {
    const num = Math.min(100, Math.max(0, parseInt(value, 10) || 0));
    setSubjectMarks((prev) => ({
      ...prev,
      [subjectName]: num,
    }));
  };

  const handleReset = () => {
    setStudentName('');
    setClassRoll('');
    setRegNo('');
    setSession('২০২৫-২০২৬');
    setDepartment('বিজ্ঞান');
    setFourthSubject('জীববিজ্ঞান');
    setSelectedCompulsorySubjects(COMPULSORY_SUBJECTS);
    setSelectedGroupSubjects([]);
    setSubjectMarks({});
    setValidationError('');
    if (onClearEdit) onClearEdit();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!studentName.trim()) {
      setValidationError('অনুগ্রহ করে শিক্ষার্থীর নাম লিখুন।');
      return;
    }
    if (!classRoll.trim()) {
      setValidationError('অনুগ্রহ করে শ্রেণি রোল নম্বর লিখুন।');
      return;
    }
    if (!regNo.trim()) {
      setValidationError('অনুগ্রহ করে রেজিস্ট্রেশন নম্বর লিখুন।');
      return;
    }

    setValidationError('');

    const record: StudentRecord = {
      id: editingRecord ? editingRecord.id : `STU-${Date.now()}`,
      session,
      year: session,
      studentName: studentName.trim(),
      department,
      classRoll: classRoll.trim(),
      regNo: regNo.trim(),
      compulsorySubjects: selectedCompulsorySubjects,
      groupSubjects: selectedGroupSubjects,
      fourthSubject,
      subjectMarks,
      createdAt: editingRecord ? editingRecord.createdAt : new Date().toISOString(),
    };

    onSaveRecord(record);
    setShowSuccess(true);
    setTimeout(() => setShowSuccess(false), 3000);

    // Always clear form state and edit state after save
    setStudentName('');
    setClassRoll('');
    setRegNo('');
    setSelectedGroupSubjects([]);
    setSubjectMarks({});
    if (onClearEdit) onClearEdit();

    // Scroll page to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Editing Mode Banner */}
      {editingRecord && (
        <div className="p-4 bg-indigo-950/90 border border-indigo-500/50 text-indigo-200 rounded-xl flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-3">
            <Edit3 className="w-5 h-5 text-indigo-400 shrink-0" />
            <div>
              <p className="font-semibold text-sm">শিক্ষার্থী রেকর্ড তথ্য সংশোধন মোড (Editing Mode)</p>
              <p className="text-xs text-indigo-300">
                আপনি <strong className="text-white">{editingRecord.studentName}</strong> (রোল: {editingRecord.classRoll}) এর তথ্য সংশোধন করছেন।
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-1.5 bg-rose-950 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-700/60 rounded-lg text-xs font-medium transition-colors shrink-0"
          >
            সম্পাদনা বাতিল করুন
          </button>
        </div>
      )}
      {/* Institution Banner Card */}
      <div className="bg-gradient-to-r from-emerald-900/90 via-slate-900 to-slate-900 border border-emerald-700/50 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 translate-x-1/3 -translate-y-1/3 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            শিক্ষার্থী তথ্য ও বিষয় নির্বাচন ফরম
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-emerald-100 font-serif tracking-tight">
            {COLLEGE_INFO.name}
          </h2>
          <p className="text-sm text-emerald-300 font-medium">
            {COLLEGE_INFO.location}
          </p>
          <p className="text-xs text-slate-400 pt-1">
            উচ্চ মাধ্যমিক শ্রেণি - বিষয় সংমিশ্রণ ও তথ্য ব্যবস্থাপনা পোর্টাল
          </p>
        </div>
      </div>

      {/* Success Alert */}
      {showSuccess && (
        <div className="p-4 bg-emerald-950 border border-emerald-500/50 text-emerald-200 rounded-xl flex items-center justify-between shadow-lg animate-fade-in">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="font-semibold text-sm">সফলভাবে সংরক্ষিত হয়েছে!</p>
              <p className="text-xs text-emerald-300">
                শিক্ষার্থী {studentName || 'ডাটা'} এর তথ্য ডাটাবেজে যুক্ত করা হলো।
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Validation Alert */}
      {validationError && (
        <div className="p-4 bg-rose-950/80 border border-rose-500/50 text-rose-200 rounded-xl flex items-center gap-3 shadow-lg">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          <p className="text-xs font-medium">{validationError}</p>
        </div>
      )}

      {/* Data Entry Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Section 1: Exam & Student Basic Info */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-lg">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-emerald-400 text-sm font-semibold">
            <FileText className="w-4 h-4" />
            <span>১. প্রাথমিক তথ্য</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* 1. Session Dropdown */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                <span>শিক্ষাবর্ষ <span className="text-emerald-400">*</span></span>
                <span className="text-[10px] text-slate-500">ড্রপডাউন</span>
              </label>
              <select
                value={session}
                onChange={(e) => setSession(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors"
              >
                {SESSION_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Student Name Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                শিক্ষার্থীর নাম <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="যেমন: মোঃ সাব্বির রহমান"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            {/* 4. Department Dropdown */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                <span>বিভাগ <span className="text-emerald-400">*</span></span>
                <span className="text-[10px] text-slate-500">ড্রপডাউন</span>
              </label>
              <select
                value={department}
                onChange={(e) => handleDepartmentChange(e.target.value as Department)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-emerald-300 focus:outline-none focus:border-emerald-500 transition-colors"
              >
                {DEPARTMENT_OPTIONS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            {/* 5. Class Roll Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                শ্রেণি রোল <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                value={classRoll}
                onChange={(e) => setClassRoll(toEnglishDigits(e.target.value))}
                placeholder="যেমন: 101"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 transition-colors font-mono font-medium tracking-wider"
              />
            </div>

            {/* 6. Reg No Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                রেজি. নং <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                value={regNo}
                onChange={(e) => setRegNo(toEnglishDigits(e.target.value))}
                placeholder="যেমন: 1512345678"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 transition-colors font-mono font-medium tracking-wider"
              />
            </div>
          </div>
        </div>

        {/* Section 2: Compulsory Subjects */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold">
              <BookOpen className="w-4 h-4" />
              <span>২. আবশ্যিক বিষয়সমূহ (সকল শিক্ষার্থীর জন্য সমান)</span>
            </div>
            <span className="text-xs font-mono text-slate-400 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-full">
              {selectedCompulsorySubjects.length} টি নির্বাচিত বিষয়
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {COMPULSORY_SUBJECTS.map((sub, idx) => {
              const isSelected = selectedCompulsorySubjects.includes(sub);
              return (
                <div
                  key={sub}
                  onClick={() => toggleCompulsorySubject(sub)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                    isSelected
                      ? 'bg-slate-950 border-emerald-500/60 shadow-md shadow-emerald-950/20'
                      : 'bg-slate-950/40 border-slate-800/60 opacity-60 hover:opacity-90'
                  }`}
                >
                  <div className="flex items-center gap-2 overflow-hidden flex-1">
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-mono flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-emerald-500/20 text-emerald-300 font-bold' : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className={`text-xs font-medium truncate ${
                        isSelected ? 'text-slate-100 font-semibold' : 'text-slate-400'
                      }`}
                      title={sub}
                    >
                      {sub}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleCompulsorySubject(sub)}
                      className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500/30 accent-emerald-500 cursor-pointer"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 3: Department Group Subjects & Fourth Subject */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold flex-wrap">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>৩. বিভাগীয় শাখা বিষয় (বিভাগ: {department})</span>
              <span className="text-xs text-amber-300 font-normal bg-amber-950/60 border border-amber-800/60 px-2 py-0.5 rounded-md">(যেকোন 3টি বিষয় নির্বাচন করুন)</span>
            </div>
            <span className="text-xs font-mono text-slate-400 bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-full">
              {selectedGroupSubjects.length} টি নির্বাচিত বিষয়
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {currentGroupSubjects.map((sub, idx) => {
              const isSelected = selectedGroupSubjects.includes(sub);
              return (
                <div
                  key={sub}
                  onClick={() => toggleGroupSubject(sub)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                    isSelected
                      ? 'bg-slate-950 border-emerald-500/60 shadow-md shadow-emerald-950/20'
                      : 'bg-slate-950/40 border-slate-800/60 opacity-60 hover:opacity-90'
                  }`}
                >
                  <div className="flex items-center gap-2 overflow-hidden flex-1">
                    <span
                      className={`w-5 h-5 rounded-full text-[11px] font-mono flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-emerald-500/20 text-emerald-300 font-bold' : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span
                      className={`text-xs font-medium truncate ${
                        isSelected ? 'text-slate-100 font-semibold' : 'text-slate-400'
                      }`}
                      title={sub}
                    >
                      {sub}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleGroupSubject(sub)}
                      className="w-4 h-4 rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500/30 accent-emerald-500 cursor-pointer"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Fourth Subject Selection */}
          <div className="pt-4 border-t border-slate-800/80 space-y-2">
            <label className="text-xs font-medium text-slate-200 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                চতুর্থ বিষয় (4th Subject) <span className="text-emerald-400">*</span>
              </span>
              <span className="text-[10px] text-slate-500">ড্রপডাউন মেনু</span>
            </label>
            <div className="w-full">
              <select
                value={fourthSubject}
                onChange={(e) => setFourthSubject(e.target.value as FourthSubject)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-medium focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
              >
                {FOURTH_SUBJECT_OPTIONS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end bg-slate-900/80 border border-slate-800 rounded-2xl p-4 shadow-lg">
          <button
            type="submit"
            className="w-full sm:w-auto px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-lg shadow-emerald-950/50 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {editingRecord ? 'তথ্য সংশোধন আপডেট করুন' : 'ডাটা সংরক্ষণ করুন (Save)'}
          </button>
        </div>
      </form>
    </div>
  );
};
