import React, { useState, useMemo, useEffect } from 'react';
import { StudentRecord } from '../types';
import {
  COLLEGE_INFO,
  DEFAULT_SUBJECT_ROUTINES,
  DAYS_OF_WEEK,
  toEnglishDigits,
  COMPULSORY_SUBJECTS,
  parseDateForSorting,
  isDateInRange,
  getUniqueDatesFromRoutine,
} from '../data/constants';
import { RoutineRow, INITIAL_ROUTINE_ROWS, saveRoutineToFirebase } from '../lib/routineStore';
import { CollegeInfoData } from '../lib/firebase';
import {
  findRoutineForSubject,
  isSubjectInStudiedList,
  normalizeBanglaText,
} from '../utils/routineMatcher';
import {
  FileCheck,
  Printer,
  Calendar,
  Sparkles,
  CheckCircle2,
  UserCheck,
  Plus,
  Trash2,
  BookOpen,
  Link,
  Save,
  RefreshCw,
  X,
  Filter,
  FileDown,
  FileText,
  ExternalLink,
} from 'lucide-react';
import {
  exportAdmitCardsToDirectPdf,
  downloadStandaloneAdmitPrintHtml,
  printAdmitWithHiddenIframe,
  ExportAdmitPdfOptions,
} from '../utils/pdfExportHelper';

interface AdmitCardGeneratorProps {
  records: StudentRecord[];
  sharedRoutine?: RoutineRow[];
  onUpdateSharedRoutine?: (routine: RoutineRow[]) => void;
  collegeInfo?: CollegeInfoData;
}

const EXAM_OPTIONS = ['অর্ধবার্ষিক', 'বার্ষিক', 'প্রাক নির্বাচনী', 'নির্বাচনী'];
const PAPER_OPTIONS = ['২য় পত্র', '১ম পত্র'];

