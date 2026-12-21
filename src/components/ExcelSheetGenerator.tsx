import React, { useState, useMemo, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { StudentRecord } from '../types';
import {
  getResultEntriesForRoll,
  ResultMarkEntry,
  resolveEntryForSubject,
  setLastActiveRoll,
} from '../lib/resultStore';
import {
  ResultSettingsConfig,
  getCachedResultSettings,
  subscribeToResultSettings,
  calculateSubjectGradeAndGPA,
  calculateStudentOverallResult,
  findSubjectRule,
} from '../lib/resultSettingsStore';
import { toEnglishDigits } from '../data/constants';
import {
  Download,
  Printer,
  Search,
  FileSpreadsheet,
  CheckCircle2,
  XCircle,
  Award,
  Users,
  Filter,
  LayoutList,
  Layers,
  GraduationCap,
  Plus,
  ChevronDown,
  CheckSquare,
  Square,
  X,
  Trash2,
  ExternalLink,
  Edit,
} from 'lucide-react';

interface ExcelSheetGeneratorProps {
  records: StudentRecord[];
  onNavigateTab?: (tab: string, roll?: string) => void;
}

// Bengali numerals converter
const toBengaliNumerals = (num: number | string): string => {
  const bnDigits: { [key: string]: string } = {
    '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
    '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
  };
  return String(num ?? '').replace(/\d/g, (d) => bnDigits[d] || d);
};

// Helper to compile a student's 7 Admit Card subjects
const getStudentAdmitSubjects = (student: StudentRecord) => {
  const fourthSubRaw = student.fourthSubject ? String(student.fourthSubject).trim() : '';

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

  const subjectList: Array<{ name: string; isFourth: boolean }> = [];
  const addedRawNames = new Set<string>();

  // 1. Compulsory
  (student.compulsorySubjects || []).forEach((sub) => {
    if (!isFourthMatch(sub) && !addedRawNames.has(sub)) {
      addedRawNames.add(sub);
      subjectList.push({ name: sub, isFourth: false });
    }
  });

  // 2. Group
  (student.groupSubjects || []).forEach((sub) => {
    if (!isFourthMatch(sub) && !addedRawNames.has(sub)) {
      addedRawNames.add(sub);
      subjectList.push({ name: sub, isFourth: false });
    }
  });

  const mainSubjects = subjectList.slice(0, 6);

  // 3. Fourth Subject at the VERY END
  if (fourthSubRaw) {
    mainSubjects.push({
      name: `${fourthSubRaw} (৪র্থ বিষয়)`,
      isFourth: true,
    });
  }

  return mainSubjects;
};

export const ExcelSheetGenerator: React.FC<ExcelSheetGeneratorProps> = ({ records, onNavigateTab }) => {
  // Custom sessions added by the user (persisted in localStorage)
  const [customSessions, setCustomSessions] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('excel_sheet_custom_sessions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [newSessionInput, setNewSessionInput] = useState<string>('');
  const [isSessionPickerOpen, setIsSessionPickerOpen] = useState<boolean>(false);

  // Available sessions derived from defaults, records, and custom additions
  const allAvailableSessions = useMemo(() => {
    const sSet = new Set<string>();
    sSet.add('২০২৫-২০২৬');
    sSet.add('২০২৪-২০২৫');
    sSet.add('২০২৩-২০২৪');

    records.forEach((r) => {
      const s = (r.session || (r as any).year || '').trim();
      if (s) sSet.add(s);
    });

    customSessions.forEach((s) => {
      if (s.trim()) sSet.add(s.trim());
    });

    return Array.from(sSet);
  }, [records, customSessions]);

  // Selected sessions array (persisted in localStorage, default to primary sessions)
  const [selectedSessions, setSelectedSessions] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('excel_sheet_selected_sessions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return ['২০২৫-২০২৬', '২০২৪-২০২৫'];
  });

  const [selectedExam, setSelectedExam] = useState<string>('অর্ধ বার্ষিক');
  const [selectedDept, setSelectedDept] = useState<string>('সকল');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewMode, setViewMode] = useState<'compact' | 'detailed'>('detailed');
  const [marksVersion, setMarksVersion] = useState<number>(0);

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

  useEffect(() => {
    const handleMarksUpdate = () => {
      setMarksVersion((v) => v + 1);
    };
    window.addEventListener('result_marks_updated', handleMarksUpdate);
    return () => window.removeEventListener('result_marks_updated', handleMarksUpdate);
  }, []);

  // Save selected sessions to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('excel_sheet_selected_sessions', JSON.stringify(selectedSessions));
    } catch {}
  }, [selectedSessions]);

  const examList = ['অর্ধ বার্ষিক', 'বার্ষিক', 'প্রাক-নির্বাচনী', 'নির্বাচনী'];
  const deptList = ['সকল', 'বিজ্ঞান', 'মানবিক', 'ব্যবসায় শিক্ষা'];

  // Toggle session selection
  const toggleSession = (sess: string) => {
    setSelectedSessions((prev) => {
      if (prev.includes(sess)) {
        if (prev.length === 1) return prev; // Keep at least one session
        return prev.filter((s) => s !== sess);
      } else {
        return [...prev, sess];
      }
    });
  };

  // Select all available sessions
  const handleSelectAllSessions = () => {
    setSelectedSessions([...allAvailableSessions]);
  };

  // Reset to primary sessions
  const handleResetSessions = () => {
    setSelectedSessions(['২০২৫-২০২৬', '২০২৪-২০২৫']);
  };

  // Add custom session
  const handleAddCustomSession = () => {
    const trimmed = newSessionInput.trim();
    if (!trimmed) return;
    if (!customSessions.includes(trimmed) && !allAvailableSessions.includes(trimmed)) {
      const updated = [...customSessions, trimmed];
      setCustomSessions(updated);
      try {
        localStorage.setItem('excel_sheet_custom_sessions', JSON.stringify(updated));
      } catch {}
    }
    if (!selectedSessions.includes(trimmed)) {
      setSelectedSessions((prev) => [...prev, trimmed]);
    }
    setNewSessionInput('');
  };

  // Remove custom session
  const handleRemoveCustomSession = (sess: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = customSessions.filter((s) => s !== sess);
    setCustomSessions(updated);
    try {
      localStorage.setItem('excel_sheet_custom_sessions', JSON.stringify(updated));
    } catch {}
    setSelectedSessions((prev) => prev.filter((s) => s !== sess));
  };

  // Student count for a specific academic session
  const getSessionStudentCount = (sess: string): number => {
    return records.filter((r) => {
      const s = (r.session || (r as any).year || '').trim();
      return s === sess.trim() || toEnglishDigits(s) === toEnglishDigits(sess.trim());
    }).length;
  };

  // Display text for selected sessions
  const selectedSessionsDisplay = useMemo(() => {
    if (selectedSessions.length === 0 || selectedSessions.includes('সকল শিক্ষাবর্ষ')) {
      return 'সকল শিক্ষাবর্ষ';
    }
    return selectedSessions.join(', ');
  }, [selectedSessions]);

  const hasMultiSession = useMemo(() => {
    return selectedSessions.length > 1;
  }, [selectedSessions]);

  // Filtered Students
  const filteredStudents = useMemo(() => {
    const cleanSearch = searchQuery.trim().toLowerCase();
    const engSearch = toEnglishDigits(cleanSearch);

    const isAllSession =
      selectedSessions.length === 0 ||
      selectedSessions.includes('সকল শিক্ষাবর্ষ') ||
      selectedSessions.includes('all');

    return records.filter((student) => {
      const matchSession =
        isAllSession ||
        selectedSessions.some((sess) => {
          const studentSess = (student.session || (student as any).year || '').trim();
          return (
            studentSess === sess.trim() ||
            toEnglishDigits(studentSess) === toEnglishDigits(sess.trim())
          );
        });

      const matchDept = selectedDept === 'সকল' || student.department === selectedDept;
      const matchSearch =
        !cleanSearch ||
        student.studentName.toLowerCase().includes(cleanSearch) ||
        student.classRoll.includes(cleanSearch) ||
        student.classRoll.includes(engSearch) ||
        toEnglishDigits(student.classRoll).includes(engSearch);
      return matchSession && matchDept && matchSearch;
    }).sort((a, b) => {
      const rA = parseInt(toEnglishDigits(a.classRoll)) || 0;
      const rB = parseInt(toEnglishDigits(b.classRoll)) || 0;
      return rA - rB;
    });
  }, [records, selectedSessions, selectedDept, searchQuery]);

  // Compute calculated results for all filtered students strictly based on Result Settings rules
  const processedData = useMemo(() => {
    return filteredStudents.map((student) => {
      const subjects = getStudentAdmitSubjects(student);
      const studentSession = (student.session || (student as any).year || '').trim();
      const savedEntries = getResultEntriesForRoll(
        student.classRoll,
        selectedExam,
        studentSession || (selectedSessions.length === 1 ? selectedSessions[0] : undefined)
      );

      // Raw subject mark entries resolved for student's admit subjects
      const rawSubjects = subjects.map((sub) => {
        const resolved = resolveEntryForSubject(sub.name, savedEntries, student.subjectMarks);
        return {
          name: sub.name,
          isFourth: sub.isFourth,
          cq: resolved?.cq || '',
          mcq: resolved?.mcq || '',
          pra: resolved?.pra || '',
          total: resolved?.total || '',
        };
      });

      // Unified calculation using Result Settings rules (CQ/MCQ/PRA pass marks, 4th subject, grading scale)
      const overall = calculateStudentOverallResult(rawSubjects, resultSettings);

      const subjectDetails = overall.evaluatedSubjects.map((evalSub) => ({
        subjectName: evalSub.name,
        isFourth: evalSub.isFourth,
        cq: evalSub.cq,
        mcq: evalSub.mcq,
        pra: evalSub.pra,
        total: evalSub.total !== '' ? evalSub.total : '-',
        gpa: evalSub.gpa > 0 ? evalSub.gpa.toFixed(2) : (evalSub.grade === 'F' ? '0.00' : '-'),
        grade: evalSub.grade || '-',
        isPass: evalSub.isPass,
        failReasons: evalSub.failReasons,
      }));

      if (!overall.hasAnyMarks) {
        return {
          student,
          subjects: subjectDetails,
          totalMarks: '-' as any,
          gpa: '-',
          grade: '-',
          isPass: false,
          hasNoMarks: true,
          fourthSubjectBonus: 0,
        };
      }

      return {
        student,
        subjects: subjectDetails,
        totalMarks: overall.totalMarks,
        gpa: overall.overallGPA,
        grade: overall.overallGrade,
        isPass: overall.isPass,
        hasNoMarks: false,
        fourthSubjectBonus: overall.fourthSubjectBonus,
      };
    });
  }, [filteredStudents, selectedExam, selectedSessions, marksVersion, resultSettings]);

  // Overall Statistics
  const stats = useMemo(() => {
    const total = processedData.length;
    const evaluated = processedData.filter((d) => !(d as any).hasNoMarks);
    const passed = evaluated.filter((d) => d.isPass).length;
    const failed = evaluated.length - passed;
    const gpa5 = evaluated.filter((d) => d.gpa === '5.00' && d.isPass).length;
    const passRate = evaluated.length > 0 ? Math.round((passed / evaluated.length) * 100) : 0;
    return { total, passed, failed, gpa5, passRate };
  }, [processedData]);

  // Handle Export Native XLSX
  const exportToXLSX = () => {
    const headers = [
      'ক্র : নং',
      'রোল',
      'শিক্ষার্থীর নাম',
      'বিভাগ',
      'সেশন',
      'বাংলা (১ম বিষয়)', 'বাংলা CQ', 'বাংলা MCQ', 'বাংলা PRA', 'বাংলা TOTAL',
      'ইংরেজি (২য় বিষয়)', 'ইংরেজি CQ', 'ইংরেজি MCQ', 'ইংরেজি PRA', 'ইংরেজি TOTAL',
      'তথ্য ও যোগাযোগ প্রযুক্তি (৩য় বিষয়)', 'আইসিটি CQ', 'আইসিটি MCQ', 'আইসিটি PRA', 'আইসিটি TOTAL',
      'গ্রুপ বিষয় ১', 'গ্রুপ ১ CQ', 'গ্রুপ ১ MCQ', 'গ্রুপ ১ PRA', 'গ্রুপ ১ TOTAL',
      'গ্রুপ বিষয় ২', 'গ্রুপ ২ CQ', 'গ্রুপ ২ MCQ', 'গ্রুপ ২ PRA', 'গ্রুপ ২ TOTAL',
      'গ্রুপ বিষয় ৩', 'গ্রুপ ৩ CQ', 'গ্রুপ ৩ MCQ', 'গ্রুপ ৩ PRA', 'গ্রুপ ৩ TOTAL',
      '৪র্থ বিষয় (৭ম)', '৭ম CQ', '৭ম MCQ', '৭ম PRA', '৭ম TOTAL',
      'সর্বমোট নম্বর',
      'চূড়ান্ত GPA',
      'চূড়ান্ত Grade',
      'ফলাফল'
    ];

    const rows: (string | number)[][] = [headers];

    processedData.forEach((row, index) => {
      const rowData: (string | number)[] = [
        index + 1,
        row.student.classRoll,
        row.student.studentName,
        row.student.department,
        row.student.session,
      ];

      for (let i = 0; i < 7; i++) {
        const sub = row.subjects[i];
        if (sub) {
          rowData.push(sub.subjectName);
          rowData.push(sub.cq || '-');
          rowData.push(sub.mcq || '-');
          rowData.push(sub.pra || '-');
          rowData.push(sub.total || '-');
        } else {
          rowData.push('-', '-', '-', '-', '-');
        }
      }

      rowData.push(row.totalMarks);
      rowData.push(row.gpa);
      rowData.push(row.grade);
      rowData.push((row as any).hasNoMarks ? '-' : row.isPass ? 'পাস' : 'ফেল');

      rows.push(rowData);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(rows);

    // Auto column widths
    const colWidths = headers.map((h, colIdx) => {
      let maxLen = h.length;
      rows.forEach((r) => {
        const val = String(r[colIdx] || '');
        if (val.length > maxLen) maxLen = val.length;
      });
      return { wch: Math.min(Math.max(maxLen + 3, 10), 32) };
    });
    worksheet['!cols'] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Result Sheet');

    const sessionTag =
      selectedSessions.length > 0
        ? selectedSessions.join('_').replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '')
        : 'All_Sessions';
    XLSX.writeFile(workbook, `Rongpur_College_Result_${sessionTag}_${selectedExam}.xlsx`);
  };

  // Handle Export CSV
  const exportToCSV = () => {
    let csvContent = '\uFEFF'; // UTF-8 BOM for Bangla Excel support
    const sessionTag =
      selectedSessions.length > 0
        ? selectedSessions.join('_').replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '')
        : 'All_Sessions';
    
    // CSV Headers
    const headers = [
      'ক্র : নং',
      'রোল',
      'শিক্ষার্থীর নাম',
      'বিভাগ',
      'সেশন',
      'বাংলা (১ম বিষয়)', 'বাংলা CQ', 'বাংলা MCQ', 'বাংলা PRA', 'বাংলা TOTAL',
      'ইংরেজি (২য় বিষয়)', 'ইংরেজি CQ', 'ইংরেজি MCQ', 'ইংরেজি PRA', 'ইংরেজি TOTAL',
      'তথ্য ও যোগাযোগ প্রযুক্তি (৩য় বিষয়)', 'আইসিটি CQ', 'আইসিটি MCQ', 'আইসিটি PRA', 'আইসিটি TOTAL',
      'গ্রুপ বিষয় ১', 'গ্রুপ ১ CQ', 'গ্রুপ ১ MCQ', 'গ্রুপ ১ PRA', 'গ্রুপ ১ TOTAL',
      'গ্রুপ বিষয় ২', 'গ্রুপ ২ CQ', 'গ্রুপ ২ MCQ', 'গ্রুপ ২ PRA', 'গ্রুপ ২ TOTAL',
      'গ্রুপ বিষয় ৩', 'গ্রুপ ৩ CQ', 'গ্রুপ ৩ MCQ', 'গ্রুপ ৩ PRA', 'গ্রুপ ৩ TOTAL',
      '৪র্থ বিষয় (৭ম)', '৭ম CQ', '৭ম MCQ', '৭ম PRA', '৭ম TOTAL',
      'সর্বমোট নম্বর',
      'চূড়ান্ত GPA',
      'চূড়ান্ত Grade',
      'ফলাফল'
    ];

    csvContent += headers.join(',') + '\n';

    processedData.forEach((row, index) => {
      const lineData: string[] = [
        `"${index + 1}"`,
        `"${row.student.classRoll}"`,
        `"${row.student.studentName.replace(/"/g, '""')}"`,
        `"${row.student.department}"`,
        `"${row.student.session}"`,
      ];

      for (let i = 0; i < 7; i++) {
        const sub = row.subjects[i];
        if (sub) {
          lineData.push(`"${sub.subjectName}"`);
          lineData.push(`"${sub.cq || '-'}"`);
          lineData.push(`"${sub.mcq || '-'}"`);
          lineData.push(`"${sub.pra || '-'}"`);
          lineData.push(`"${sub.total || '-'}"`);
        } else {
          lineData.push('""', '""', '""', '""', '""');
        }
      }

      lineData.push(`"${row.totalMarks}"`);
      lineData.push(`"${row.gpa}"`);
      lineData.push(`"${row.grade}"`);
      lineData.push(`"${(row as any).hasNoMarks ? '-' : row.isPass ? 'পাস' : 'ফেল'}"`);

      csvContent += lineData.join(',') + '\n';
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Rongpur_College_Result_Excel_Sheet_${sessionTag}_${selectedExam}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header Controls (Hidden during print) */}
      <div className="print:hidden space-y-4">
        {/* Banner */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
          <div className="absolute -right-8 -bottom-8 w-40 h-40 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold rounded-full mb-2">
                <FileSpreadsheet className="w-3.5 h-3.5" />
                রংপুর কলেজ রেজাল্ট প্রসেসিং
              </div>
              <h1 className="text-2xl font-bold text-white tracking-tight">
                Excell Sheet (এক্সেল শিট)
              </h1>
              <p className="text-sm text-slate-400 mt-1">
                সকল শিক্ষার্থীর প্রবেশপত্রে বর্ণিত ৭টি বিষয়ের CQ, MCQ, PRA, Total, GPA ও Grade সংকলিত পূর্ণাঙ্গ ফলাফল শিট
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                onClick={exportToXLSX}
                title="মাইক্রোসফট এক্সেল (.xlsx) ফরম্যাটে শিট ডাউনলোড করুন"
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-4 py-2.5 rounded-xl shadow-lg shadow-emerald-950/50 transition-all text-sm cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                ডাউনলোড XLSX (.xlsx)
              </button>
              <button
                onClick={exportToCSV}
                title="CSV ফরম্যাটে শিট ডাউনলোড করুন"
                className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-emerald-400 font-medium px-3.5 py-2.5 rounded-xl border border-slate-700 transition-all text-sm cursor-pointer"
              >
                <Download className="w-4 h-4" />
                ডাউনলোড CSV
              </button>
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium px-3.5 py-2.5 rounded-xl border border-slate-700 transition-all text-sm cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                প্রিন্ট করুন
              </button>
            </div>
          </div>
        </div>

        {/* Result Settings Integration Notice */}
        <div className="bg-emerald-950/40 border border-emerald-800/50 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-emerald-300">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              <strong>রেজাল্ট সেটিংস নিয়মাবলী সক্রিয়:</strong> বিষয়ভিত্তিক CQ, MCQ, PRA পাস নম্বর, ৪র্থ বিষয়ের বোনাস নীতি ও কাস্টম গ্রেডিং স্কেলের নিয়মের ভিত্তিতে শিটের সকল ফলাফল স্বয়ংক্রিয়ভাবে তৈরি হয়েছে।
            </span>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('settings')}
              className="text-emerald-400 hover:text-emerald-200 underline shrink-0 font-semibold flex items-center gap-1 cursor-pointer"
            >
              নিয়ম দেখুন / পরিবর্তন করুন
              <ExternalLink className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Filter Controls */}
        <div className="space-y-3">
          {/* Top Filter Card: Academic Session Selector (Multi-Select & Custom Addition) */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4" />
                <span>শিক্ষাবর্ষ নির্বাচন (একাধিক শিক্ষাবর্ষ যুক্ত করুন) <span className="text-emerald-400">*</span></span>
              </label>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={handleSelectAllSessions}
                  className="text-emerald-400 hover:underline cursor-pointer font-medium"
                  title="সব শিক্ষাবর্ষ নির্বাচন করুন"
                >
                  সব নির্বাচন ({toBengaliNumerals(records.length)} জন)
                </button>
                <span className="text-slate-600">|</span>
                <button
                  type="button"
                  onClick={handleResetSessions}
                  className="text-slate-400 hover:underline cursor-pointer font-medium"
                  title="ডিফল্ট শিক্ষাবর্ষ রিসেট করুন"
                >
                  রিসেট
                </button>
              </div>
            </div>

            {/* Selected Sessions Chips & Toggle Button */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-2 min-h-[44px] space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedSessions.map((sess) => {
                  const count = getSessionStudentCount(sess);
                  return (
                    <span
                      key={sess}
                      className="inline-flex items-center gap-1.5 bg-emerald-950/80 border border-emerald-700/60 text-emerald-200 text-xs px-2.5 py-1 rounded-lg font-medium"
                    >
                      <span>{sess}</span>
                      <span className="bg-emerald-500/20 text-emerald-300 text-[10px] px-1.5 py-0.2 rounded-full font-mono">
                        {toBengaliNumerals(count)} জন
                      </span>
                      {selectedSessions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => toggleSession(sess)}
                          className="text-emerald-400 hover:text-red-300 cursor-pointer p-0.5 rounded"
                          title="সরিয়ে ফেলুন"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setIsSessionPickerOpen(!isSessionPickerOpen)}
                  className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer border border-slate-700 ml-auto sm:ml-0"
                >
                  <Plus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>শিক্ষাবর্ষ যোগ/নির্বাচন</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isSessionPickerOpen ? 'rotate-180' : ''}`} />
                </button>
              </div>

              {/* Dropdown / Checkbox Panel for Sessions */}
              {isSessionPickerOpen && (
                <div className="pt-2 border-t border-slate-800 space-y-2.5">
                  {/* Add New Custom Session Input */}
                  <div className="flex items-center gap-1.5 bg-slate-900 p-1.5 rounded-lg border border-slate-800">
                    <input
                      type="text"
                      value={newSessionInput}
                      onChange={(e) => setNewSessionInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCustomSession();
                        }
                      }}
                      placeholder="নতুন শিক্ষাবর্ষ লিখুন (যেমন: ২০২৬-২০২৭)..."
                      className="flex-1 bg-transparent px-2 py-1 text-xs text-slate-100 placeholder-slate-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomSession}
                      disabled={!newSessionInput.trim()}
                      className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-white font-bold px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>যুক্ত করুন</span>
                    </button>
                  </div>

                  {/* Session Checkbox List */}
                  <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 p-1 bg-slate-900/60 rounded-lg border border-slate-800/80">
                    {allAvailableSessions.map((sess) => {
                      const isChecked = selectedSessions.includes(sess);
                      const count = getSessionStudentCount(sess);
                      const isCustom = customSessions.includes(sess);
                      return (
                        <div
                          key={sess}
                          onClick={() => toggleSession(sess)}
                          className={`flex items-center justify-between p-1.5 rounded-md text-xs cursor-pointer select-none transition-colors ${
                            isChecked
                              ? 'bg-emerald-950/60 text-emerald-200 font-medium border border-emerald-800/50'
                              : 'text-slate-300 hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            {isChecked ? (
                              <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Square className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            )}
                            <span className="truncate">{sess}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 ml-2">
                            <span className="text-[10px] text-slate-400 font-mono">
                              ({toBengaliNumerals(count)} জন)
                            </span>
                            {isCustom && (
                              <button
                                type="button"
                                onClick={(e) => handleRemoveCustomSession(sess, e)}
                                className="text-slate-500 hover:text-red-400 p-0.5 rounded cursor-pointer"
                                title="শিক্ষাবর্ষ মুছে ফেলুন"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Secondary Filters Grid */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">পরীক্ষার নাম</label>
              <select
                value={selectedExam}
                onChange={(e) => setSelectedExam(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                {examList.map((e) => (
                  <option key={e} value={e}>{e}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">বিভাগ (গ্রুপ)</label>
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                {deptList.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">খুঁজুন (রোল/নাম)</label>
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(toEnglishDigits(e.target.value))}
                  placeholder="রোল বা নাম..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">ভিউ মোড</label>
              <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-800">
                <button
                  type="button"
                  onClick={() => setViewMode('detailed')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer ${
                    viewMode === 'detailed'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  বিস্তারিত
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('compact')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer ${
                    viewMode === 'compact'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  সংক্ষিপ্ত
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Statistics Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center gap-3">
            <div className="p-2.5 bg-blue-500/10 text-blue-400 rounded-lg">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xl font-bold text-white">{stats.total}</div>
              <div className="text-xs text-slate-400">মোট শিক্ষার্থী</div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-lg">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xl font-bold text-emerald-400">{stats.passed}</div>
              <div className="text-xs text-slate-400">কৃতকার্য (পাস)</div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center gap-3">
            <div className="p-2.5 bg-rose-500/10 text-rose-400 rounded-lg">
              <XCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xl font-bold text-rose-400">{stats.failed}</div>
              <div className="text-xs text-slate-400">অকৃতকার্য (ফেল)</div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 text-amber-400 rounded-lg">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xl font-bold text-amber-400">{stats.gpa5}</div>
              <div className="text-xs text-slate-400">জিপিএ-৫.০০ (A+)</div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 flex items-center gap-3 col-span-2 sm:col-span-1">
            <div className="p-2.5 bg-indigo-500/10 text-indigo-400 rounded-lg">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xl font-bold text-indigo-300">{stats.passRate}%</div>
              <div className="text-xs text-slate-400">পাসের হার</div>
            </div>
          </div>
        </div>

        {/* Multi-Session Breakdown Pill Bar */}
        {hasMultiSession && (
          <div className="flex items-center gap-2 flex-wrap text-xs bg-slate-900 border border-slate-800 p-2.5 rounded-xl text-slate-300">
            <span className="text-emerald-400 font-semibold flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5" />
              <span>নির্বাচিত শিক্ষাবর্ষসমূহ:</span>
            </span>
            {selectedSessions.map((s) => (
              <span key={s} className="bg-emerald-950/80 border border-emerald-800/60 text-emerald-300 px-2 py-0.5 rounded-md font-mono text-[11px]">
                {s}: {toBengaliNumerals(getSessionStudentCount(s))} জন
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Main Print / Excel Table View */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden print:border-none print:shadow-none print:bg-white print:text-black">
        {/* Printable Header */}
        <div className="hidden print:block p-6 text-center border-b border-gray-300">
          <h1 className="text-2xl font-bold text-black font-serif">রংপুর কলেজ, রংপুর</h1>
          <p className="text-sm text-gray-700 font-medium">
            উচ্চ মাধ্যমিক {selectedExam} পরীক্ষা - {selectedSessionsDisplay}
          </p>
          <h2 className="text-lg font-semibold text-emerald-800 mt-1 uppercase tracking-wider">
            সকল শিক্ষার্থীদের বিষয়ভিত্তিক ও সামগ্রিক ফলাফল শিট (Excel Sheet)
          </h2>
          <div className="text-xs text-gray-500 mt-1">
            শিক্ষাবর্ষ: {selectedSessionsDisplay} | বিভাগ: {selectedDept} | মোট পরীক্ষার্থী: {toBengaliNumerals(stats.total)} | পাস: {toBengaliNumerals(stats.passed)} | ফেল: {toBengaliNumerals(stats.failed)} | পাসের হার: {toBengaliNumerals(stats.passRate)}%
          </div>
        </div>

        {/* Excel Table Container with sticky header & smooth scroll */}
        <div className="overflow-x-auto max-h-[75vh] print:max-h-none print:overflow-visible">
          <table className="w-full text-xs text-left border-collapse font-sans min-w-[1200px]">
            {/* Table Header */}
            <thead className="bg-emerald-900 text-emerald-100 uppercase tracking-wider sticky top-0 z-20 print:static print:bg-gray-200 print:text-black border-b border-emerald-700">
              {/* Row 1: Group Headers */}
              <tr>
                <th rowSpan={2} className="px-3 py-2.5 border border-emerald-800 print:border-gray-400 text-center w-10">
                  SL
                </th>
                <th rowSpan={2} className="px-3 py-2.5 border border-emerald-800 print:border-gray-400 text-center w-16">
                  রোল
                </th>
                <th rowSpan={2} className="px-3 py-2.5 border border-emerald-800 print:border-gray-400 min-w-[160px]">
                  শিক্ষার্থীর নাম
                </th>
                <th rowSpan={2} className="px-2 py-2.5 border border-emerald-800 print:border-gray-400 text-center w-20">
                  বিভাগ
                </th>
                <th rowSpan={2} className="px-2 py-2.5 border border-emerald-800 print:border-gray-400 text-center w-24">
                  শিক্ষাবর্ষ
                </th>

                {/* 7 Subjects Group Columns */}
                {[
                  { sIndex: 0, title: 'বাংলা', detailedSpan: 3, compactSpan: 1, hasMcq: true, hasPra: false, hasSubName: false },
                  { sIndex: 1, title: 'ইংরেজি', detailedSpan: 2, compactSpan: 1, hasMcq: false, hasPra: false, hasSubName: false },
                  { sIndex: 2, title: 'তথ্য ও যোগাযোগ প্রযুক্তি', detailedSpan: 4, compactSpan: 1, hasMcq: true, hasPra: true, hasSubName: false },
                  { sIndex: 3, title: 'গ্রুপ সাবজেক্ট - ১', detailedSpan: 5, compactSpan: 2, hasMcq: true, hasPra: true, hasSubName: true },
                  { sIndex: 4, title: 'গ্রুপ সাবজেক্ট - ২', detailedSpan: 5, compactSpan: 2, hasMcq: true, hasPra: true, hasSubName: true },
                  { sIndex: 5, title: 'গ্রুপ সাবজেক্ট - ৩', detailedSpan: 5, compactSpan: 2, hasMcq: true, hasPra: true, hasSubName: true },
                ].map((s) => (
                  <th
                    key={s.sIndex}
                    colSpan={viewMode === 'detailed' ? s.detailedSpan : s.compactSpan}
                    className="px-2 py-1.5 border border-emerald-800 print:border-gray-400 text-center bg-emerald-950/80 print:bg-gray-300"
                  >
                    {s.title}
                  </th>
                ))}

                <th
                  colSpan={viewMode === 'detailed' ? 5 : 2}
                  className="px-2 py-1.5 border border-emerald-800 print:border-gray-400 text-center bg-amber-950/70 text-amber-200 print:bg-gray-300 print:text-black"
                >
                  ৪র্থ বিষয় (৭ম)
                </th>

                {/* Overall Result Headers */}
                <th rowSpan={2} className="px-2 py-2.5 border border-emerald-800 print:border-gray-400 text-center bg-emerald-950 print:bg-gray-200 w-16">
                  সর্বমোট নম্বর
                </th>
                <th rowSpan={2} className="px-2 py-2.5 border border-emerald-800 print:border-gray-400 text-center bg-emerald-950 print:bg-gray-200 w-16">
                  GPA
                </th>
                <th rowSpan={2} className="px-2 py-2.5 border border-emerald-800 print:border-gray-400 text-center bg-emerald-950 print:bg-gray-200 w-14">
                  গ্রেড
                </th>
                <th rowSpan={2} className="px-2 py-2.5 border border-emerald-800 print:border-gray-400 text-center bg-emerald-950 print:bg-gray-200 w-16">
                  ফলাফল
                </th>
                <th rowSpan={2} className="px-2 py-2.5 border border-emerald-800 print:hidden text-center bg-emerald-950 w-24">
                  অ্যাকশন
                </th>
              </tr>

              {/* Row 2: Sub Columns for each Subject */}
              <tr className="text-[10px] bg-emerald-900/90 print:bg-gray-100">
                {[
                  { sIndex: 0, hasMcq: true, hasPra: false, hasSubName: false },
                  { sIndex: 1, hasMcq: false, hasPra: false, hasSubName: false },
                  { sIndex: 2, hasMcq: true, hasPra: true, hasSubName: false },
                  { sIndex: 3, hasMcq: true, hasPra: true, hasSubName: true },
                  { sIndex: 4, hasMcq: true, hasPra: true, hasSubName: true },
                  { sIndex: 5, hasMcq: true, hasPra: true, hasSubName: true },
                  { sIndex: 6, hasMcq: true, hasPra: true, hasSubName: true },
                ].map((s) => (
                  <React.Fragment key={s.sIndex}>
                    {s.hasSubName && (
                      <th className="px-1.5 py-1 border border-emerald-800 print:border-gray-400 text-center font-semibold text-emerald-200 print:text-black">
                        Subject
                      </th>
                    )}
                    {viewMode === 'detailed' && (
                      <>
                        <th className="px-1 py-1 border border-emerald-800 print:border-gray-400 text-center font-normal">CQ</th>
                        {s.hasMcq && <th className="px-1 py-1 border border-emerald-800 print:border-gray-400 text-center font-normal">MCQ</th>}
                        {s.hasPra && <th className="px-1 py-1 border border-emerald-800 print:border-gray-400 text-center font-normal">PRA</th>}
                      </>
                    )}
                    <th className="px-1 py-1 border border-emerald-800 print:border-gray-400 text-center font-semibold">Total</th>
                  </React.Fragment>
                ))}
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-slate-800 print:divide-gray-300 font-mono text-slate-200 print:text-black">
              {processedData.length === 0 ? (
                <tr>
                  <td colSpan={viewMode === 'detailed' ? 39 : 21} className="text-center py-12 text-slate-500 print:text-gray-500">
                    কোন শিক্ষার্থীর ফলাফল পাওয়া যায়নি। অনুগ্রহ করে সার্চ বা ফিল্টার পরিবর্তন করুন।
                  </td>
                </tr>
              ) : (
                processedData.map((row, idx) => (
                  <tr
                    key={row.student.id}
                    className={`hover:bg-slate-800/60 print:hover:bg-transparent transition-colors ${
                      idx % 2 === 0 ? 'bg-slate-900/50 print:bg-white' : 'bg-slate-950/40 print:bg-gray-50'
                    }`}
                  >
                    <td className="px-3 py-2 border border-slate-800 print:border-gray-300 text-center font-medium">
                      {idx + 1}
                    </td>
                    <td
                      onClick={() => {
                        setLastActiveRoll(row.student.classRoll);
                        if (onNavigateTab) onNavigateTab('makeresult', row.student.classRoll);
                      }}
                      className="px-3 py-2 border border-slate-800 print:border-gray-300 text-center font-bold text-amber-400 print:text-black cursor-pointer hover:underline"
                      title="মেক রেজাল্ট দেখতে ক্লিক করুন"
                    >
                      {row.student.classRoll}
                    </td>
                    <td className="px-3 py-2 border border-slate-800 print:border-gray-300 font-sans font-medium text-slate-100 print:text-black">
                      <div className="truncate max-w-[180px]">{row.student.studentName}</div>
                    </td>
                    <td className="px-2 py-2 border border-slate-800 print:border-gray-300 text-center font-sans text-xs">
                      {row.student.department}
                    </td>
                    <td className="px-2 py-2 border border-slate-800 print:border-gray-300 text-center font-mono text-xs text-emerald-300 print:text-black">
                      {row.student.session || '-'}
                    </td>

                    {/* Render 7 Subjects Data */}
                    {[
                      { sIndex: 0, hasMcq: true, hasPra: false, hasSubName: false },
                      { sIndex: 1, hasMcq: false, hasPra: false, hasSubName: false },
                      { sIndex: 2, hasMcq: true, hasPra: true, hasSubName: false },
                      { sIndex: 3, hasMcq: true, hasPra: true, hasSubName: true },
                      { sIndex: 4, hasMcq: true, hasPra: true, hasSubName: true },
                      { sIndex: 5, hasMcq: true, hasPra: true, hasSubName: true },
                      { sIndex: 6, hasMcq: true, hasPra: true, hasSubName: true },
                    ].map((s) => {
                      const sub = row.subjects[s.sIndex];
                      const isF = sub?.grade === 'F';
                      const cleanSubName = sub?.subjectName ? sub.subjectName.replace(/\s*\(৪র্থ বিষয়\)\s*/g, '').trim() : '-';

                      return (
                        <React.Fragment key={s.sIndex}>
                          {s.hasSubName && (
                            <td className="px-1.5 py-2 border border-slate-800 print:border-gray-300 text-center text-[11px] font-sans font-medium text-emerald-300 print:text-black min-w-[75px] max-w-[120px] truncate">
                              {cleanSubName}
                            </td>
                          )}
                          {viewMode === 'detailed' && (
                            <>
                              <td className="px-1 py-2 border border-slate-800 print:border-gray-300 text-center text-[11px] text-slate-400 print:text-black">
                                {sub?.cq || '-'}
                              </td>
                              {s.hasMcq && (
                                <td className="px-1 py-2 border border-slate-800 print:border-gray-300 text-center text-[11px] text-slate-400 print:text-black">
                                  {sub?.mcq || '-'}
                                </td>
                              )}
                              {s.hasPra && (
                                <td className="px-1 py-2 border border-slate-800 print:border-gray-300 text-center text-[11px] text-slate-400 print:text-black">
                                  {sub?.pra || '-'}
                                </td>
                              )}
                            </>
                          )}
                          <td className={`px-1 py-2 border border-slate-800 print:border-gray-300 text-center font-bold ${isF ? 'text-rose-400 print:text-red-600' : 'text-slate-100 print:text-black'}`}>
                            <div>{sub?.total || '-'}</div>
                            {isF && sub?.failReasons && sub.failReasons.length > 0 && (
                              <div className="text-[8px] font-sans text-rose-400/90 font-normal truncate max-w-[65px] mx-auto print:hidden" title={sub.failReasons.join(', ')}>
                                {sub.failReasons[0].replace(' অনুত্তীর্ণ', '')}
                              </div>
                            )}
                          </td>
                        </React.Fragment>
                      );
                    })}

                    {/* Overall Summary Cells */}
                    <td className="px-2 py-2 border border-slate-800 print:border-gray-300 text-center font-bold text-amber-300 print:text-black bg-slate-950/60">
                      {row.totalMarks}
                    </td>
                    <td className={`px-2 py-2 border border-slate-800 print:border-gray-300 text-center font-bold text-sm ${(row as any).hasNoMarks ? 'text-slate-400 print:text-black font-normal' : row.isPass ? 'text-emerald-400 print:text-black' : 'text-rose-400 print:text-red-600'} bg-slate-950/60`}>
                      {row.gpa}
                    </td>
                    <td className={`px-2 py-2 border border-slate-800 print:border-gray-300 text-center font-bold text-sm ${(row as any).hasNoMarks ? 'text-slate-400 print:text-black font-normal' : row.isPass ? 'text-emerald-300 print:text-black' : 'text-rose-400 print:text-red-600'} bg-slate-950/60`}>
                      {row.grade}
                    </td>
                    <td className="px-2 py-2 border border-slate-800 print:border-gray-300 text-center font-bold bg-slate-950/60">
                      {(row as any).hasNoMarks ? (
                        <span className="inline-block bg-slate-800 text-slate-400 print:text-gray-600 border border-slate-700 print:border-gray-300 px-2 py-0.5 rounded text-[11px] font-normal">
                          -
                        </span>
                      ) : row.isPass ? (
                        <span className="inline-block bg-emerald-500/20 text-emerald-400 print:text-emerald-800 border border-emerald-500/30 px-2 py-0.5 rounded text-[11px]">
                          পাস
                        </span>
                      ) : (
                        <span className="inline-block bg-rose-500/20 text-rose-400 print:text-red-800 border border-rose-500/30 px-2 py-0.5 rounded text-[11px]">
                          ফেল
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-2 border border-slate-800 print:hidden text-center bg-slate-950/60">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setLastActiveRoll(row.student.classRoll);
                            if (onNavigateTab) onNavigateTab('makeresult', row.student.classRoll);
                          }}
                          className="px-1.5 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 text-[10px] font-sans flex items-center gap-0.5 transition-all cursor-pointer"
                          title="মেক রেজাল্ট দেখুন"
                        >
                          <Award className="w-3 h-3 text-emerald-400" />
                          মেক
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLastActiveRoll(row.student.classRoll);
                            if (onNavigateTab) onNavigateTab('result', row.student.classRoll);
                          }}
                          className="px-1.5 py-1 rounded bg-sky-600/20 hover:bg-sky-600/40 text-sky-300 border border-sky-500/30 text-[10px] font-sans flex items-center gap-0.5 transition-all cursor-pointer"
                          title="রেজাল্ট এন্ট্রি করুন"
                        >
                          <Edit className="w-3 h-3 text-sky-400" />
                          এন্ট্রি
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info during print */}
        <div className="hidden print:flex items-center justify-between p-6 mt-8 border-t border-gray-300 text-xs text-gray-700">
          <div>
            প্রিন্টের তারিখ: {new Date().toLocaleDateString('bn-BD')}
          </div>
          <div className="flex gap-12">
            <span className="border-t border-gray-400 pt-1">পরীক্ষা নিয়ন্ত্রক / রেজিস্টার</span>
            <span className="border-t border-gray-400 pt-1">অধ্যক্ষ, রংপুর কলেজ</span>
          </div>
        </div>
      </div>
    </div>
  );
};
