import React, { useState, useMemo, useEffect } from 'react';
import { StudentRecord } from '../types';
import {
  COLLEGE_INFO,
  DEFAULT_SUBJECT_ROUTINES,
  COMPULSORY_SUBJECTS,
  toEnglishDigits,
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
  buildCleanAttendanceCardsHtml,
  downloadStandalonePrintHtml,
  printWithHiddenIframe,
  exportCardsToDirectPdf,
} from '../utils/pdfExportHelper';
import {
  Plus,
  Trash2,
  Printer,
  Calendar,
  Building,
  UserCheck,
  FileCheck2,
  ChevronLeft,
  Sparkles,
  ClipboardList,
  Layers,
  CheckCircle2,
  RefreshCw,
  Save,
  X,
  Filter,
  FileDown,
  Settings,
  ExternalLink,
  HelpCircle,
  FileText,
  Check,
} from 'lucide-react';

interface AttendanceGeneratorProps {
  records: StudentRecord[];
  sharedRoutine?: RoutineRow[];
  onUpdateSharedRoutine?: (routine: RoutineRow[]) => void;
  collegeInfo?: CollegeInfoData;
}

const EXAM_OPTIONS = ['অর্ধ বার্ষিক', 'বার্ষিক', 'প্রাক নির্বাচনী', 'নির্বাচনী'];
const PAPER_OPTIONS = ['২য় পত্র', '১ম পত্র'];
const DAYS_OF_WEEK = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