export const AdmitCardGenerator: React.FC<AdmitCardGeneratorProps> = ({
  records,
  sharedRoutine,
  onUpdateSharedRoutine,
  collegeInfo,
}) => {
  const currentInfo = collegeInfo || COLLEGE_INFO;
  const [examName, setExamName] = useState<string>('অর্ধবার্ষিক');
  const [examPaper, setExamPaper] = useState<string>('২য় পত্র');
  const [year, setYear] = useState<string>('২০২৪');
  const [sessionFilter, setSessionFilter] = useState<string>('সকল শিক্ষাবর্ষ');
  const [departmentFilter, setDepartmentFilter] = useState<string>('সকল বিভাগ');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [pageMarginMm, setPageMarginMm] = useState<number>(7);
  const [isGenerated, setIsGenerated] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  // Available unique academic sessions extracted from records
  const availableSessions = useMemo(() => {
    const sSet = new Set<string>();
    records.forEach((r) => {
      const s = (r.session || r.year || '').trim();
      if (s) sSet.add(s);
    });
    // Ensure primary sessions are always present
    sSet.add('২০২৫-২০২৬');
    sSet.add('২০২৪-২০২৫');
    return Array.from(sSet).sort((a, b) => b.localeCompare(a));
  }, [records]);

  // Student count helper for session options
  const getSessionStudentCount = (sess: string): number => {
    if (sess === 'সকল শিক্ষাবর্ষ' || sess === 'all') return records.length;
    return records.filter((r) => {
      const s = (r.session || r.year || '').trim();
      return (
        s === sess.trim() ||
        toEnglishDigits(s) === toEnglishDigits(sess.trim())
      );
    }).length;
  };

  // Load saved form settings from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('admit_card_form_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.examName) setExamName(parsed.examName);
        if (parsed.examPaper) {
          setExamPaper(parsed.examPaper);
        } else {
          setExamPaper('২য় পত্র');
        }
        if (parsed.year) setYear(parsed.year);
        if (parsed.sessionFilter) setSessionFilter(parsed.sessionFilter);
        if (parsed.departmentFilter) setDepartmentFilter(parsed.departmentFilter);
        if (parsed.startDate !== undefined) setStartDate(parsed.startDate);
        if (parsed.endDate !== undefined) setEndDate(parsed.endDate);
        if (parsed.pageMarginMm !== undefined) setPageMarginMm(Number(parsed.pageMarginMm));
      }
    } catch (e) {
      console.error('Failed to load admit card form settings from localStorage:', e);
    }
  }, []);

  // Routine schedule state (synced with Attendance Card & Firebase)
  const [localRoutines, setLocalRoutines] = useState<RoutineRow[]>(INITIAL_ROUTINE_ROWS);
  const currentRoutine = sharedRoutine && sharedRoutine.length > 0 ? sharedRoutine : localRoutines;

  const updateRoutine = (newRoutine: RoutineRow[]) => {
    if (onUpdateSharedRoutine) {
      onUpdateSharedRoutine(newRoutine);
    } else {
      setLocalRoutines(newRoutine);
    }
  };

  // The exact routine schedule rows filled in by the user in the palette (তারিখ, বার ও বিষয়)
  const filledRoutineRows = useMemo(() => {
    const valid = currentRoutine.filter(
      (r) => (r.subject && r.subject.trim() !== '') || (r.date && r.date.trim() !== '')
    );
    return valid.length > 0 ? valid : currentRoutine;
  }, [currentRoutine]);

  // Unique sorted dates extracted from the routine
  const routineDates = useMemo(() => {
    return getUniqueDatesFromRoutine(currentRoutine);
  }, [currentRoutine]);

  // Default group subjects mapping by department
  const defaultGroupByDept: Record<string, string[]> = useMemo(
    () => ({
      'বিজ্ঞান': ['পদার্থবিজ্ঞান', 'রসায়ন', 'গণিত'],
      'ব্যবসায় শিক্ষা': ['হিসাববিজ্ঞান', 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা', 'উৎপাদন ব্যবস্থাপনা ও বিপণন'],
      'মানবিক': ['পৌরনীতি ও সুশাসন', 'অর্থনীতি', 'যুক্তিবিদ্যা'],
    }),
    []
  );

  // Helper to get exact studied subjects list ("পঠিত বিষয়ের তালিকা:")
  const getStudentStudiedSubjects = (student: StudentRecord): string[] => {
    const comp =
      student.compulsorySubjects && student.compulsorySubjects.length > 0
        ? student.compulsorySubjects
        : COMPULSORY_SUBJECTS;
    const group =
      student.groupSubjects && student.groupSubjects.length > 0
        ? student.groupSubjects
        : defaultGroupByDept[student.department] || [];
    return [...comp, ...group];
  };

  // Standard pool of elective subjects by department to guarantee exactly 7 subjects
  const defaultElectivesByDept: Record<string, string[]> = useMemo(
    () => ({
      'বিজ্ঞান': ['পদার্থবিজ্ঞান', 'রসায়ন', 'উচ্চতর গণিত', 'জীববিজ্ঞান', 'কৃষিশিক্ষা', 'পরিসংখ্যান'],
      'ব্যবসায় শিক্ষা': ['হিসাববিজ্ঞান', 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা', 'উৎপাদন ব্যবস্থাপনা ও বিপণন', 'ফিন্যান্স, ব্যাংকিং ও বীমা', 'কৃষিশিক্ষা'],
      'মানবিক': ['পৌরনীতি ও সুশাসন', 'অর্থনীতি', 'যুক্তিবিদ্যা', 'সমাজবিজ্ঞান', 'ইতিহাস', 'কৃষিশিক্ষা', 'ভূগোল'],
    }),
    []
  );

  // Helper to get all subjects for a student: studied subjects ("পঠিত বিষয়ের তালিকা:") + fourth subject ("চতুর্থ বিষয়:")
  // মোট বিষয়: 7 টি (সবসময় নিশ্চিতভাবে ঠিক ৭টি অনন্য বিষয় থাকবে)
  const getStudentAllExamSubjects = (student: StudentRecord): string[] => {
    const studied = getStudentStudiedSubjects(student);
    const all = [...studied];
    if (
      student.fourthSubject &&
      student.fourthSubject.trim() &&
      student.fourthSubject.trim() !== 'নাই'
    ) {
      const fourth = student.fourthSubject.trim();
      if (!isSubjectInStudiedList(fourth, all)) {
        all.push(fourth);
      }
    }

    // যদি কোনো কারণে ৭টির কম বিষয় থাকে, সংশ্লিষ্ট বিভাগের বিষয় দিয়ে ৭টি বিষয় পূর্ণ করা হবে
    const deptPool = defaultElectivesByDept[student.department] || defaultElectivesByDept['বিজ্ঞান'];
    for (const sub of deptPool) {
      if (all.length >= 7) break;
      if (!isSubjectInStudiedList(sub, all)) {
        all.push(sub);
      }
    }

    // সাধারণ ব্যাকআপ বিষয়
    const fallbackPool = ['কৃষিশিক্ষা', 'ভূগোল', 'পরিসংখ্যান', 'সমাজবিজ্ঞান'];
    for (const sub of fallbackPool) {
      if (all.length >= 7) break;
      if (!isSubjectInStudiedList(sub, all)) {
        all.push(sub);
      }
    }

    return all.slice(0, 7);
  };

  // Helper to detect Information and Communication Technology (ICT) subject
  const isIctSubject = (name: string): boolean => {
    if (!name || !name.trim()) return false;
    const clean = name.trim().toLowerCase();
    return (
      clean.includes('তথ্য') ||
      clean.includes('আইসিটি') ||
      clean.includes('ict') ||
      clean.includes('যোগাযোগ প্রযুক্তি')
    );
  };

  // Compile the exact routine schedule rows for this student:
  // Exactly the subjects in "পঠিত বিষয়ের তালিকা:" AND "চতুর্থ বিষয়:" (মোট ৭টি বিষয়)
  // তথ্য ও যোগাযোগ প্রযুক্তি তে কোন পত্র হবে না, কিন্তু অন্য সকল বিষয় এর ২য় পত্র হবে
  // তারিখের উর্ধ্বক্রম অনুসারে (বার, বিষয়ের নাম ও পত্র) সাজানো হবে
  const getStudentAdmitRoutineRows = (student: StudentRecord): RoutineRow[] => {
    const allSubjects = getStudentAllExamSubjects(student);

    const rows = allSubjects.map((subName, idx) => {
      // Extract clean base name without existing paper suffixes
      const cleanBase = subName
        .replace(/\s*\(?\s*(১ম|২য়|২য়|1st|2nd)\s*(পত্র|paper)?\s*\)?/gi, '')
        .trim();

      const isIct = isIctSubject(subName) || isIctSubject(cleanBase);
      const baseSubject = cleanBase || subName;

      let subjectWithPaper = '';
      if (isIct) {
        // তথ্য ও যোগাযোগ প্রযুক্তি তে কোন পত্র হবে না
        subjectWithPaper = baseSubject;
      } else {
        // অন্য সকল বিষয় এর ২য় পত্র হবে
        const paper = examPaper || '২য় পত্র';
        subjectWithPaper = `${baseSubject} ${paper}`.trim();
      }

      const schedule = findRoutineForSubject(subjectWithPaper, filledRoutineRows);

      return {
        id: `routine-${student.id}-${idx}-${subName}`,
        date: schedule.date,
        day: schedule.day,
        subject: subjectWithPaper,
        sortOrder: idx,
      };
    });

    // তারিখের উর্ধ্বক্রম অনুসারে সাজানো (Ascending Date Order)
    const sorted = rows.sort((a, b) => {
      const timeA = parseDateForSorting(a.date);
      const timeB = parseDateForSorting(b.date);
      if (timeA !== timeB) return timeA - timeB;
      return a.sortOrder - b.sortOrder;
    });

    // সকল শিক্ষার্থীর জন্য নিশ্চিতভাবে ক্রম ৭ পর্যন্ত বিষয়সূচি থাকবে
    return sorted;
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      updateRoutine(currentRoutine);
      await saveRoutineToFirebase(currentRoutine);
      try {
        localStorage.setItem(
          'admit_card_form_settings',
          JSON.stringify({
            examName,
            examPaper,
            year,
            sessionFilter,
            departmentFilter,
            startDate,
            endDate,
            pageMarginMm,
          })
        );
      } catch (err) {
        console.error('Failed to save settings to localStorage:', err);
      }
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
      }, 3000);
    } catch (error) {
      console.error('Error saving routine:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Handler to update routine items
  const handleUpdateRoutineItem = (id: string, field: keyof RoutineRow, value: string) => {
    const updated = currentRoutine.map((item) =>
      item.id === id ? { ...item, [field]: value } : item
    );
    setLocalRoutines(updated);
    updateRoutine(updated);
  };

  const handleAddRoutineRow = () => {
    const newId = Date.now().toString();
    const updated: RoutineRow[] = [
      ...currentRoutine,
      { id: newId, subject: '', date: '১০/০৫/২০২৪', day: 'রবিবার' },
    ];
    setLocalRoutines(updated);
    updateRoutine(updated);
  };

  const handleRemoveRoutineRow = (id: string, index?: number) => {
    const updated = currentRoutine.filter((item, idx) => {
      if (id && item.id === id) return false;
      if (index !== undefined && idx === index) return false;
      return true;
    });
    setLocalRoutines(updated);
    updateRoutine(updated);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerated(true);
    setTimeout(() => {
      const el = document.getElementById('admit-cards-print-area');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  const [isExportingPDF, setIsExportingPDF] = useState<boolean>(false);
  const [isExportingDirectPdf, setIsExportingDirectPdf] = useState<boolean>(false);
  const [pdfProgressText, setPdfProgressText] = useState<string>('');
  const [showPdfModal, setShowPdfModal] = useState<boolean>(false);

  // Helper to extract clean numeric roll number
  const getNumericRoll = (roll: string | number | undefined): number => {
    if (roll === undefined || roll === null) return 0;
    const eng = toEnglishDigits(String(roll)).trim();
    const digitsOnly = eng.replace(/\D/g, '');
    const num = parseInt(digitsOnly, 10);
    return isNaN(num) ? 0 : num;
  };

  // Filter student records based on department, student selection, and academic session
  const filteredStudents = useMemo(() => {
    const matched = records.filter((student) => {
      // 1. Department Filter
      const matchesDept = departmentFilter === 'সকল বিভাগ' || student.department === departmentFilter;

      // 2. Specific Student Filter
      const matchesStudent = selectedStudentId === 'all' || student.id === selectedStudentId;

      // 3. Academic Session Filter (শিক্ষাবর্ষ ফিল্টার)
      const isAllSession =
        !sessionFilter ||
        sessionFilter === 'সকল শিক্ষাবর্ষ' ||
        sessionFilter === 'all';
      const studentSession = (student.session || student.year || '').trim();
      const matchesSession =
        isAllSession ||
        studentSession === sessionFilter.trim() ||
        toEnglishDigits(studentSession) === toEnglishDigits(sessionFilter.trim());

      return matchesDept && matchesStudent && matchesSession;
    });
    return matched.sort((a, b) => {
      const rollA = getNumericRoll(a.classRoll);
      const rollB = getNumericRoll(b.classRoll);
      if (rollA !== rollB) return rollA - rollB;
      return String(a.classRoll).localeCompare(String(b.classRoll), undefined, { numeric: true });
    });
  }, [records, departmentFilter, selectedStudentId, sessionFilter]);

  // Group into pairs for 2-cards per A4 page layout
  const studentPairs = useMemo(() => {
    const pairs: StudentRecord[][] = [];
    for (let i = 0; i < filteredStudents.length; i += 2) {
      pairs.push(filteredStudents.slice(i, i + 2));
    }
    return pairs;
  }, [filteredStudents]);

  const admitExportOptions: ExportAdmitPdfOptions = useMemo(
    () => ({
      students: filteredStudents,
      collegeInfo: currentInfo,
      examName,
      examPaper,
      year,
      session: sessionFilter,
      startDate,
      endDate,
      marginMm: pageMarginMm,
      getStudentStudiedSubjects,
      getStudentAdmitRoutineRows,
      isSubjectInStudiedList,
    }),
    [
      filteredStudents,
      currentInfo,
      examName,
      examPaper,
      year,
      sessionFilter,
      startDate,
      endDate,
      pageMarginMm,
      currentRoutine,
      filledRoutineRows,
    ]
  );

  // 1. Direct PDF Download (.pdf file download)
  const handleDirectPdfDownload = async () => {
    setIsExportingDirectPdf(true);
    setPdfProgressText('PDF প্রস্তুত হচ্ছে... পাতা বিন্যাস করা হচ্ছে');
    try {
      const ok = await exportAdmitCardsToDirectPdf(admitExportOptions, (msg) => {
        setPdfProgressText(msg);
      });
      if (!ok) {
        // Fallback to standalone HTML download
        downloadStandaloneAdmitPrintHtml(admitExportOptions);
      }
    } catch (err) {
      console.error('Direct PDF export error:', err);
      downloadStandaloneAdmitPrintHtml(admitExportOptions);
    } finally {
      setTimeout(() => {
        setIsExportingDirectPdf(false);
        setPdfProgressText('');
      }, 2500);
    }
  };

  // 2. Download Standalone Offline Printable HTML (.html file)
  const handleDownloadOfflineHtml = () => {
    downloadStandaloneAdmitPrintHtml(admitExportOptions);
  };

  // 3. Print via hidden iframe (bypasses iframe restrictions and popup blockers)
  const handleHiddenIframePrint = async () => {
    setIsExportingPDF(true);
    try {
      await printAdmitWithHiddenIframe(admitExportOptions);
    } catch (err) {
      console.error('Print error:', err);
      window.print();
    } finally {
      setIsExportingPDF(false);
    }
  };

  const handlePrint = () => {
    setIsGenerated(true);
    handleHiddenIframePrint();
  };

  const handleExportPDF = () => {
    setShowPdfModal(true);
  };

  const renderAdmitCard = (student: StudentRecord) => {
    const studiedSubjects = getStudentStudiedSubjects(student);
    const routineRows = getStudentAdmitRoutineRows(student);
    const studiedListStr = studiedSubjects.join(', ') || 'নির্ধারিত নয়';
    const fourthSub = student.fourthSubject || 'নাই';

    return (
      <div className="bg-white text-black p-3.5 sm:p-4 print:p-2.5 rounded-xl border-2 border-black font-sans flex flex-col justify-between print:rounded-none card-print-box text-xs w-full h-full shadow-md print:shadow-none box-border">
        {/* 1. Header */}
        <div className="text-center border-b-2 border-black pb-2 print:pb-1">
          <h2 className="text-lg sm:text-xl print:text-[17px] font-extrabold font-serif text-black tracking-wide leading-tight">
            {currentInfo.name}
          </h2>
          <div className="flex items-center justify-center gap-2 mt-0.5">
            <span className="bg-black text-white text-[10px] print:text-[9.5px] font-extrabold uppercase tracking-widest font-mono px-2.5 py-0.5 rounded-full">
              ADMIT CARD • প্রবেশপত্র
            </span>
            <span className="text-xs print:text-[10px] font-bold text-black">
              {currentInfo.location}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between mt-1.5 print:mt-1 pt-1.5 print:pt-0.5 border-t border-slate-400 font-bold text-black gap-1 text-[11px] print:text-[9.5px]">
            <span>
              পরীক্ষার নাম:{' '}
              <strong className="font-extrabold text-black">
                {examName} {examPaper ? `(${examPaper})` : ''}
              </strong>
            </span>
            <span>
              শিক্ষাবর্ষ:{' '}
              <strong className="font-extrabold text-black font-mono">
                {student.session || student.year || '২০২৫-২০২৬'}
              </strong>
            </span>
            <span>
              সাল: <strong className="font-extrabold text-black font-mono">{year}</strong>
            </span>
            <span>
              বিভাগ: <strong className="font-extrabold text-black">{student.department}</strong>
            </span>
          </div>
        </div>

        {/* 2. Student Info Details */}
        <div className="bg-slate-50 print:bg-white border-2 border-black p-2 print:p-1.5 rounded-lg print:rounded text-black text-xs print:text-[9.5px] my-1.5 print:my-1">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 print:gap-1.5 border-b border-slate-300 pb-1.5 print:pb-1">
            <div>
              <span className="text-black block text-[10px] print:text-[9px] font-extrabold">
                পরীক্ষার্থীর নাম:
              </span>
              <span className="font-extrabold text-black text-xs sm:text-sm print:text-[10.5px] uppercase truncate block">
                {student.studentName}
              </span>
            </div>
            <div>
              <span className="text-black block text-[10px] print:text-[9px] font-extrabold">
                শ্রেণির রোল:
              </span>
              <span className="font-extrabold font-mono text-black text-xs sm:text-sm print:text-[11.5px] block">
                {student.classRoll}
              </span>
            </div>
            <div>
              <span className="text-black block text-[10px] print:text-[9px] font-extrabold">
                রেজিস্ট্রেশন নম্বর:
              </span>
              <span className="font-extrabold font-mono text-black text-xs print:text-[10.5px] block">
                {student.regNo}
              </span>
            </div>
            <div>
              <span className="text-black block text-[10px] print:text-[9px] font-extrabold">
                শাখা / গ্রুপ:
              </span>
              <span className="font-extrabold text-black text-xs print:text-[10.5px] block">
                {student.department}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] print:text-[9.5px] pt-1">
            <div className="flex-1 truncate">
              <span className="text-black font-extrabold">পঠিত বিষয়সমূহ: </span>
              <strong className="font-extrabold text-black">{studiedListStr}</strong>
            </div>
            <div className="text-right flex items-center justify-end gap-2 shrink-0">
              <span>
                <span className="text-black font-extrabold">৪র্থ বিষয়: </span>
                <strong className="font-extrabold text-black">{fourthSub}</strong>
              </span>
              <span className="bg-slate-200 px-1.5 py-0.5 rounded font-extrabold text-black text-[9.5px] print:text-[8.5px] border border-slate-400">
                মোট বিষয়: {routineRows.length}টি
              </span>
            </div>
          </div>
        </div>

        {/* 3. Routine Schedule Table */}
        <div className="overflow-hidden my-1 print:my-0.5">
          <table className="w-full text-xs print:text-[9px] border-collapse border-2 border-black text-black">
            <thead>
              <tr className="bg-slate-200 print:bg-slate-200 text-black border-b-2 border-black text-[10.5px] print:text-[9px] font-extrabold">
                <th className="py-1 px-1 border-r border-black w-8 text-center">ক্রম</th>
                <th className="py-1 px-2 border-r border-black text-left">বিষয়ের নাম ও পত্র</th>
                <th className="py-1 px-1 border-r border-black w-24 text-center">তারিখ</th>
                <th className="py-1 px-1 border-black w-20 text-center">বার</th>
              </tr>
            </thead>
            <tbody>
              {routineRows.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-2 text-center text-black italic font-bold">
                    কোনো বিষয়সূচি পাওয়া যায়নি
                  </td>
                </tr>
              ) : (
                routineRows.map((rItem, idx) => {
                  const isFourth =
                    Boolean(student.fourthSubject) &&
                    String(student.fourthSubject) !== 'নাই' &&
                    Boolean(rItem.subject) &&
                    isSubjectInStudiedList(rItem.subject, [String(student.fourthSubject)]);

                  return (
                    <tr
                      key={rItem.id || idx}
                      className={`border-b border-black text-black ${
                        isFourth ? 'bg-emerald-50/50 print:bg-transparent' : ''
                      }`}
                    >
                      <td className="py-0.5 px-1 border-r border-black text-center font-mono font-bold">
                        {idx + 1}
                      </td>
                      <td className="py-0.5 px-2 border-r border-black font-bold">
                        <span>{rItem.subject}</span>
                        {isFourth && !rItem.subject.includes('৪র্থ') && (
                          <span className="text-[9px] print:text-[8px] text-black font-extrabold ml-1">
                            (৪র্থ বিষয়)
                          </span>
                        )}
                      </td>
                      <td className="py-0.5 px-1 border-r border-black text-center font-mono font-bold">
                        {rItem.date}
                      </td>
                      <td className="py-0.5 px-1 border-black text-center font-bold">
                        {rItem.day}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* নিয়মাবলী (Rules / Instructions) */}
        <div className="my-1.5 print:my-1 border border-black rounded p-2 print:p-1.5 bg-slate-50 print:bg-white text-black">
          <div className="font-extrabold text-[12px] sm:text-[13px] print:text-[10.5px] text-black mb-1 underline">
            নিয়মাবলী
          </div>
          <div className="flex flex-col gap-1 text-[11px] sm:text-[11.5px] print:text-[9.5px] font-bold text-black leading-snug">
            <div>(১) পরীক্ষা শুরুর ৩০ মিনিট পূর্বে পরীক্ষা কেন্দ্রে পৌছাবে।</div>
            <div>(২) পরীক্ষার ফিস বকেয়া থাকলে পরীক্ষা শুরুর পূর্বে জমা দিবে।</div>
            <div>(৩) পরীক্ষার হলে শিক্ষার্থীর নির্ধারিত কক্ষের নির্ধারিত আসন গ্রহন করবে।</div>
            <div>(৪) পরীক্ষা শুরুর পূর্বে প্রয়োজনীয় উপকরণ (কলম, পেন্সিল, রুলার,ক্যালকুলেটর) সাথে রাখবে।</div>
          </div>
        </div>

        {/* নিয়মাবলী ও স্বাক্ষরের মধ্যবর্তী পর্যাপ্ত ফাঁকা স্থান (Large gap for signatures) */}
        <div className="flex-1 min-h-[25px] sm:min-h-[35px] print:min-h-[18px]" />

        {/* 4. Signatures Section */}
        <div className="pt-2 print:pt-1 flex justify-between items-end text-xs print:text-[9.5px] font-extrabold text-black">
          <div className="text-center space-y-1">
            <div className="w-32 sm:w-40 border-b border-dashed border-black mb-1" />
            <span>শ্রেণি শিক্ষকের স্বাক্ষর</span>
          </div>
          <div className="text-center space-y-1">
            <div className="w-32 sm:w-40 border-b border-dashed border-black mb-1" />
            <span>পরীক্ষা আহবায়কের স্বাক্ষর</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Header Bar (Hidden during Print) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800 no-print">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
            <FileCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
              অ্যাডমিট কার্ড জেনারেটর (Admit Card)
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              পরীক্ষার রুটিন, বিষয়, তারিখ ও বার সংযুক্ত করে A4 সাইজ কাগজে ২টি করে অ্যাডমিট কার্ড প্রস্তুত করুন ({filteredStudents.length} জন শিক্ষার্থী{sessionFilter !== 'সকল শিক্ষাবর্ষ' ? ` • ${sessionFilter}` : ''})
            </p>
          </div>
        </div>

        {filteredStudents.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadOfflineHtml}
              className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-sky-300 hover:text-sky-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
              title="অফলাইন প্রিন্টযোগ্য ফাইল (.html) ডাউনলোড করুন"
            >
              <FileText className="w-4 h-4 text-sky-400" />
              <span className="hidden sm:inline">অফলাইন ফাইল (.html)</span>
            </button>

            <button
              type="button"
              onClick={handleExportPDF}
              disabled={isExportingPDF || isExportingDirectPdf}
              className="flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 text-white font-bold px-4 py-2 rounded-xl transition-all shadow-lg shadow-rose-950/50 cursor-pointer active:scale-95 text-xs sm:text-sm disabled:opacity-50"
              title="অ্যাডমিট কার্ডগুলো সরাসরি পিডিএফ হিসেবে এক্সপোর্ট / সংরক্ষণ করুন"
            >
              {isExportingDirectPdf ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              disabled={isExportingPDF}
              className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold px-4 py-2 rounded-xl transition-all shadow-lg shadow-emerald-950/50 cursor-pointer active:scale-95 text-xs sm:text-sm disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট করুন (Print A4)</span>
            </button>
          </div>
        )}
      </div>

      {/* PDF Export & Print Options Modal */}
      {showPdfModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 no-print animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 sm:p-6 max-w-xl w-full shadow-2xl space-y-5 text-slate-200">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5 text-emerald-400 font-bold text-base">
                <FileDown className="w-5 h-5 text-rose-500" />
                <div>
                  <div className="text-slate-100 text-sm sm:text-base font-bold">
                    অ্যাডমিট কার্ড PDF এক্সপোর্ট ও প্রিন্ট
                  </div>
                  <div className="text-[11px] text-slate-400 font-normal">
                    {filteredStudents.length} জন শিক্ষার্থী{sessionFilter !== 'সকল শিক্ষাবর্ষ' ? ` • শিক্ষাবর্ষ: ${sessionFilter}` : ''} • মোট {studentPairs.length} টি A4 পাতা • রোল নম্বর অনুযায়ী সাজানো
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPdfModal(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Live progress banner */}
            {pdfProgressText && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-2.5 text-xs text-emerald-300">
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-400 shrink-0" />
                <span className="font-medium">{pdfProgressText}</span>
              </div>
            )}

            {/* Export Method Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {/* Option 1: Direct .PDF Download */}
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-rose-500/30 hover:border-rose-500/60 transition-colors flex flex-col justify-between space-y-2.5">
                <div>
                  <div className="flex items-center gap-2 font-bold text-rose-400 mb-1">
                    <FileDown className="w-4 h-4" />
                    <span>১. সরাসরি PDF ফাইল (.pdf)</span>
                  </div>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    সব শিক্ষার্থীদের অ্যাডমিট কার্ড একক PDF ফাইলে রূপান্তরিত হয়ে সরাসরি আপনার ডিভাইসে ডাউনলোড হবে।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDirectPdfDownload}
                  disabled={isExportingDirectPdf}
                  className="w-full py-2 px-3 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 text-xs"
                >
                  {isExportingDirectPdf ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>PDF তৈরি হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="w-3.5 h-3.5" />
                      <span>সরাসরি PDF ডাউনলোড</span>
                    </>
                  )}
                </button>
              </div>

              {/* Option 2: Offline Printable HTML */}
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-sky-500/30 hover:border-sky-500/60 transition-colors flex flex-col justify-between space-y-2.5">
                <div>
                  <div className="flex items-center gap-2 font-bold text-sky-400 mb-1">
                    <FileText className="w-4 h-4" />
                    <span>২. অফলাইন প্রিন্ট ফাইল (.html)</span>
                  </div>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    ১ সেকেন্ডে ডাউনলোড। অফলাইনে যেকোনো ব্রাউজারে খুলুন এবং ভেক্টর কোয়ালিটিতে নিখুঁত সেভ বা প্রিন্ট করুন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadOfflineHtml}
                  className="w-full py-2 px-3 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-xs"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>অফলাইন ফাইল নামান</span>
                </button>
              </div>

              {/* Option 3: Browser Print / Save as PDF */}
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-emerald-500/30 hover:border-emerald-500/60 transition-colors flex flex-col justify-between space-y-2.5">
                <div>
                  <div className="flex items-center gap-2 font-bold text-emerald-400 mb-1">
                    <Printer className="w-4 h-4" />
                    <span>৩. ব্রাউজারে সরাসরি প্রিন্ট</span>
                  </div>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    আইফ্রেম-নিরাপদ সিস্টেমে প্রিন্ট প্রিভিউ ওপেন করুন এবং <strong>Save as PDF</strong> সিলেক্ট করুন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleHiddenIframePrint}
                  disabled={isExportingPDF}
                  className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 text-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>প্রিন্ট প্রিভিউ খুলুন</span>
                </button>
              </div>

              {/* Option 4: Open in New Fullscreen Tab */}
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-purple-500/30 hover:border-purple-500/60 transition-colors flex flex-col justify-between space-y-2.5">
                <div>
                  <div className="flex items-center gap-2 font-bold text-purple-400 mb-1">
                    <ExternalLink className="w-4 h-4" />
                    <span>৪. নতুন ফুলস্ক্রিন ট্যাবে যান</span>
                  </div>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    আইফ্রেম ফ্রেমওয়ার্ক ছাড়া মূল ব্রাউজার উইন্ডোতে ফুলস্ক্রিন আকারে প্রিন্ট ও সেভ করুন।
                  </p>
                </div>
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 px-3 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>নতুন ট্যাবে খুলুন</span>
                </a>
              </div>
            </div>

            {/* Quick tips */}
            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <p className="font-semibold text-slate-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                ব্রাউজারে প্রিন্ট করার সময় জরুরি নির্দেশনা:
              </p>
              <p className="pl-5">
                প্রিন্ট ডায়ালগ আসলে Destination এ <strong>"Save as PDF"</strong> নির্বাচন করুন, পেপার সাইজ <strong>"A4"</strong> এবং Layout <strong>"Portrait"</strong> নিশ্চিত করুন।
              </p>
            </div>

            <div className="flex items-center justify-end pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowPdfModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Control Form / Palette (Hidden during Print) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 no-print shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
            <Sparkles className="w-4 h-4" />
            <span>অ্যাডমিট কার্ড তথ্য ও পরীক্ষা নির্বাচন</span>
          </div>
          <div className="flex items-center gap-2">
            {sessionFilter !== 'সকল শিক্ষাবর্ষ' && (
              <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full font-mono font-medium">
                {sessionFilter}
              </span>
            )}
            <span className="text-xs text-slate-400 font-mono">
              মোট শিক্ষার্থী: {filteredStudents.length} জন
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
            {/* Exam Name Dropdown */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                <span>পরীক্ষার নাম <span className="text-emerald-400">*</span></span>
              </label>
              <select
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
              >
                {EXAM_OPTIONS.map((exam) => (
                  <option key={exam} value={exam}>
                    {exam}
                  </option>
                ))}
              </select>
            </div>

            {/* Exam Paper Dropdown */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                <span>পরীক্ষার পত্র <span className="text-emerald-400">*</span></span>
              </label>
              <select
                value={examPaper}
                onChange={(e) => setExamPaper(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
              >
                {PAPER_OPTIONS.map((paper) => (
                  <option key={paper} value={paper}>
                    {paper}
                  </option>
                ))}
              </select>
            </div>

            {/* Year Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                <span>সাল <span className="text-emerald-400">*</span></span>
              </label>
              <input
                type="text"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="যেমন: ২০২৪"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-mono focus:outline-none focus:border-emerald-500 transition-colors"
                required
              />
            </div>

            {/* Academic Session Filter (শিক্ষাবর্ষ নির্বাচন) */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center justify-between">
                <span>শিক্ষাবর্ষ নির্বাচন</span>
                {sessionFilter !== 'সকল শিক্ষাবর্ষ' && (
                  <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded">
                    সক্রিয়
                  </span>
                )}
              </label>
              <select
                value={sessionFilter}
                onChange={(e) => {
                  setSessionFilter(e.target.value);
                  setSelectedStudentId('all');
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-medium focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
              >
                <option value="সকল শিক্ষাবর্ষ">সকল শিক্ষাবর্ষ ({records.length} জন)</option>
                {availableSessions.map((sess) => {
                  const count = getSessionStudentCount(sess);
                  return (
                    <option key={sess} value={sess}>
                      {sess} ({count} জন)
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Department Filter */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                বিভাগ ফিল্টার
              </label>
              <select
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setSelectedStudentId('all');
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
              >
                <option value="সকল বিভাগ">সকল বিভাগ</option>
                <option value="বিজ্ঞান">বিজ্ঞান</option>
                <option value="মানবিক">মানবিক</option>
                <option value="ব্যবসায় শিক্ষা">ব্যবসায় শিক্ষা</option>
              </select>
            </div>

            {/* Specific Student Filter */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                শিক্ষার্থী নির্বাচন
              </label>
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
              >
                <option value="all">
                  সকল শিক্ষার্থী (
                  {
                    records.filter((s) => {
                      const matchesDept =
                        departmentFilter === 'সকল বিভাগ' || s.department === departmentFilter;
                      const isAllSession =
                        !sessionFilter ||
                        sessionFilter === 'সকল শিক্ষাবর্ষ' ||
                        sessionFilter === 'all';
                      const sSession = (s.session || s.year || '').trim();
                      const matchesSession =
                        isAllSession ||
                        sSession === sessionFilter.trim() ||
                        toEnglishDigits(sSession) === toEnglishDigits(sessionFilter.trim());
                      return matchesDept && matchesSession;
                    }).length
                  }{' '}
                  জন)
                </option>
                {records
                  .filter((s) => {
                    const matchesDept =
                      departmentFilter === 'সকল বিভাগ' || s.department === departmentFilter;
                    const isAllSession =
                      !sessionFilter ||
                      sessionFilter === 'সকল শিক্ষাবর্ষ' ||
                      sessionFilter === 'all';
                    const sSession = (s.session || s.year || '').trim();
                    const matchesSession =
                      isAllSession ||
                      sSession === sessionFilter.trim() ||
                      toEnglishDigits(sSession) === toEnglishDigits(sessionFilter.trim());
                    return matchesDept && matchesSession;
                  })
                  .map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.studentName} (রোল: {student.classRoll})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Date Range Filter Section (নির্দিষ্ট তারিখের রেঞ্জ ফিল্টার) */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                <Filter className="w-3.5 h-3.5" />
                <span>নির্দিষ্ট তারিখের রেঞ্জ ফিল্টার (ঐচ্ছিক)</span>
              </div>
              {(startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                  }}
                  className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  <span>রেঞ্জ ফিল্টার মুছুন (সকল তারিখ)</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Start Date */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
                  <span>শুরুর তারিখ (হতে)</span>
                  {startDate && <span className="text-[10px] text-emerald-400">সক্রিয়</span>}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    placeholder="যেমন: ১০/০৫/২০২৪"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  <select
                    value={routineDates.includes(startDate) ? startDate : ''}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-emerald-500 cursor-pointer shrink-0"
                    title="রুটিন থেকে শুরুর তারিখ বাছাই"
                  >
                    <option value="">বাছাই</option>
                    {routineDates.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* End Date */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400 flex items-center justify-between">
                  <span>শেষ তারিখ (পর্যন্ত)</span>
                  {endDate && <span className="text-[10px] text-emerald-400">সক্রিয়</span>}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    placeholder="যেমন: ১২/০৫/২০২৪"
                    className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                  <select
                    value={routineDates.includes(endDate) ? endDate : ''}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-emerald-500 cursor-pointer shrink-0"
                    title="রুটিন থেকে শেষ তারিখ বাছাই"
                  >
                    <option value="">বাছাই</option>
                    {routineDates.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {(startDate || endDate) && (
              <p className="text-[11px] text-slate-400 flex items-center gap-1.5 bg-emerald-950/30 border border-emerald-900/40 rounded-lg px-2.5 py-1 text-emerald-300">
                <span>📌 ফিল্টার প্রযোজ্য:</span>
                <strong>
                  {startDate ? startDate : 'শুরু'} হতে {endDate ? endDate : 'সর্বশেষ'}
                </strong>
                <span>তারিখের বিষয়ের তালিকা প্রদর্শিত হবে।</span>
              </p>
            )}
          </div>

          {/* Subject Routine Schedule Management Section (তারিখ, বার ও বিষয়) */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
              <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs sm:text-sm">
                <Calendar className="w-4 h-4 shrink-0" />
                <span>রুটিন ও বিষয়ের তালিকা (তারিখ, বার ও বিষয়সূচি)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full font-medium">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  অ্যাটেনডেন্স কার্ডের সাথে সরাসরি সিঙ্কযুক্ত
                </span>
                <span className="text-[11px] font-mono text-slate-300 bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-full">
                  {currentRoutine.length} টি বিষয়
                </span>
              </div>
            </div>

            <div className="p-2.5 bg-emerald-950/20 border border-emerald-800/30 rounded-lg text-xs text-emerald-300/90 flex items-start gap-2">
              <Link className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>অ্যাটেনডেন্স কার্ড ইন্টিগ্রেশন:</strong> অ্যাটেনডেন্স কার্ডে সংযুক্ত যেকোনো বিষয়ের তারিখ, বার ও নাম এখানে সরাসরি যুক্ত হয়েছে এবং রিয়েল-টাইমে আপডেট থাকে।
              </span>
            </div>

            <div className="max-h-60 overflow-y-auto pr-1 space-y-2 divide-y divide-slate-800/50">
              <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold text-slate-400 px-1 pb-1">
                <div className="col-span-4 sm:col-span-4">বিষয়ের নাম</div>
                <div className="col-span-4 sm:col-span-4">তারিখ (যেমন: ১০/০৫/২০২৪)</div>
                <div className="col-span-3 sm:col-span-3">বার</div>
                <div className="col-span-1 text-center">মুছুন</div>
              </div>

              {currentRoutine.map((item, index) => (
                <div key={item.id || `admit-routine-${index}`} className="grid grid-cols-12 gap-2 items-center pt-2">
                  <div className="col-span-4 sm:col-span-4">
                    <input
                      type="text"
                      value={item.subject}
                      onChange={(e) => handleUpdateRoutineItem(item.id, 'subject', e.target.value)}
                      placeholder="বিষয়ের নাম"
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-4">
                    <input
                      type="text"
                      value={item.date}
                      onChange={(e) => handleUpdateRoutineItem(item.id, 'date', e.target.value)}
                      placeholder="যেমন: ১০/০৫/২০২৪"
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 font-mono"
                    />
                  </div>
                  <div className="col-span-3 sm:col-span-3">
                    <select
                      value={item.day}
                      onChange={(e) => handleUpdateRoutineItem(item.id, 'day', e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                    >
                      {DAYS_OF_WEEK.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-1 flex justify-center items-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveRoutineRow(item.id, index)}
                      className="p-1.5 text-rose-400 hover:text-rose-300 hover:bg-rose-950/60 rounded-lg transition-colors cursor-pointer"
                      title="এই বিষয়টি তালিকা থেকে মুছে ফেলুন"
                      aria-label="মুছে ফেলুন"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-start pt-1">
              <button
                type="button"
                onClick={handleAddRoutineRow}
                className="flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 font-medium bg-emerald-950/40 border border-emerald-800/60 px-3 py-1.5 rounded-lg transition-all cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>নতুন বিষয় রুটিন যুক্ত করুন</span>
              </button>
            </div>
          </div>

          {/* Save Action - Placed above the Submit Button */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 shadow-md">
            <div className="flex items-center gap-2 text-xs">
              {saveSuccess ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  রুটিন ও বিষয়সূচি সফলভাবে Save করা হয়েছে!
                </span>
              ) : (
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5 text-sky-400" />
                  রুটিনের পরিবর্তিত তারিখ, বার ও বিষয়সূচি সংরক্ষণ করতে Save বাটনে চাপুন।
                </span>
              )}
            </div>

            <button
              type="button"
              id="admit-save-btn"
              onClick={handleSave}
              disabled={isSaving}
              className="px-6 py-2.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded-xl shadow-md shadow-sky-950/40 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setIsGenerated(true);
                handleExportPDF();
              }}
              disabled={isExportingPDF || isExportingDirectPdf}
              className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white font-bold px-6 py-2.5 rounded-xl transition-all shadow-lg shadow-rose-950/50 cursor-pointer active:scale-95 text-xs sm:text-sm disabled:opacity-50"
              title="অ্যাডমিট কার্ড প্রস্তুত করে সরাসরি PDF হিসেবে এক্সপোর্ট করুন"
            >
              <FileDown className="w-4 h-4" />
              <span>Export PDF</span>
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold px-6 py-2.5 rounded-xl transition-all shadow-lg shadow-emerald-950/50 cursor-pointer active:scale-95 text-xs sm:text-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>সাবমিট (Admit Card তৈরি করুন)</span>
            </button>
          </div>
        </form>
      </div>

      {/* Empty State Notice if no records */}
      {filteredStudents.length === 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 space-y-3 no-print">
          <UserCheck className="w-12 h-12 text-slate-600 mx-auto" />
          <h3 className="text-lg font-semibold text-slate-200">কোনো শিক্ষার্থী পাওয়া যায়নি</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            ডাটা এন্ট্রি ট্যাব থেকে শিক্ষার্থী যুক্ত করুন অথবা ফিল্টার পরিবর্তন করে পুনরায় চেষ্টা করুন।
          </p>
        </div>
      )}

      {/* Generated Admit Cards Display / Print Area */}
      {isGenerated && filteredStudents.length > 0 && (
        <div className="space-y-6">
          {/* Header & Controls Bar above Preview */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl no-print">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg">
                  <CheckCircle2 className="w-4 h-4" />
                </span>
                <h3 className="font-bold text-slate-100 text-sm sm:text-base">
                  অ্যাডমিট কার্ড প্রিভিউ ও প্রিন্ট লেআউট
                </h3>
              </div>
              <p className="text-xs text-slate-400">
                মোট <strong className="text-emerald-400 font-mono">{filteredStudents.length}</strong> জন শিক্ষার্থী{sessionFilter !== 'সকল শিক্ষাবর্ষ' ? ` (${sessionFilter})` : ''} • প্রতি A4 পাতায় ২টি করে সমান (৫০/৫০) অ্যাডমিট কার্ড
              </p>
              {/* Equal Margins Indicator & Quick Picker */}
              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-800/80 text-[11px] text-slate-300">
                <span className="flex items-center gap-1 font-medium text-slate-400">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  A4 মার্জিন (চারদিকে সমান):
                </span>
                <div className="inline-flex items-center rounded-lg bg-slate-950 p-0.5 border border-slate-800">
                  {[
                    { mm: 6, label: '৬ মিমি' },
                    { mm: 7, label: '৭ মিমি (স্ট্যান্ডার্ড)' },
                    { mm: 8, label: '৮ মিমি' },
                    { mm: 10, label: '১০ মিমি' },
                  ].map((opt) => (
                    <button
                      key={opt.mm}
                      type="button"
                      onClick={() => {
                        setPageMarginMm(opt.mm);
                        try {
                          const saved = localStorage.getItem('admit_card_form_settings');
                          const parsed = saved ? JSON.parse(saved) : {};
                          parsed.pageMarginMm = opt.mm;
                          localStorage.setItem('admit_card_form_settings', JSON.stringify(parsed));
                        } catch {}
                      }}
                      className={`px-2 py-0.5 rounded text-[10.5px] font-semibold transition-colors cursor-pointer ${
                        pageMarginMm === opt.mm
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadOfflineHtml}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-sky-300 hover:text-sky-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                title="অফলাইন প্রিন্টযোগ্য ফাইল (.html) ডাউনলোড করুন"
              >
                <FileText className="w-4 h-4 text-sky-400" />
                <span>অফলাইন ফাইল (.html)</span>
              </button>

              <button
                type="button"
                onClick={handleExportPDF}
                disabled={isExportingPDF || isExportingDirectPdf}
                className="flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 text-white font-bold px-4 py-2 rounded-xl transition-all shadow-lg shadow-rose-950/50 cursor-pointer active:scale-95 text-xs disabled:opacity-50"
              >
                {isExportingDirectPdf ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <FileDown className="w-4 h-4" />
                )}
                <span>Export PDF</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                disabled={isExportingPDF}
                className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold px-4 py-2 rounded-xl transition-all shadow-lg shadow-emerald-950/50 cursor-pointer active:scale-95 text-xs disabled:opacity-50"
              >
                <Printer className="w-4 h-4" />
                <span>প্রিন্ট করুন (Print A4)</span>
              </button>
            </div>
          </div>

          {/* Cards Pages Container */}
          <div id="admit-cards-print-area" className="space-y-8">
            {studentPairs.map((pair, pageIdx) => {
              const topStudent = pair[0];
              const bottomStudent = pair[1] || null;

              return (
                <div
                  key={pageIdx}
                  className="bg-slate-900/50 p-4 sm:p-6 rounded-3xl border border-slate-800/80 shadow-2xl print:p-0 print:m-0 print:border-none print:shadow-none print:bg-white print-page print:w-[210mm] print:h-[297mm] print:max-h-[297mm] print:overflow-hidden relative space-y-6 print:space-y-0"
                  style={{ boxSizing: 'border-box' }}
                >
                  {/* Page indicator tag in preview mode */}
                  <div className="flex items-center justify-between text-xs text-slate-400 border-b border-slate-800 pb-2 no-print font-mono">
                    <span className="text-emerald-400 font-bold">
                      A4 পাতা নম্বর: {pageIdx + 1} (২ টি কার্ড • ৫০% অর্ধেক সমান বিভাজন)
                    </span>
                    <span>
                      শিক্ষার্থী: {topStudent.studentName} (রোল: {topStudent.classRoll})
                      {bottomStudent ? ` ও ${bottomStudent.studentName} (রোল: ${bottomStudent.classRoll})` : ' (একক)'}
                    </span>
                  </div>

                  {/* Card 1: Top Half of A4 Page (148.5mm) */}
                  <div
                    className="print:w-[210mm] print:h-[148.5mm] print:max-h-[148.5mm] print:box-border flex flex-col justify-center overflow-hidden"
                    style={{ padding: `${pageMarginMm}mm`, boxSizing: 'border-box' }}
                  >
                    {renderAdmitCard(topStudent)}
                  </div>

                  {/* Middle Cut Guide Line between Top & Bottom (Exact 50% split) */}
                  <div className="border-t-2 border-dashed border-slate-700/60 my-4 flex items-center justify-center relative no-print">
                    <span className="bg-slate-900 text-slate-300 px-3 py-0.5 rounded-full text-[10px] font-mono tracking-wider absolute border border-slate-700">
                      ✂ কেটে পৃথক করুন (A4 পেজের ৫০% অর্ধেক কাটিং লাইন - ২টি সমান কার্ড) ✂
                    </span>
                  </div>

                  {/* Print-only exact center cutting guide indicator */}
                  <div className="hidden print:block absolute top-[148.5mm] left-0 w-full -translate-y-1/2 z-20 pointer-events-none">
                    <div className="w-full border-t-[1.5px] border-dashed border-slate-600 relative text-center">
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-white px-3 text-[8.5px] text-slate-700 font-mono font-bold whitespace-nowrap">
                        ✂ কেটে পৃথক করুন (A4 পেজের ৫০% অর্ধেক কাটিং লাইন - ২টি সমান কার্ড) ✂
                      </span>
                    </div>
                  </div>

                  {/* Card 2: Bottom Half of A4 Page (148.5mm) */}
                  <div
                    className="print:w-[210mm] print:h-[148.5mm] print:max-h-[148.5mm] print:box-border flex flex-col justify-center overflow-hidden"
                    style={{ padding: `${pageMarginMm}mm`, boxSizing: 'border-box' }}
                  >
                    {bottomStudent ? (
                      renderAdmitCard(bottomStudent)
                    ) : (
                      <div className="border-2 border-dashed border-slate-300 rounded-xl p-8 text-center text-slate-400 font-mono text-xs flex flex-col items-center justify-center h-full bg-slate-50/50 print:bg-white print:border-slate-200">
                        <span>[খালি কার্ড স্লট - পাতা সমাপ্ত]</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