export const AttendanceGenerator: React.FC<AttendanceGeneratorProps> = ({
  records,
  sharedRoutine,
  onUpdateSharedRoutine,
  collegeInfo,
}) => {
  const currentInfo = collegeInfo || COLLEGE_INFO;
  const [examName, setExamName] = useState<string>('প্রাক নির্বাচনী');
  const [examPaper, setExamPaper] = useState<string>('২য় পত্র');
  const [year, setYear] = useState<string>('২০২৪');
  const [sessionFilter, setSessionFilter] = useState<string>('সকল শিক্ষাবর্ষ');
  const [departmentFilter, setDepartmentFilter] = useState<string>('সকল বিভাগ');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  // Equal margin for all 4 sides (top, bottom, left, right) of A4 page in millimeters
  const [pageMarginMm, setPageMarginMm] = useState<number>(8);

  // Routine schedule rows state (synced with Admit Card & Cloud)
  const [localRoutine, setLocalRoutine] = useState<RoutineRow[]>(INITIAL_ROUTINE_ROWS);
  const routine = sharedRoutine && sharedRoutine.length > 0 ? sharedRoutine : localRoutine;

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

  useEffect(() => {
    try {
      const saved = localStorage.getItem('attendance_form_settings');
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
        if (parsed.pageMarginMm !== undefined) setPageMarginMm(Number(parsed.pageMarginMm) || 8);
      }
    } catch (e) {
      console.error('Failed to load settings:', e);
    }
  }, []);

  const updateRoutine = (newRoutine: RoutineRow[]) => {
    if (onUpdateSharedRoutine) {
      onUpdateSharedRoutine(newRoutine);
    } else {
      setLocalRoutine(newRoutine);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      updateRoutine(routine);
      await saveRoutineToFirebase(routine);
      try {
        localStorage.setItem(
          'attendance_form_settings',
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

  // Unique sorted dates extracted from the routine
  const routineDates = useMemo(() => {
    return getUniqueDatesFromRoutine(routine);
  }, [routine]);

  // Handlers for routine rows
  const handleAddRoutineRow = () => {
    const newId = Date.now().toString();
    const updated: RoutineRow[] = [
      ...routine,
      { id: newId, date: '১০/০৫/২০২৪', day: 'রবিবার', subject: '' },
    ];
    setLocalRoutine(updated);
    updateRoutine(updated);
  };

  const handleRemoveRoutineRow = (id: string, index?: number) => {
    const updated = routine.filter((r, idx) => {
      if (id && r.id === id) return false;
      if (index !== undefined && idx === index) return false;
      return true;
    });
    setLocalRoutine(updated);
    updateRoutine(updated);
  };

  const handleUpdateRoutine = (id: string, field: keyof RoutineRow, value: string) => {
    const updated = routine.map((item) =>
      item.id === id ? { ...item, [field]: value } : item
    );
    setLocalRoutine(updated);
    updateRoutine(updated);
  };

  const [isExportingPDF, setIsExportingPDF] = useState<boolean>(false);
  const [isExportingDirectPdf, setIsExportingDirectPdf] = useState<boolean>(false);
  const [pdfProgressText, setPdfProgressText] = useState<string>('');
  const [showSettingsForm, setShowSettingsForm] = useState<boolean>(true);
  const [showPdfModal, setShowPdfModal] = useState<boolean>(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerated(true);
    setTimeout(() => {
      const el = document.getElementById('attendance-cards-print-area');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }, 100);
  };

  // The exact routine schedule rows filled in by the user in the palette (তারিখ, বার ও বিষয়)
  const filledRoutineRows = useMemo(() => {
    const valid = routine.filter(
      (r) => r.subject.trim() !== '' || r.date.trim() !== ''
    );
    return valid.length > 0 ? valid : routine;
  }, [routine]);

  // Default group subjects mapping by department
  const defaultGroupByDept: Record<string, string[]> = useMemo(
    () => ({
      'বিজ্ঞান': ['পদার্থবিজ্ঞান', 'রসায়ন', 'উচ্চতর গণিত'],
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

  // Helper to extract clean base subject name and paper specification (১ম পত্র / ২য় পত্র)
  // তথ্য ও যোগাযোগ প্রযুক্তি তে কোন পত্র হবে না, কিন্তু অন্য সকল বিষয় এর ২য় পত্র হবে
  const extractSubjectAndPaper = (
    subjectStr: string,
    defaultPaper: string = examPaper || '২য় পত্র'
  ): { baseSubject: string; paper: string; fullNameWithPaper: string } => {
    if (!subjectStr || !subjectStr.trim()) {
      return { baseSubject: '', paper: defaultPaper, fullNameWithPaper: '' };
    }

    const str = subjectStr.trim();

    // তথ্য ও যোগাযোগ প্রযুক্তি বিষয়ের ক্ষেত্রে কোনো পত্র হবে না
    if (isIctSubject(str)) {
      const cleanIct = str
        .replace(/\s*\(?\s*(১ম|২য়|২য়|1st|2nd)\s*(পত্র|paper)?\s*\)?/gi, '')
        .trim();
      const baseSubject = cleanIct || 'তথ্য ও যোগাযোগ প্রযুক্তি';
      return { baseSubject, paper: '', fullNameWithPaper: baseSubject };
    }

    const paperRegex = /(১ম\s*পত্র|২য়\s*পত্র|২য়\s*পত্র|১ম|২য়|২য়|1st\s*paper|2nd\s*paper)/i;
    const match = str.match(paperRegex);

    let paper = defaultPaper || '২য় পত্র';
    let baseSubject = str;

    if (match) {
      const rawPaper = match[0].toLowerCase();
      if (rawPaper.includes('২') || rawPaper.includes('2')) {
        paper = '২য় পত্র';
      } else if (rawPaper.includes('১') || rawPaper.includes('1')) {
        paper = '১ম পত্র';
      }
      baseSubject = str
        .replace(/\s*\(?\s*(১ম|২য়|২য়|1st|2nd)\s*(পত্র|paper)?\s*\)?/gi, '')
        .trim();
    }

    const fullNameWithPaper = `${baseSubject} ${paper}`.trim();
    return { baseSubject, paper, fullNameWithPaper };
  };

  // Compile the exact routine schedule rows for this student:
  // Exactly the subjects in "পঠিত বিষয়ের তালিকা:" AND "চতুর্থ বিষয়:" (মোট ৭টি বিষয়)
  // তথ্য ও যোগাযোগ প্রযুক্তি তে কোন পত্র হবে না, কিন্তু অন্য সকল বিষয় এর ২য় পত্র হবে
  // তারিখের উর্ধ্বক্রম অনুসারে (বার, বিষয়ের নাম ও পত্র) সাজানো হবে
  const getStudentAttendanceRoutineRows = (
    student: StudentRecord
  ): {
    id: string;
    date: string;
    day: string;
    baseSubject: string;
    paper: string;
    subject: string;
  }[] => {
    const allSubjects = getStudentAllExamSubjects(student);

    const rows = allSubjects.map((subName, idx) => {
      const cleanBase = subName
        .replace(/\s*\(?\s*(১ম|২য়|২য়|1st|2nd)\s*(পত্র|paper)?\s*\)?/gi, '')
        .trim();

      const isIct = isIctSubject(subName) || isIctSubject(cleanBase);

      const baseSubject = cleanBase || subName;
      let paper = '';
      let subject = '';

      if (isIct) {
        // তথ্য ও যোগাযোগ প্রযুক্তি তে কোন পত্র হবে না
        paper = '';
        subject = baseSubject;
      } else {
        // অন্য সকল বিষয় এর ২য় পত্র হবে
        paper = examPaper || '২য় পত্র';
        subject = `${baseSubject} ${paper}`.trim();
      }

      const schedule = findRoutineForSubject(subject, filledRoutineRows);

      let scheduleDate = schedule.date;
      let scheduleDay = schedule.day;
      if (
        (subject.includes('জীববিজ্ঞান') || baseSubject.includes('জীববিজ্ঞান')) &&
        (paper.includes('২') || subject.includes('২')) &&
        (scheduleDate === '১৮/০৫/২০২৪' || scheduleDate === '18/05/2024')
      ) {
        scheduleDate = '১২/১০/২০২৬';
        scheduleDay = 'সোমবার';
      }

      return {
        id: `routine-${student.id}-${idx}-${subName}`,
        date: scheduleDate,
        day: scheduleDay,
        baseSubject,
        paper,
        subject,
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

    // সকল শিক্ষার্থীর জন্য নিশ্চিতভাবে পঠিত ও ৪র্থ বিষয় মিলিয়ে মোট ৭টি বিষয় (ক্রম ১ হতে ৭) থাকবে
    return sorted;
  };

  // Helper to extract clean numeric roll number supporting English and Bengali digits
  const getNumericRoll = (roll: string | number | undefined): number => {
    if (roll === undefined || roll === null) return 0;
    const eng = toEnglishDigits(String(roll)).trim();
    const digitsOnly = eng.replace(/\D/g, '');
    const num = parseInt(digitsOnly, 10);
    return isNaN(num) ? 0 : num;
  };

  // Filter students based on department and academic session filter
  const filteredStudents = useMemo(() => {
    return records.filter((student) => {
      // 1. Department Filter
      const matchesDept =
        departmentFilter === 'সকল বিভাগ' || student.department === departmentFilter;

      // 2. Academic Session Filter
      const isAllSession =
        !sessionFilter ||
        sessionFilter === 'সকল শিক্ষাবর্ষ' ||
        sessionFilter === 'all';
      const studentSession = (student.session || student.year || '').trim();
      const matchesSession =
        isAllSession ||
        studentSession === sessionFilter.trim() ||
        toEnglishDigits(studentSession) === toEnglishDigits(sessionFilter.trim());

      return matchesDept && matchesSession;
    });
  }, [records, departmentFilter, sessionFilter]);

  // Sort students strictly in ascending order by roll number (রোল নম্বর অনুসারে)
  const sortedStudents = useMemo(() => {
    return [...filteredStudents].sort((a, b) => {
      const rollA = getNumericRoll(a.classRoll);
      const rollB = getNumericRoll(b.classRoll);
      if (rollA !== rollB) return rollA - rollB;
      return String(a.classRoll).localeCompare(String(b.classRoll), undefined, { numeric: true });
    });
  }, [filteredStudents]);

  // Pair students in chunks of 2 for A4 printing (2 cards per page)
  const studentPairs = useMemo(() => {
    const pairs: StudentRecord[][] = [];
    for (let i = 0; i < sortedStudents.length; i += 2) {
      pairs.push(sortedStudents.slice(i, i + 2));
    }
    return pairs;
  }, [sortedStudents]);

  // Options payload for PDF and print exports
  const exportOptions = useMemo(
    () => ({
      students: sortedStudents,
      collegeInfo: currentInfo,
      examName,
      examPaper,
      year,
      session: sessionFilter,
      startDate,
      endDate,
      marginMm: pageMarginMm,
      getStudentStudiedSubjects,
      getStudentAttendanceRoutineRows,
      isSubjectInStudiedList,
    }),
    [
      sortedStudents,
      currentInfo,
      examName,
      examPaper,
      year,
      sessionFilter,
      startDate,
      endDate,
      pageMarginMm,
      getStudentStudiedSubjects,
      getStudentAttendanceRoutineRows,
      isSubjectInStudiedList,
    ]
  );

  // 1. Direct PDF Download (.pdf file download)
  const handleDirectPdfDownload = async () => {
    setIsExportingDirectPdf(true);
    setPdfProgressText('PDF তৈরি হচ্ছে... পৃষ্ঠা রেন্ডার করা হচ্ছে');
    try {
      const ok = await exportCardsToDirectPdf(exportOptions, (msg) => {
        setPdfProgressText(msg);
      });
      if (!ok) {
        // Fallback to standalone HTML download if direct PDF canvas hits memory limit
        downloadStandalonePrintHtml(exportOptions);
      }
    } catch (err) {
      console.error('Direct PDF export error:', err);
      downloadStandalonePrintHtml(exportOptions);
    } finally {
      setTimeout(() => {
        setIsExportingDirectPdf(false);
        setPdfProgressText('');
      }, 2500);
    }
  };

  // 2. Download Standalone Offline Printable HTML (.html file)
  const handleDownloadOfflineHtml = () => {
    downloadStandalonePrintHtml(exportOptions);
  };

  // 3. Print via hidden iframe (bypasses iframe restrictions and popup blockers)
  const handleHiddenIframePrint = async () => {
    setIsExportingPDF(true);
    try {
      await printWithHiddenIframe(exportOptions);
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

  return (
    <div className="space-y-6">
      {/* Page Header (Hidden during printing) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800 no-print">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
            <ClipboardList className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
              অ্যাটেনডেন্স কার্ড জেনারেটর
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              পরীক্ষার নাম, সাল ও রুটিন দিয়ে সকল শিক্ষার্থীর জন্য প্রিন্টযোগ্য অ্যাটেনডেন্স শীট তৈরি করুন ({sortedStudents.length} জন শিক্ষার্থী)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSettingsForm(!showSettingsForm)}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            title="সেটিংস প্যানেল প্রদর্শন বা লুকান"
          >
            <Settings className="w-4 h-4" />
            <span>{showSettingsForm ? 'সেটিংস লুকান' : 'সেটিংস পরিবর্তন'}</span>
          </button>
          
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
            className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-rose-950/40 transition-all flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
            title="অ্যাটেনডেন্স কার্ডগুলো সরাসরি পিডিএফ হিসেবে এক্সপোর্ট / সংরক্ষণ করুন"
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
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-emerald-950/40 transition-all flex items-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
            title="A4 সাইজ পেপারে প্রিন্ট করুন"
          >
            <Printer className="w-4 h-4" />
            <span>প্রিন্ট করুন (Print A4)</span>
          </button>
        </div>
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
                    অ্যাটেনডেন্স কার্ড PDF এক্সপোর্ট ও প্রিন্ট
                  </div>
                  <div className="text-[11px] text-slate-400 font-normal">
                    {sortedStudents.length} জন শিক্ষার্থী
                    {sessionFilter !== 'সকল শিক্ষাবর্ষ' ? ` • শিক্ষাবর্ষ: ${sessionFilter}` : ''}
                    {departmentFilter !== 'সকল বিভাগ' ? ` • বিভাগ: ${departmentFilter}` : ''} • মোট {Math.ceil(sortedStudents.length / 2)} টি A4 পাতা • রোল নম্বর অনুযায়ী সাজানো
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPdfModal(false)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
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

            {/* Equal Margins Selector (চারপাশের সমান ফাঁকা জায়গা) */}
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="font-semibold text-slate-200 text-xs flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  চারদিকের সমান মার্জিন (উপরে, নিচে, বামে ও ডানে সমান ফাঁকা):
                </span>
                <span className="text-xs text-emerald-400 font-mono font-bold">
                  {pageMarginMm} মিমি
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { mm: 6, label: '৬ মিমি', desc: 'কমপ্যাক্ট' },
                  { mm: 8, label: '৮ মিমি', desc: 'স্ট্যান্ডার্ড' },
                  { mm: 10, label: '১০ মিমি', desc: 'প্রশস্ত' },
                ].map((item) => (
                  <button
                    key={item.mm}
                    type="button"
                    onClick={() => {
                      setPageMarginMm(item.mm);
                      try {
                        const saved = localStorage.getItem('attendance_form_settings');
                        const parsed = saved ? JSON.parse(saved) : {};
                        parsed.pageMarginMm = item.mm;
                        localStorage.setItem('attendance_form_settings', JSON.stringify(parsed));
                      } catch {}
                    }}
                    className={`py-2 px-2.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer text-center flex flex-col items-center justify-center gap-0.5 ${
                      pageMarginMm === item.mm
                        ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-950/40'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700 hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="font-bold">{item.label}</span>
                    <span className="text-[10px] opacity-80">({item.desc})</span>
                  </button>
                ))}
              </div>
              <p className="text-[10.5px] text-slate-400 flex items-center gap-1.5 pt-0.5">
                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>A4 পেজের উপরে, নিচে, বামে ও ডানে সমান মার্জিন নিশ্চিত। মাঝ বরাবর কাটলে ২টি সমান কার্ড পাবেন।</span>
              </p>
            </div>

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
                    সব শিক্ষার্থীদের কার্ড একক PDF ফাইলে রূপান্তরিত হয়ে সরাসরি আপনার ডিভাইসে ডাউনলোড হবে।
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
                className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-colors"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FORM PALETTE VIEW (Hidden during Print) */}
      {showSettingsForm && (
        <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl mx-auto no-print">
          {/* Card 1: Basic Exam & Department Settings */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold">
                <Calendar className="w-4 h-4" />
                <span>১. পরীক্ষার তথ্য ও ফিল্টার</span>
              </div>
              <span className="text-xs text-slate-400 font-mono bg-slate-950 border border-slate-800 px-2.5 py-1 rounded-full">
                কনফিগারেশন
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {/* Exam Name Dropdown */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  পরীক্ষার নাম: <span className="text-emerald-400">*</span>
                </label>
                <select
                  value={examName}
                  onChange={(e) => setExamName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-medium focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                >
                  {EXAM_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {/* Exam Paper Dropdown */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  পরীক্ষার পত্র: <span className="text-emerald-400">*</span>
                </label>
                <select
                  value={examPaper}
                  onChange={(e) => setExamPaper(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-medium focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                >
                  {PAPER_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              {/* Year */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  সাল: <span className="text-emerald-400">*</span>
                </label>
                <input
                  type="text"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  placeholder="যেমন: ২০২৪"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-medium focus:outline-none focus:border-emerald-500 font-mono"
                  required
                />
              </div>

              {/* Academic Session Filter (শিক্ষাবর্ষ নির্বাচন) */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center justify-between">
                  <span>শিক্ষাবর্ষ নির্বাচন:</span>
                  {sessionFilter !== 'সকল শিক্ষাবর্ষ' && (
                    <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded">
                      সক্রিয়
                    </span>
                  )}
                </label>
                <select
                  value={sessionFilter}
                  onChange={(e) => setSessionFilter(e.target.value)}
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
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  শিক্ষার্থী ফিল্টার (বিভাগ):
                </label>
                <select
                  value={departmentFilter}
                  onChange={(e) => setDepartmentFilter(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 font-medium focus:outline-none focus:border-emerald-500 transition-colors cursor-pointer"
                >
                  <option value="সকল বিভাগ">সকল বিভাগ ({records.length} জন)</option>
                  <option value="বিজ্ঞান">বিজ্ঞান</option>
                  <option value="মানবিক">মানবিক</option>
                  <option value="ব্যবসায় শিক্ষা">ব্যবসায় শিক্ষা</option>
                </select>
              </div>
            </div>

            {/* Active Filter Indicator Strip */}
            {(sessionFilter !== 'সকল শিক্ষাবর্ষ' || departmentFilter !== 'সকল বিভাগ') && (
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-emerald-950/20 border border-emerald-800/40 rounded-xl text-xs text-emerald-300">
                <div className="flex items-center gap-2">
                  <Filter className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>
                    বর্তমান ফিল্টারে মোট <strong>{filteredStudents.length} জন</strong> শিক্ষার্থী নির্বাচিত
                    {sessionFilter !== 'সকল শিক্ষাবর্ষ' && ` • শিক্ষাবর্ষ: ${sessionFilter}`}
                    {departmentFilter !== 'সকল বিভাগ' && ` • বিভাগ: ${departmentFilter}`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSessionFilter('সকল শিক্ষাবর্ষ');
                    setDepartmentFilter('সকল বিভাগ');
                  }}
                  className="text-[11px] text-rose-400 hover:text-rose-300 underline cursor-pointer"
                >
                  সকল শিক্ষার্থী দেখুন ({records.length} জন)
                </button>
              </div>
            )}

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
          </div>

          {/* Card 2: Exam Routine Rows (Date, Day, Subject) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-2">
              <div className="flex items-center gap-2 text-emerald-400 text-sm font-semibold">
                <Layers className="w-4 h-4" />
                <span>২. রুটিন ও বিষয়ের তালিকা (তারিখ, বার ও বিষয়)</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 rounded-full font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  অ্যাডমিট কার্ডের সাথে লাইভ সংযুক্ত
                </span>
                <span className="text-xs font-mono text-slate-300 bg-slate-800 border border-slate-700 px-2.5 py-1 rounded-full">
                  মোট {routine.length} টি বিষয়
                </span>
              </div>
            </div>

            <div className="p-3 bg-emerald-950/30 border border-emerald-800/40 rounded-xl text-xs text-emerald-200/90 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <p>
                <strong>স্বয়ংক্রিয় সিঙ্ক সুবিধা:</strong> এখানে যে তারিখ, বার ও বিষয় সংযুক্ত বা পরিবর্তন করবেন, তা স্বয়ংক্রিয়ভাবে ক্লাউড ও <strong>অ্যাডমিট কার্ডে (Admit Card)</strong> সংযুক্ত হয়ে যাবে।
              </p>
            </div>

            {/* Routine Input Table / Cards */}
            <div className="space-y-3">
              {routine.map((item, index) => (
                <div
                  key={item.id}
                  className="bg-slate-950 border border-slate-800/80 p-3.5 rounded-xl flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
                >
                  <div className="w-7 h-7 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold font-mono flex items-center justify-center shrink-0">
                    {index + 1}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
                    {/* Date */}
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-1">তারিখ</span>
                      <input
                        type="text"
                        placeholder="যেমন: ১০/০৫/২০২৪"
                        value={item.date}
                        onChange={(e) => handleUpdateRoutine(item.id, 'date', e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 font-mono"
                      />
                    </div>

                    {/* Day */}
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-1">বার</span>
                      <select
                        value={item.day}
                        onChange={(e) => handleUpdateRoutine(item.id, 'day', e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
                      >
                        {DAYS_OF_WEEK.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Subject */}
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-1">বিষয়ের নাম</span>
                      <input
                        type="text"
                        placeholder="যেমন: বাংলা ১ম পত্র"
                        value={item.subject}
                        onChange={(e) => handleUpdateRoutine(item.id, 'subject', e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* Remove Row Button */}
                  <button
                    type="button"
                    onClick={() => handleRemoveRoutineRow(item.id, index)}
                    className="p-2 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg transition-colors self-end sm:self-center cursor-pointer"
                    title="এই বিষয়টি তালিকা থেকে মুছে ফেলুন"
                    aria-label="মুছে ফেলুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Add Row Button */}
            <div className="pt-2">
              <button
                type="button"
                onClick={handleAddRoutineRow}
                className="w-full sm:w-auto px-4 py-2.5 bg-slate-950 border border-dashed border-emerald-500/50 hover:border-emerald-500 text-emerald-400 hover:text-emerald-300 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                নতুন তারিখ, বার ও বিষয় যোগ করুন (অ্যাড)
              </button>
            </div>
          </div>

          {/* Save Action - Placed above the Submit Button */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl">
            <div className="flex items-center gap-2 text-xs">
              {saveSuccess ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/30 px-3 py-1.5 rounded-lg">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  রুটিন ও তথ্য সফলভাবে Save করা হয়েছে!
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
              id="attendance-save-btn"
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

          {/* Submit Action */}
          <div className="flex flex-col sm:flex-row items-center justify-end gap-3 bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl">
            <button
              type="button"
              onClick={handleExportPDF}
              disabled={isExportingPDF}
              className="w-full sm:w-auto px-6 py-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-rose-950/50 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              title="কার্ড প্রস্তুত করে সরাসরি PDF হিসেবে এক্সপোর্ট করুন"
            >
              {isExportingPDF ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>{isExportingPDF ? 'PDF তৈরি হচ্ছে...' : 'Export PDF'}</span>
            </button>
            <button
              type="submit"
              id="attendance-submit-btn"
              className="w-full sm:w-auto px-8 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-emerald-950/50 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4" />
              সাবমিট করুন (Generate Attendance Cards)
            </button>
          </div>
        </form>
      )}

      {/* PRINTABLE ATTENDANCE CARDS PREVIEW VIEW */}
      <div id="attendance-cards-print-area" className="space-y-8">
        {/* Summary Banner */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 no-print shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-100">
                {sortedStudents.length} জন শিক্ষার্থীর জন্য অ্যাটেনডেন্স কার্ড প্রস্তুত
              </p>
              <p className="text-xs text-slate-400">
                পরীক্ষা: <span className="text-emerald-400 font-semibold">{examName} ({year})</span>
                {sessionFilter && sessionFilter !== 'সকল শিক্ষাবর্ষ' && (
                  <span className="text-emerald-300 ml-2 font-medium">
                    • শিক্ষাবর্ষ: {sessionFilter}
                  </span>
                )}
                {departmentFilter && departmentFilter !== 'সকল বিভাগ' && (
                  <span className="text-sky-300 ml-2 font-medium">
                    • বিভাগ: {departmentFilter}
                  </span>
                )}
                {(startDate || endDate) && (
                  <span className="text-emerald-300 ml-2 font-medium">
                    • তারিখ ফিল্টার: {startDate || 'শুরু'} হতে {endDate || 'সর্বশেষ'}
                  </span>
                )}
                {' '}• প্রতি A4 পাতায় ২টি করে অ্যাটেনডেন্স কার্ড প্রিন্ট হবে।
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
                    { mm: 8, label: '৮ মিমি (প্রস্তাবিত)' },
                    { mm: 10, label: '১০ মিমি' },
                  ].map((opt) => (
                    <button
                      key={opt.mm}
                      type="button"
                      onClick={() => {
                        setPageMarginMm(opt.mm);
                        try {
                          const saved = localStorage.getItem('attendance_form_settings');
                          const parsed = saved ? JSON.parse(saved) : {};
                          parsed.pageMarginMm = opt.mm;
                          localStorage.setItem('attendance_form_settings', JSON.stringify(parsed));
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
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => setShowSettingsForm(!showSettingsForm)}
              className="w-full sm:w-auto px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Settings className="w-4 h-4" />
              <span>{showSettingsForm ? 'সেটিংস লুকান' : 'সেটিংস পরিবর্তন'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadOfflineHtml}
              className="w-full sm:w-auto px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-sky-300 hover:text-sky-200 text-xs font-semibold rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
              title="অফলাইন রেডি-টু-প্রিন্ট ফাইল নামিয়ে নিন (.html)"
            >
              <FileText className="w-4 h-4 text-sky-400" />
              <span>অফলাইন ফাইল (.html)</span>
            </button>
            <button
              type="button"
              onClick={handleExportPDF}
              disabled={isExportingPDF || isExportingDirectPdf}
              className="w-full sm:w-auto px-5 py-2.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-rose-950/50 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
            >
              {isExportingDirectPdf ? (
                <RefreshCw className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>{isExportingDirectPdf ? 'PDF প্রস্তুত হচ্ছে...' : 'Export PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              disabled={isExportingPDF}
              className="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-emerald-950/50 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট করুন (Print A4)</span>
            </button>
          </div>
        </div>

        {sortedStudents.length === 0 ? (
          <div className="text-center py-12 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-3 no-print">
            <p className="text-slate-300 font-medium">
              নির্বাচনকৃত শিক্ষাবর্ষ বা বিভাগে কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি!
            </p>
            <p className="text-xs text-slate-500">
              ফিল্টারে অন্য শিক্ষাবর্ষ/বিভাগ নির্বাচন করুন অথবা ডাটা এন্ট্রি ফর্মে শিক্ষার্থীদের তথ্য নিশ্চিত করুন।
            </p>
          </div>
        ) : (
          /* Student Pairs Grid (2 Cards per A4 Page) */
          <div className="space-y-8 print:space-y-0">
            {studentPairs.map((pair, pageIdx) => {
              const topStudent = pair[0];
              const bottomStudent = pair[1];

              const renderCard = (student: StudentRecord) => {
                const studiedSubjects = getStudentStudiedSubjects(student);
                const routineRows = getStudentAttendanceRoutineRows(student);
                const studiedListStr = studiedSubjects.join(', ') || 'নির্ধারিত নয়';
                const fourthSub = student.fourthSubject || 'নাই';

                return (
                  <div
                    className="bg-white text-slate-900 p-4 sm:p-5 rounded-2xl border-2 border-slate-900 shadow-md print:shadow-none font-sans flex flex-col justify-between print:rounded-none card-print-box text-xs w-full h-full"
                  >
                    {/* 1. Header */}
                    <div className="text-center border-b-2 border-slate-900 pb-2 print:pb-1">
                      <h2 className="text-lg sm:text-xl print:text-[17px] font-extrabold font-serif text-slate-950 tracking-wide leading-tight">
                        {currentInfo.name}
                      </h2>
                      <div className="flex items-center justify-center gap-2 mt-0.5">
                        <span className="bg-slate-900 text-white text-[10px] print:text-[9.5px] font-extrabold uppercase tracking-widest font-mono px-2.5 py-0.5 rounded-full">
                          ATTENDANCE CARD • উপস্থিতি পত্র
                        </span>
                        <span className="text-xs print:text-[10px] font-bold text-slate-700">
                          {currentInfo.location}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between mt-1.5 print:mt-1 pt-1.5 print:pt-0.5 border-t border-slate-300 font-bold text-black gap-1 text-[11px] print:text-[9.5px]">
                        <span>পরীক্ষার নাম: <strong className="font-extrabold text-black">{examName}</strong></span>
                        <span>শিক্ষাবর্ষ: <strong className="font-extrabold text-black font-mono">{student.session || student.year || '২০২৫-২০২৬'}</strong></span>
                        <span>সাল: <strong className="font-extrabold text-black font-mono">{year}</strong></span>
                        <span>বিভাগ: <strong className="font-extrabold text-black">{student.department}</strong></span>
                      </div>
                    </div>

                    {/* 2. Student Info Details */}
                    <div className="bg-slate-50 border-2 border-slate-900 p-2 print:p-1.5 rounded-lg print:rounded text-black text-xs print:text-[9.5px] my-1.5 print:my-1">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 print:gap-1.5 border-b border-slate-300 pb-1.5 print:pb-1">
                        <div>
                          <span className="text-black block text-[10px] print:text-[9px] font-extrabold">শিক্ষার্থীর নাম:</span>
                          <span className="font-extrabold text-black text-xs sm:text-sm print:text-[10.5px] uppercase truncate block">{student.studentName}</span>
                        </div>
                        <div>
                          <span className="text-black block text-[10px] print:text-[9px] font-extrabold">শ্রেণির রোল:</span>
                          <span className="font-extrabold font-mono text-black text-xs sm:text-sm print:text-[11.5px] block">{student.classRoll}</span>
                        </div>
                        <div>
                          <span className="text-black block text-[10px] print:text-[9px] font-extrabold">রেজিস্ট্রেশন নম্বর:</span>
                          <span className="font-extrabold font-mono text-black text-xs print:text-[10.5px] block">{student.regNo}</span>
                        </div>
                        <div>
                          <span className="text-black block text-[10px] print:text-[9px] font-extrabold">শাখা / গ্রুপ:</span>
                          <span className="font-extrabold text-black text-xs print:text-[10.5px] block">{student.department}</span>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] print:text-[9.5px] pt-1">
                        <div className="flex-1 truncate">
                          <span className="text-black font-extrabold">পঠিত বিষয়সমূহ: </span>
                          <strong className="font-extrabold text-black">
                            {studiedListStr}
                          </strong>
                        </div>
                        <div className="text-right flex items-center justify-end gap-2 shrink-0">
                          <span>
                            <span className="text-black font-extrabold">৪র্থ বিষয়: </span>
                            <strong className="font-extrabold text-black">
                              {fourthSub}
                            </strong>
                          </span>
                          <span className="bg-slate-200 px-1.5 py-0.5 rounded font-extrabold text-black text-[9.5px] print:text-[8.5px] border border-slate-400">
                            মোট বিষয়: ৭টি
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 3. Table with 6 Columns: 1. ক্রম, 2. বিষয়ের নাম ও পত্র, 3. তারিখ, 4. বার, 5. শিক্ষার্থীর স্বাক্ষর, 6. কক্ষ পরিদর্শকের স্বাক্ষর */}
                    <div className="overflow-x-auto mt-0.5">
                      <table className="w-full border-collapse border-2 border-slate-900 text-left text-[11px] print:text-[9.5px]">
                        <thead>
                          <tr className="bg-slate-100 text-slate-950 font-bold border-b-2 border-slate-900 text-center h-6 print:h-5">
                            <th className="p-1 print:py-0.5 border-r border-slate-900 w-10 print:w-9 text-center">ক্রম</th>
                            <th className="p-1 print:py-0.5 px-2 border-r border-slate-900 text-left">বিষয়ের নাম ও পত্র</th>
                            <th className="p-1 print:py-0.5 border-r border-slate-900 w-20 print:w-19 text-center">তারিখ</th>
                            <th className="p-1 print:py-0.5 border-r border-slate-900 w-16 print:w-15 text-center">বার</th>
                            <th className="p-1 print:py-0.5 border-r border-slate-900 w-32 sm:w-36 print:w-28 text-center">
                              শিক্ষার্থীর স্বাক্ষর
                            </th>
                            <th className="p-1 print:py-0.5 w-36 sm:w-40 print:w-32 text-center">
                              কক্ষ পরিদর্শকের স্বাক্ষর
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y border-slate-900">
                          {routineRows.map((rItem, rowIdx) => {
                            const isFourth =
                              Boolean(student.fourthSubject) &&
                              (student.fourthSubject as unknown as string) !== 'নাই' &&
                              Boolean(rItem.baseSubject) &&
                              isSubjectInStudiedList(rItem.baseSubject, [student.fourthSubject]);

                            return (
                              <tr
                                key={rItem.id || rowIdx}
                                className={`h-6 sm:h-7 print:h-[22px] text-slate-950 border-b border-slate-900 ${
                                  isFourth ? 'bg-emerald-50/60' : ''
                                }`}
                              >
                                <td className="p-1 print:py-0.5 border-r border-slate-900 text-center font-mono font-bold">
                                  {rowIdx + 1}
                                </td>
                                <td className="p-1 print:py-0.5 px-2 border-r border-slate-900 font-semibold">
                                  <span>{rItem.subject}</span>
                                  {isFourth && (
                                    <span className="text-[10px] print:text-[8px] text-emerald-800 font-bold ml-1">
                                      (৪র্থ বিষয়)
                                    </span>
                                  )}
                                </td>
                                <td className="p-1 print:py-0.5 border-r border-slate-900 text-center font-mono font-bold">
                                  {rItem.date}
                                </td>
                                <td className="p-1 print:py-0.5 border-r border-slate-900 text-center font-medium">
                                  {rItem.day}
                                </td>
                                <td className="p-1 print:py-0.5 border-r border-slate-900"></td>
                                <td className="p-1 print:py-0.5"></td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              };

              return (
                <div
                  key={pageIdx}
                  className="bg-slate-900/50 p-4 sm:p-6 rounded-3xl border border-slate-800/80 shadow-2xl print:p-0 print:m-0 print:border-none print:shadow-none print:bg-white print-page print:w-[210mm] print:h-[297mm] print:max-h-[297mm] print:overflow-hidden relative space-y-6 print:space-y-0"
                  style={{ boxSizing: 'border-box' }}
                >
                  <div className="text-xs font-mono text-emerald-400 mb-2 no-print flex items-center justify-between">
                    <span>A4 পাতা নম্বর: {pageIdx + 1} (২ টি কার্ড • ৫০% অর্ধেক সমান বিভাজন)</span>
                    <span className="text-slate-500">মাঝ বরাবর কাটলে ২টি সমান কার্ড পাওয়া যাবে</span>
                  </div>

                  {/* Top Card Slot (Exact 50% = 148.5mm, strictly equal margin on all sides) */}
                  <div
                    className="print:w-[210mm] print:h-[148.5mm] print:max-h-[148.5mm] print:box-border flex flex-col justify-center overflow-hidden"
                    style={{ padding: `${pageMarginMm}mm`, boxSizing: 'border-box' }}
                  >
                    {renderCard(topStudent)}
                  </div>

                  {/* Cutting Guide Line in the exact middle */}
                  <div className="border-t-2 border-dashed border-slate-700/60 my-4 flex items-center justify-center relative no-print">
                    <span className="bg-slate-900 text-slate-300 px-3 py-0.5 rounded-full text-[10px] font-mono tracking-wider absolute border border-slate-700">
                      ✂ কেটে পৃথক করুন (A4 পেজের ৫০% অর্ধেক কাটিং লাইন - ২টি সমান কার্ড) ✂
                    </span>
                  </div>
                  <div className="hidden print:block absolute top-[148.5mm] left-0 w-full -translate-y-1/2 z-20 pointer-events-none">
                    <div className="w-full border-t-[1.5px] border-dashed border-slate-600 relative text-center">
                      <span className="absolute -top-2 left-1/2 -translate-x-1/2 bg-white px-3 text-[8.5px] text-slate-700 font-mono font-bold whitespace-nowrap">
                        ✂ কেটে পৃথক করুন (A4 পেজের ৫০% অর্ধেক কাটিং লাইন - ২টি সমান কার্ড) ✂
                      </span>
                    </div>
                  </div>

                  {/* Bottom Card Slot (Exact 50% = 148.5mm, strictly equal margin on all sides) */}
                  <div
                    className="print:w-[210mm] print:h-[148.5mm] print:max-h-[148.5mm] print:box-border flex flex-col justify-center overflow-hidden"
                    style={{ padding: `${pageMarginMm}mm`, boxSizing: 'border-box' }}
                  >
                    {bottomStudent ? (
                      renderCard(bottomStudent)
                    ) : (
                      <div className="h-full border-2 border-dashed border-slate-300 rounded-xl flex items-center justify-center text-slate-400 text-xs p-8 bg-slate-50">
                        (ফাঁকা অংশ - কোনো শিক্ষার্থী নেই)
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
