import React, { useState, useMemo, useEffect } from 'react';
import { StudentRecord } from '../types';
import { COLLEGE_INFO, DEFAULT_SUBJECT_ROUTINES, toEnglishDigits } from '../data/constants';
import { CollegeInfoData } from '../lib/firebase';
import {
  ExportMarkListOptions,
  buildCleanMarkListHtml,
  downloadStandaloneMarkListHtml,
  printMarkListWithHiddenIframe,
  exportMarkListToDirectPdf,
} from '../utils/pdfExportHelper';
import {
  Printer,
  Calendar,
  BookOpen,
  FileSpreadsheet,
  CheckCircle2,
  Users,
  Award,
  FileDown,
  FileText,
  RefreshCw,
  Layers,
  ChevronLeft,
  ChevronRight,
  Filter,
  GraduationCap,
  Plus,
  ChevronDown,
  CheckSquare,
  Square,
  X,
  Trash2,
} from 'lucide-react';

interface MarkListGeneratorProps {
  records: StudentRecord[];
  collegeInfo?: CollegeInfoData;
}

const ALL_SUBJECT_OPTIONS = [
  'বাংলা ১ম পত্র',
  'বাংলা ২য় পত্র',
  'ইংরেজি ১ম পত্র',
  'ইংরেজি ২য় পত্র',
  'তথ্য ও যোগাযোগ প্রযুক্তি',
  'পদার্থবিজ্ঞান ১ম পত্র',
  'পদার্থবিজ্ঞান ২য় পত্র',
  'রসায়ন ১ম পত্র',
  'রসায়ন ২য় পত্র',
  'উচ্চতর গণিত ১ম পত্র',
  'উচ্চতর গণিত ২য় পত্র',
  'জীববিজ্ঞান ১ম পত্র',
  'জীববিজ্ঞান ২য় পত্র',
  'পৌরনীতি ও সুশাসন ১ম পত্র',
  'পৌরনীতি ও সুশাসন ২য় পত্র',
  'অর্থনীতি ১ম পত্র',
  'অর্থনীতি ২য় পত্র',
  'যুক্তিবিদ্যা ১ম পত্র',
  'যুক্তিবিদ্যা ২য় পত্র',
  'হিসাববিজ্ঞান ১ম পত্র',
  'হিসাববিজ্ঞান ২য় পত্র',
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ১ম পত্র',
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ২য় পত্র',
  'উৎপাদন ব্যবস্থাপনা ও বিপণন ১ম পত্র',
  'উৎপাদন ব্যবস্থাপনা ও বিপণন ২য় পত্র',
  'কৃষিশিক্ষা ১ম পত্র',
  'কৃষিশিক্ষা ২য় পত্র',
  'সমাজকর্ম ১ম পত্র',
  'সমাজকর্ম ২য় পত্র',
  'ভূগোল ১ম পত্র',
  'ভূগোল ২য় পত্র',
  'ইতিহাস ১ম পত্র',
  'ইতিহাস ২য় পত্র',
  'সংস্কৃত ১ম পত্র',
  'সংস্কৃত ২য় পত্র',
];

// Standard Bangladesh HSC Subject Code Map
const SUBJECT_CODE_MAP: Record<string, string> = {
  'বাংলা ১ম পত্র': '101',
  'বাংলা ২য় পত্র': '102',
  'বাংলা': '101',
  'ইংরেজি ১ম পত্র': '107',
  'ইংরেজি ২য় পত্র': '108',
  'ইংরেজি': '107',
  'তথ্য ও যোগাযোগ প্রযুক্তি': '275',
  'পদার্থবিজ্ঞান ১ম পত্র': '174',
  'পদার্থবিজ্ঞান ২য় পত্র': '175',
  'পদার্থবিজ্ঞান': '174',
  'রসায়ন ১ম পত্র': '176',
  'রসায়ন ২য় পত্র': '177',
  'রসায়ন': '176',
  'উচ্চতর গণিত ১ম পত্র': '265',
  'উচ্চতর গণিত ২য় পত্র': '266',
  'উচ্চতর গণিত': '265',
  'গণিত': '265',
  'জীববিজ্ঞান ১ম পত্র': '178',
  'জীববিজ্ঞান ২য় পত্র': '179',
  'জীববিজ্ঞান': '178',
  'পৌরনীতি ও সুশাসন ১ম পত্র': '269',
  'পৌরনীতি ও সুশাসন ২য় পত্র': '270',
  'পৌরনীতি ও সুশাসন': '269',
  'অর্থনীতি ১ম পত্র': '109',
  'অর্থনীতি ২য় পত্র': '110',
  'অর্থনীতি': '109',
  'যুক্তিবিদ্যা ১ম পত্র': '121',
  'যুক্তিবিদ্যা ২য় পত্র': '122',
  'যুক্তিবিদ্যা': '121',
  'হিসাববিজ্ঞান ১ম পত্র': '253',
  'হিসাববিজ্ঞান ২য় পত্র': '254',
  'হিসাববিজ্ঞান': '253',
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ১ম পত্র': '277',
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ২য় পত্র': '278',
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা': '277',
  'উৎপাদন ব্যবস্থাপনা ও বিপণন ১ম পত্র': '286',
  'উৎপাদন ব্যবস্থাপনা ও বিপণন ২য় পত্র': '287',
  'উৎপাদন ব্যবস্থাপনা ও বিপণন': '286',
  'কৃষিশিক্ষা ১ম পত্র': '239',
  'কৃষিশিক্ষা ২য় পত্র': '240',
  'কৃষিশিক্ষা': '239',
  'সমাজকর্ম ১ম পত্র': '271',
  'সমাজকর্ম ২য় পত্র': '272',
  'সমাজকর্ম': '271',
  'ভূগোল ১ম পত্র': '125',
  'ভূগোল ২য় পত্র': '126',
  'ভূগোল': '125',
  'ইতিহাস ১ম পত্র': '304',
  'ইতিহাস ২য় পত্র': '305',
  'ইতিহাস': '304',
  'সংস্কৃত ১ম পত্র': '139',
  'সংস্কৃত ২য় পত্র': '140',
  'সংস্কৃত': '139',
};

const EXAM_OPTIONS = ['অর্ধ বার্ষিক', 'বার্ষিক', 'প্রাক নির্বাচনী', 'নির্বাচনী'];
const CLASS_OPTIONS = ['একাদশ', 'দ্বাদশ'];

// Helper to convert English digits to Bengali numerals
const toBengaliNumerals = (num: number | string): string => {
  const bnDigits: { [key: string]: string } = {
    '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
    '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
  };
  return String(num).replace(/\d/g, (d) => bnDigits[d] || d);
};

// Helper to normalize Bengali subject strings (Unicode NFC, normalize য় / য়, strip 4th subject tags)
const normalizeBengaliSubject = (str: string): string => {
  if (!str) return '';
  return str
    .normalize('NFC')
    .replace(/\u09AF\u09BC/g, 'য়') // normalize য় to য়
    .replace(/\u09A1\u09BC/g, 'ড়') // normalize ড়
    .replace(/\u09A2\u09BC/g, 'ঢ়') // normalize ঢ়
    .replace(/\s*\(?\s*৪র্থ\s*বিষয়\s*\)?/gi, '') // strip (৪র্থ বিষয়)
    .replace(/\s*\(?\s*4th\s*subject\s*\)?/gi, '')
    .trim();
};

// Helper to extract base subject name by removing paper specifications
const extractBaseSubjectName = (subName: string): string => {
  const norm = normalizeBengaliSubject(subName);
  return norm
    .replace(/\s*\(?\s*(১ম|২য়|২য়|1st|2nd)\s*(পত্র|paper)?\s*\)?/gi, '')
    .trim();
};

// Comprehensive helper to check if a student takes the selected subject
export const doesStudentTakeSubject = (student: StudentRecord, subjectName: string): boolean => {
  if (!subjectName || !subjectName.trim()) return false;

  const cleanSelected = normalizeBengaliSubject(subjectName);
  const baseSelected = extractBaseSubjectName(cleanSelected);

  // 1. Compulsory subjects (Bangla, English, ICT) are taken by ALL HSC students in Bangladesh
  const isBangla = baseSelected.includes('বাংলা') || baseSelected.toLowerCase().includes('bangla');
  const isEnglish = baseSelected.includes('ইংরেজি') || baseSelected.toLowerCase().includes('english');
  const isIct =
    baseSelected.includes('তথ্য') ||
    baseSelected.includes('আইসিটি') ||
    baseSelected.toLowerCase().includes('ict') ||
    baseSelected.includes('যোগাযোগ প্রযুক্তি');

  if (isBangla || isEnglish || isIct) {
    return true;
  }

  // 2. Collect all raw subjects recorded for this student
  const studentRawSubjects: string[] = [];
  if (Array.isArray(student.compulsorySubjects)) {
    studentRawSubjects.push(...student.compulsorySubjects);
  }
  if (Array.isArray(student.groupSubjects)) {
    studentRawSubjects.push(...student.groupSubjects);
  }
  if (
    student.fourthSubject &&
    String(student.fourthSubject).trim() &&
    String(student.fourthSubject).trim() !== 'নাই'
  ) {
    studentRawSubjects.push(String(student.fourthSubject).trim());
  }
  if (student.subjectMarks && typeof student.subjectMarks === 'object') {
    studentRawSubjects.push(...Object.keys(student.subjectMarks));
  }

  // 3. Fallback: Standard department group subjects if student has no explicitly stored group subjects
  const defaultGroupByDept: Record<string, string[]> = {
    'বিজ্ঞান': ['পদার্থবিজ্ঞান', 'রসায়ন', 'উচ্চতর গণিত', 'গণিত', 'জীববিজ্ঞান'],
    'ব্যবসায় শিক্ষা': ['হিসাববিজ্ঞান', 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা', 'উৎপাদন ব্যবস্থাপনা ও বিপণন'],
    'মানবিক': ['পৌরনীতি ও সুশাসন', 'অর্থনীতি', 'যুক্তিবিদ্যা', 'ভূগোল', 'সমাজকর্ম', 'ইতিহাস'],
  };

  if (!student.groupSubjects || student.groupSubjects.length === 0) {
    const deptDefaults = defaultGroupByDept[student.department] || [];
    studentRawSubjects.push(...deptDefaults);
  }

  // 4. Math handling (উচ্চতর গণিত / গণিত cross-matching)
  const isSelectedMath =
    baseSelected.includes('গণিত') ||
    baseSelected.toLowerCase().includes('math');

  // Check against all collected subjects
  for (const raw of studentRawSubjects) {
    if (!raw || !raw.trim()) continue;
    const cleanRaw = normalizeBengaliSubject(raw);
    const baseRaw = extractBaseSubjectName(cleanRaw);

    // Exact match with paper or base
    if (cleanRaw === cleanSelected || baseRaw === baseSelected) {
      return true;
    }

    // Math cross-matching: 'গণিত' vs 'উচ্চতর গণিত'
    if (isSelectedMath && (baseRaw.includes('গণিত') || baseRaw.toLowerCase().includes('math'))) {
      return true;
    }

    // Substring & keyword matching for compound subjects
    if (baseSelected.length >= 3 && baseRaw.length >= 3) {
      if (baseSelected.includes(baseRaw) || baseRaw.includes(baseSelected)) {
        return true;
      }
    }
  }

  // 5. Department specific fallback for common core group subjects
  if (student.department === 'বিজ্ঞান') {
    if (baseSelected.includes('পদার্থ') || baseSelected.includes('রসায়ন')) {
      return true;
    }
  } else if (student.department === 'ব্যবসায় শিক্ষা') {
    if (
      baseSelected.includes('হিসাববিজ্ঞান') ||
      baseSelected.includes('ব্যবসায় সংগঠন') ||
      baseSelected.includes('উৎপাদন ব্যবস্থাপনা')
    ) {
      return true;
    }
  } else if (student.department === 'মানবিক') {
    if (
      baseSelected.includes('পৌরনীতি') ||
      baseSelected.includes('অর্থনীতি') ||
      baseSelected.includes('যুক্তিবিদ্যা')
    ) {
      if (!student.groupSubjects || student.groupSubjects.length === 0) {
        return true;
      }
    }
  }

  return false;
};

export const MarkListGenerator: React.FC<MarkListGeneratorProps> = ({
  records,
  collegeInfo,
}) => {
  const effectiveCollegeInfo = collegeInfo || COLLEGE_INFO;

  // Custom sessions added by the user (persisted in localStorage)
  const [customSessions, setCustomSessions] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('mark_list_custom_sessions');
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
      const s = (r.session || r.year || '').trim();
      if (s) sSet.add(s);
    });

    customSessions.forEach((s) => {
      if (s.trim()) sSet.add(s.trim());
    });

    return Array.from(sSet);
  }, [records, customSessions]);

  // Selected sessions array (default to both primary sessions or loaded from localStorage)
  const [selectedSessions, setSelectedSessions] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('mark_list_form_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.selectedSessions) && parsed.selectedSessions.length > 0) {
          return parsed.selectedSessions;
        }
      }
    } catch {}
    return ['২০২৫-২০২৬', '২০২৪-২০২৫'];
  });

  // Combine default subjects with any custom subjects appearing in student records
  const availableSubjectOptions = useMemo(() => {
    const list: string[] = [];
    const seen = new Set<string>();

    const addSub = (s: string) => {
      if (!s) return;
      const clean = s.trim();
      if (!clean || clean === 'নাই' || clean === 'none') return;
      if (!seen.has(clean)) {
        seen.add(clean);
        list.push(clean);
      }
    };

    // First: standard formatted options (with ১ম/২য় পত্র and ICT)
    ALL_SUBJECT_OPTIONS.forEach(addSub);

    // Then: any additional subjects from uploaded student records
    records.forEach((r) => {
      r.compulsorySubjects?.forEach((s) => {
        if (s && !s.includes('পত্র') && s !== 'তথ্য ও যোগাযোগ প্রযুক্তি') {
          addSub(`${s.trim()} ১ম পত্র`);
          addSub(`${s.trim()} ২য় পত্র`);
        } else {
          addSub(s);
        }
      });
      r.groupSubjects?.forEach((s) => {
        if (s && !s.includes('পত্র')) {
          const base = s.trim() === 'গণিত' ? 'উচ্চতর গণিত' : s.trim();
          addSub(`${base} ১ম পত্র`);
          addSub(`${base} ২য় পত্র`);
        } else {
          addSub(s);
        }
      });
      if (r.fourthSubject && r.fourthSubject.trim() && r.fourthSubject.trim() !== 'নাই') {
        const f = r.fourthSubject.trim();
        if (!f.includes('পত্র')) {
          const base = f === 'গণিত' ? 'উচ্চতর গণিত' : f;
          addSub(`${base} ১ম পত্র`);
          addSub(`${base} ২য় পত্র`);
        } else {
          addSub(f);
        }
      }
    });

    return list;
  }, [records]);

  const [selectedSubject, setSelectedSubject] = useState<string>('বাংলা ১ম পত্র');
  const [selectedExam, setSelectedExam] = useState<string>('অর্ধ বার্ষিক');
  const [selectedClass, setSelectedClass] = useState<string>('একাদশ');
  const [examYear, setExamYear] = useState<string>('২০২৪');
  const [examDate, setExamDate] = useState<string>('১০/০৫/২০২৪');
  const [fullMarks, setFullMarks] = useState<string>('১০০');
  const [subjectCode, setSubjectCode] = useState<string>('101');

  // Preview & pagination control
  const [previewPageIndex, setPreviewPageIndex] = useState<number | 'all'>('all');
  const [isExportingDirectPdf, setIsExportingDirectPdf] = useState<boolean>(false);
  const [pdfProgressText, setPdfProgressText] = useState<string>('');
  const [showPdfModal, setShowPdfModal] = useState<boolean>(false);

  // Auto-routine filler and subject code update
  const handleSubjectChange = (sub: string) => {
    setSelectedSubject(sub);
    if (SUBJECT_CODE_MAP[sub]) {
      setSubjectCode(SUBJECT_CODE_MAP[sub]);
    } else {
      const baseSub = sub.replace(/ (১ম|২য়|২য়) পত্র/, '').trim();
      if (SUBJECT_CODE_MAP[baseSub]) {
        setSubjectCode(SUBJECT_CODE_MAP[baseSub]);
      }
    }

    const baseSub = sub.replace(/ (১ম|২য়|২য়) পত্র/, '').trim();
    const routineInfo = DEFAULT_SUBJECT_ROUTINES[sub] || DEFAULT_SUBJECT_ROUTINES[baseSub];
    if (routineInfo) {
      setExamDate(routineInfo.date);
    }
  };

  // Student count for a specific academic session taking the selected subject
  const getSessionStudentCount = (sess: string): number => {
    return records.filter((r) => {
      const s = (r.session || r.year || '').trim();
      const matchesSess = s === sess.trim() || toEnglishDigits(s) === toEnglishDigits(sess.trim());
      if (!matchesSess) return false;
      return doesStudentTakeSubject(r, selectedSubject);
    }).length;
  };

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
        localStorage.setItem('mark_list_custom_sessions', JSON.stringify(updated));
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
      localStorage.setItem('mark_list_custom_sessions', JSON.stringify(updated));
    } catch {}
    setSelectedSessions((prev) => prev.filter((s) => s !== sess));
  };

  // Save settings on changes
  useEffect(() => {
    try {
      localStorage.setItem(
        'mark_list_form_settings',
        JSON.stringify({
          selectedSessions,
          selectedSubject,
          selectedExam,
          selectedClass,
          examYear,
          fullMarks,
          subjectCode,
        })
      );
    } catch {}
  }, [selectedSessions, selectedSubject, selectedExam, selectedClass, examYear, fullMarks, subjectCode]);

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

  // Total students enrolled in the selected subject across ALL sessions in records
  const totalStudentsWithSubjectAcrossAllSessions = useMemo(() => {
    if (!selectedSubject) return 0;
    return records.filter((student) => doesStudentTakeSubject(student, selectedSubject)).length;
  }, [records, selectedSubject]);

  // Find ALL matching students enrolled in the selected subject matching selectedSessions
  const matchingStudents = useMemo(() => {
    if (!selectedSubject) return [];

    return records
      .filter((student) => {
        const isAllSession =
          selectedSessions.length === 0 ||
          selectedSessions.includes('সকল শিক্ষাবর্ষ') ||
          selectedSessions.includes('all');

        const matchesSession =
          isAllSession ||
          selectedSessions.some((sess) => {
            const studentSess = (student.session || student.year || '').trim();
            return (
              studentSess === sess.trim() ||
              toEnglishDigits(studentSess) === toEnglishDigits(sess.trim())
            );
          });

        if (!matchesSession) return false;

        return doesStudentTakeSubject(student, selectedSubject);
      })
      .sort((a, b) => {
        const rollA =
          parseInt(toEnglishDigits(String(a.classRoll || (a as any).roll || '')), 10) || 0;
        const rollB =
          parseInt(toEnglishDigits(String(b.classRoll || (b as any).roll || '')), 10) || 0;
        return rollA - rollB;
      });
  }, [records, selectedSubject, selectedSessions]);

  // Pagination calculation: exactly 34 students per page (17 in Left column, 17 in Right column)
  const pageSize = 34;
  const totalPages = Math.max(1, Math.ceil(matchingStudents.length / pageSize));

  // Build export options for pdfExportHelper
  const exportOptions: ExportMarkListOptions = useMemo(
    () => ({
      collegeInfo: effectiveCollegeInfo,
      selectedSubject,
      subjectCode,
      selectedExam,
      selectedClass,
      selectedSession: selectedSessionsDisplay,
      selectedSessions,
      examYear,
      fullMarks,
      students: matchingStudents,
    }),
    [
      effectiveCollegeInfo,
      selectedSubject,
      subjectCode,
      selectedExam,
      selectedClass,
      selectedSessionsDisplay,
      selectedSessions,
      examYear,
      fullMarks,
      matchingStudents,
    ]
  );

  // Print using hidden iframe for 100% clean formatting
  const handlePrint = async () => {
    await printMarkListWithHiddenIframe(exportOptions);
  };

  // Direct PDF Download
  const handleDirectPdfDownload = async () => {
    setIsExportingDirectPdf(true);
    setPdfProgressText('নম্বর ফর্দ PDF প্রস্তুত হচ্ছে...');
    try {
      const success = await exportMarkListToDirectPdf(exportOptions, (msg) => {
        setPdfProgressText(msg);
      });
      if (success) {
        setTimeout(() => {
          setPdfProgressText('');
          setShowPdfModal(false);
        }, 1000);
      }
    } catch (err) {
      console.error('Mark list PDF export error:', err);
      setPdfProgressText('PDF ডাউনলোডে সমস্যা হয়েছে। অফলাইন HTML ফাইল ডাউনলোড করুন।');
    } finally {
      setIsExportingDirectPdf(false);
    }
  };

  // Standalone offline HTML download
  const handleDownloadOfflineHtml = () => {
    downloadStandaloneMarkListHtml(exportOptions);
  };

  // Get 34-row slice for a specific page
  const getPageRows = (pageIdx: number) => {
    const pageStart = pageIdx * pageSize;

    const left = [];
    for (let r = 0; r < 17; r++) {
      const studentIdx = pageStart + r;
      const student = matchingStudents[studentIdx];
      const rollVal = student ? String(student.classRoll || (student as any).roll || '').trim() : '';
      const sessVal = student ? (student.session || student.year || '').trim() : '';
      left.push({
        sn: studentIdx + 1,
        roll: rollVal,
        name: student ? student.studentName : '',
        session: sessVal,
      });
    }

    const right = [];
    for (let r = 0; r < 17; r++) {
      const studentIdx = pageStart + 17 + r;
      const student = matchingStudents[studentIdx];
      const rollVal = student ? String(student.classRoll || (student as any).roll || '').trim() : '';
      const sessVal = student ? (student.session || student.year || '').trim() : '';
      right.push({
        sn: studentIdx + 1,
        roll: rollVal,
        name: student ? student.studentName : '',
        session: sessVal,
      });
    }

    return { left, right };
  };

  const pagesToRender = useMemo(() => {
    if (previewPageIndex === 'all') {
      return Array.from({ length: totalPages }, (_, i) => i);
    }
    return [Math.min(previewPageIndex, totalPages - 1)];
  }, [previewPageIndex, totalPages]);

  return (
    <div className="space-y-6">
      {/* Printable CSS style for A4 Landscape */}
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 6mm 8mm;
          }
          body {
            background: white !important;
            color: black !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          nav, sidebar, header, button, .no-print {
            display: none !important;
          }
          .print-area-wrapper {
            display: block !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .mark-list-page {
            page-break-after: always;
            break-after: page;
            min-height: 190mm;
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            margin: 0 0 20px 0 !important;
          }
          .mark-list-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      {/* Top Banner & Control Palette */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-4 no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Award className="w-6 h-6 text-emerald-400" />
              পরীক্ষার নম্বর ফর্দ (Mark List) জেনারেটর
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              ড্রপ ডাউন থেকে বিষয় নির্বাচন করুন। নির্বাচিত বিষয়ের সকল শিক্ষার্থীর রোল নম্বর দিয়ে স্বয়ংক্রিয়ভাবে বহু-পৃষ্ঠার নম্বর ফর্দ প্রস্তুত হবে।
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadOfflineHtml}
              className="flex items-center gap-1.5 bg-sky-600 hover:bg-sky-500 text-white px-4 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-sky-950/40 cursor-pointer active:scale-95 text-xs sm:text-sm"
              title="অফলাইনে ব্যবহারের জন্য স্বতন্ত্র HTML ফাইল ডাউনলোড করুন"
            >
              <FileText className="w-4 h-4" />
              <span>অফলাইন HTML</span>
            </button>
            <button
              type="button"
              onClick={() => setShowPdfModal(true)}
              className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white px-4 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-rose-950/50 cursor-pointer active:scale-95 text-xs sm:text-sm"
              title="নম্বর ফর্দ সরাসরি PDF আকারে ডাউনলোড করুন"
            >
              <FileDown className="w-4 h-4" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-5 py-2.5 rounded-xl transition-all shadow-lg flex items-center gap-2 text-xs sm:text-sm cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট নম্বর ফর্দ (A4 Landscape)</span>
            </button>
          </div>
        </div>

        {/* Input Form Controls */}
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Subject Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  <span>বিষয় নির্বাচন করুন (ড্রপ ডাউন)</span>
                </label>
                <span className="text-[11px] font-bold text-emerald-400 bg-emerald-950 px-2 py-0.5 rounded-full border border-emerald-500/30 font-mono">
                  {toBengaliNumerals(matchingStudents.length)} জন শিক্ষার্থী
                </span>
              </div>
              <select
                value={selectedSubject}
                onChange={(e) => handleSubjectChange(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500 font-semibold cursor-pointer"
              >
                {availableSubjectOptions.map((sub) => {
                  const count = records.filter((r) => doesStudentTakeSubject(r, sub)).length;
                  return (
                    <option key={sub} value={sub}>
                      {sub} ({toBengaliNumerals(count)} জন)
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Academic Session Selector (Multi-select with Custom Sessions) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-sky-400 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4" />
                  <span>শিক্ষাবর্ষ নির্বাচন (একাধিক শিক্ষাবর্ষ যুক্ত করুন) <span className="text-sky-400">*</span></span>
                </label>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={handleSelectAllSessions}
                    className="text-sky-400 hover:underline cursor-pointer font-medium"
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
                        className="inline-flex items-center gap-1.5 bg-sky-950/80 border border-sky-700/60 text-sky-200 text-xs px-2.5 py-1 rounded-lg font-medium"
                      >
                        <span>{sess}</span>
                        <span className="bg-sky-500/20 text-sky-300 text-[10px] px-1.5 py-0.2 rounded-full font-mono">
                          {toBengaliNumerals(count)} জন
                        </span>
                        {selectedSessions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => toggleSession(sess)}
                            className="text-sky-400 hover:text-red-300 cursor-pointer p-0.5 rounded"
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
                    <Plus className="w-3.5 h-3.5 text-sky-400" />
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
                        className="flex items-center gap-1 bg-sky-600 hover:bg-sky-500 disabled:opacity-40 disabled:hover:bg-sky-600 text-white font-bold px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer shrink-0"
                      >
                        <Plus className="w-3 h-3" />
                        <span>যুক্ত করুন</span>
                      </button>
                    </div>

                    {/* Session Checkbox List */}
                    <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-1 bg-slate-900/60 rounded-lg border border-slate-800/80">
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
                                ? 'bg-sky-950/60 text-sky-200 font-medium border border-sky-800/50'
                                : 'text-slate-300 hover:bg-slate-800/60'
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              {isChecked ? (
                                <CheckSquare className="w-3.5 h-3.5 text-sky-400 shrink-0" />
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
          </div>

          {/* Row 2: Exam Metadata Inputs */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {/* Exam Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">পরীক্ষার নাম</label>
              <select
                value={selectedExam}
                onChange={(e) => setSelectedExam(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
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
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                {CLASS_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Exam Year */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">পরীক্ষার সাল</label>
              <input
                type="text"
                value={examYear}
                onChange={(e) => setExamYear(e.target.value)}
                placeholder="যেমন: ২০২৪"
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 font-mono"
              />
            </div>

            {/* Full Marks */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">পূর্ণমান</label>
              <input
                type="text"
                value={fullMarks}
                onChange={(e) => setFullMarks(e.target.value)}
                placeholder="যেমন: ১০০"
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 font-mono"
              />
            </div>

            {/* Subject Code */}
            <div className="space-y-1.5 col-span-2 sm:col-span-1">
              <label className="text-xs font-medium text-slate-300">বিষয় কোড</label>
              <input
                type="text"
                value={subjectCode}
                onChange={(e) => setSubjectCode(e.target.value)}
                placeholder="যেমন: ১০১"
                className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 font-mono"
              />
            </div>
          </div>
        </div>

        {/* Quick summary and page navigator */}
        <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="flex items-center gap-1.5 text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700">
              <Users className="w-4 h-4 text-emerald-400" />
              <span>নির্বাচিত বিষয়ে পরীক্ষার্থী:</span>
              <strong className="text-white font-mono font-bold text-sm">
                {toBengaliNumerals(matchingStudents.length)} জন
              </strong>
            </span>
            <span className="flex items-center gap-1.5 text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700">
              <GraduationCap className="w-4 h-4 text-sky-400" />
              <span>শিক্ষাবর্ষ:</span>
              <strong className="text-sky-300 font-mono font-bold text-xs">
                {selectedSessionsDisplay}
              </strong>
            </span>
            {hasMultiSession && (
              <span className="hidden sm:inline-flex items-center gap-1.5 bg-sky-950/60 text-sky-300 border border-sky-800/50 px-2.5 py-1 rounded-lg text-[11px]">
                {selectedSessions.map((s) => `${s}: ${toBengaliNumerals(getSessionStudentCount(s))} জন`).join(' • ')}
              </span>
            )}
            <span className="flex items-center gap-1.5 text-slate-300 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700">
              <Layers className="w-4 h-4 text-amber-400" />
              <span>মোট পৃষ্ঠা:</span>
              <strong className="text-white font-mono font-bold text-sm">
                {toBengaliNumerals(totalPages)} টি
              </strong>
              <span className="text-[11px] text-slate-400">(প্রতি পৃষ্ঠায় ৩৪ জন)</span>
            </span>
          </div>

          {/* Page selector buttons */}
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5 bg-slate-800 p-1 rounded-xl border border-slate-700">
              <button
                type="button"
                onClick={() => setPreviewPageIndex('all')}
                className={`px-3 py-1 rounded-lg font-bold transition-all text-xs cursor-pointer ${
                  previewPageIndex === 'all'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-700'
                }`}
              >
                সকল পৃষ্ঠা ({toBengaliNumerals(totalPages)})
              </button>
              {Array.from({ length: totalPages }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPreviewPageIndex(idx)}
                  className={`w-7 h-7 rounded-lg font-mono font-bold transition-all text-xs flex items-center justify-center cursor-pointer ${
                    previewPageIndex === idx
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-700'
                  }`}
                  title={`পৃষ্ঠা ${idx + 1}`}
                >
                  {toBengaliNumerals(idx + 1)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* PDF Export Modal */}
      {showPdfModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <FileDown className="w-5 h-5 text-rose-500" />
                নম্বর ফর্দ এক্সপোর্ট অপশন
              </h3>
              <button
                type="button"
                onClick={() => setShowPdfModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              <strong>{selectedSubject}</strong> বিষয়ের <strong>{selectedSessionsDisplay}</strong> শিক্ষাবর্ষের <strong>{toBengaliNumerals(matchingStudents.length)} জন</strong> পরীক্ষার্থীর মোট <strong>{toBengaliNumerals(totalPages)} পৃষ্ঠার</strong> নম্বর ফর্দ সরাসরি PDF বা প্রিন্ট করুন।
            </p>

            {pdfProgressText && (
              <div className="bg-slate-800/90 border border-slate-700 p-3 rounded-xl flex items-center gap-2.5 text-xs text-amber-300">
                <RefreshCw className="w-4 h-4 animate-spin shrink-0 text-amber-400" />
                <span>{pdfProgressText}</span>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={handleDirectPdfDownload}
                disabled={isExportingDirectPdf}
                className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-rose-950/50 cursor-pointer disabled:opacity-50"
              >
                {isExportingDirectPdf ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>PDF তৈরি হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <FileDown className="w-4 h-4" />
                    <span>১. সরাসরি PDF ফাইল ডাউনলোড করুন</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPdfModal(false);
                  handleDownloadOfflineHtml();
                }}
                className="w-full py-2.5 px-4 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-sky-950/40 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>২. অফলাইন HTML ফাইল ডাউনলোড করুন</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowPdfModal(false);
                  handlePrint();
                }}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold rounded-xl transition-all flex items-center justify-center gap-2 text-sm shadow-lg shadow-emerald-950/40 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>৩. ব্রাউজার প্রিন্ট / Save as PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Zero students notice */}
      {matchingStudents.length === 0 && (
        <div className="bg-amber-950/40 border border-amber-500/40 p-4 rounded-xl text-amber-200 text-sm flex items-center justify-between gap-3 no-print">
          <div>
            <strong>সতর্কতা:</strong> নির্বাচিত বিষয় ({selectedSubject}) এবং শিক্ষাবর্ষ ({selectedSessionsDisplay}) অনুযায়ী কোনো শিক্ষার্থী পাওয়া যায়নি।
          </div>
          <button
            type="button"
            onClick={handleSelectAllSessions}
            className="bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold px-3 py-1.5 rounded-lg text-xs cursor-pointer shrink-0"
          >
            'সকল শিক্ষাবর্ষ' দেখুন
          </button>
        </div>
      )}

      {/* Document Pages Preview (A4 Landscape Layout) */}
      <div className="print-area-wrapper space-y-8 flex flex-col items-center">
        {pagesToRender.map((pIdx) => {
          const { left, right } = getPageRows(pIdx);
          const sessionDisplay = selectedSessionsDisplay;

          return (
            <div
              key={pIdx}
              className="mark-list-page bg-white text-slate-950 w-full max-w-[1080px] p-6 sm:p-8 rounded-sm shadow-2xl border border-slate-300 flex flex-col justify-between font-sans min-h-[640px]"
            >
              {/* Top & Header Section */}
              <div>
                {/* College Header */}
                <div className="text-center space-y-1 border-b-2 border-slate-900 pb-3">
                  <h1 className="text-2xl sm:text-3xl font-black text-slate-950 uppercase tracking-tight">
                    {effectiveCollegeInfo.name}
                  </h1>
                  <p className="text-xs font-semibold text-slate-800">
                    {effectiveCollegeInfo.location} | স্থাপিত: {toBengaliNumerals(effectiveCollegeInfo.established)}
                  </p>

                  {/* Bold Title "নম্বর ফর্দ" */}
                  <div className="pt-2 flex flex-col items-center gap-1">
                    <span className="inline-block px-10 py-1.5 bg-slate-900 text-white font-black text-xl sm:text-2xl tracking-wider rounded uppercase print:bg-black print:text-white">
                      নম্বর ফর্দ
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 mt-1">
                      {selectedExam} পরীক্ষা - {toBengaliNumerals(examYear)}
                    </span>
                  </div>
                </div>

                {/* Sub-metadata Header Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-bold text-slate-950 bg-slate-100 p-2.5 rounded border border-slate-900 my-3 print:bg-slate-100 items-center">
                  <div>
                    <span className="text-slate-600">বিষয়: </span>
                    <span className="font-extrabold text-slate-950">{selectedSubject}</span>
                    {subjectCode && <span className="font-mono ml-1 text-slate-700">({subjectCode})</span>}
                  </div>
                  <div>
                    <span className="text-slate-600">শ্রেণি: </span>
                    <span>{selectedClass}</span>
                  </div>
                  <div>
                    <span className="text-slate-600">শিক্ষাবর্ষ: </span>
                    <span className="font-mono font-bold text-slate-900">{sessionDisplay}</span>
                  </div>
                  <div className="text-right flex items-center justify-end gap-2 sm:gap-3">
                    <span>
                      <span className="text-slate-600">পূর্ণমান: </span>
                      <span className="font-mono">{toBengaliNumerals(fullMarks)}</span>
                    </span>
                    <span>
                      <span className="text-slate-600">পরীক্ষার্থী: </span>
                      <span className="font-mono">{toBengaliNumerals(matchingStudents.length)}</span>
                    </span>
                    <span className="bg-slate-900 text-white text-[10px] px-2 py-0.5 rounded font-mono font-bold print:bg-black">
                      পৃষ্ঠা {toBengaliNumerals(pIdx + 1)} / {toBengaliNumerals(totalPages)}
                    </span>
                  </div>
                </div>

                {/* Main Content Area: 2 Equal Columns Side by Side, Each with 17 Rows & 8 Columns */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 my-2">
                  {/* Left Column Table (Rows 1..17) */}
                  <div className="border border-slate-900 rounded-sm">
                    <table className="w-full table-fixed border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-200 text-slate-950 font-black border-b border-slate-900 text-center uppercase h-8 print:bg-slate-200">
                          <th className="p-0.5 border-r border-slate-900 w-[8%]">SN</th>
                          <th className="p-0.5 border-r border-slate-900 w-[14%]">Roll</th>
                          <th className="p-0.5 border-r border-slate-900 w-[13%]">CQ</th>
                          <th className="p-0.5 border-r border-slate-900 w-[13%]">MCQ</th>
                          <th className="p-0.5 border-r border-slate-900 w-[13%]">PRA</th>
                          <th className="p-0.5 border-r border-slate-900 w-[13%]">TOTAL</th>
                          <th className="p-0.5 border-r border-slate-900 w-[12%]">GPA</th>
                          <th className="p-0.5 w-[14%] whitespace-nowrap">GRADE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-900 border-slate-900">
                        {left.map((row) => (
                          <tr key={row.sn} className="h-7 text-slate-950 font-medium">
                            <td className="p-1 border-r border-slate-900 text-center font-mono font-bold bg-slate-50 print:bg-slate-100 text-[11px]">
                              {row.sn}
                            </td>
                            <td
                              className="p-1 border-r border-slate-900 text-center font-mono font-black text-sm text-slate-950 leading-tight"
                              title={row.name ? `${row.name} (রোল: ${row.roll}${row.session ? ` - ${row.session}` : ''})` : undefined}
                            >
                              <div>{row.roll}</div>
                              {hasMultiSession && row.session && (
                                <div className="text-[9px] font-normal text-slate-500 font-mono tracking-tighter">
                                  {row.session}
                                </div>
                              )}
                            </td>
                            <td className="p-1 border-r border-slate-900 text-center font-mono"></td>
                            <td className="p-1 border-r border-slate-900 text-center font-mono"></td>
                            <td className="p-1 border-r border-slate-900 text-center font-mono"></td>
                            <td className="p-1 border-r border-slate-900 text-center font-mono font-bold"></td>
                            <td className="p-1 border-r border-slate-900 text-center font-mono"></td>
                            <td className="p-1 text-center font-bold"></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Right Column Table (Rows 18..34) */}
                  <div className="border border-slate-900 rounded-sm">
                    <table className="w-full table-fixed border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-200 text-slate-950 font-black border-b border-slate-900 text-center uppercase h-8 print:bg-slate-200">
                          <th className="p-0.5 border-r border-slate-900 w-[8%]">SN</th>
                          <th className="p-0.5 border-r border-slate-900 w-[14%]">Roll</th>
                          <th className="p-0.5 border-r border-slate-900 w-[13%]">CQ</th>
                          <th className="p-0.5 border-r border-slate-900 w-[13%]">MCQ</th>
                          <th className="p-0.5 border-r border-slate-900 w-[13%]">PRA</th>
                          <th className="p-0.5 border-r border-slate-900 w-[13%]">TOTAL</th>
                          <th className="p-0.5 border-r border-slate-900 w-[12%]">GPA</th>
                          <th className="p-0.5 w-[14%] whitespace-nowrap">GRADE</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-900 border-slate-900">
                        {right.map((row) => (
                          <tr key={row.sn} className="h-7 text-slate-950 font-medium">
                            <td className="p-1 border-r border-slate-900 text-center font-mono font-bold bg-slate-50 print:bg-slate-100 text-[11px]">
                              {row.sn}
                            </td>
                            <td
                              className="p-1 border-r border-slate-900 text-center font-mono font-black text-sm text-slate-950 leading-tight"
                              title={row.name ? `${row.name} (রোল: ${row.roll}${row.session ? ` - ${row.session}` : ''})` : undefined}
                            >
                              <div>{row.roll}</div>
                              {hasMultiSession && row.session && (
                                <div className="text-[9px] font-normal text-slate-500 font-mono tracking-tighter">
                                  {row.session}
                                </div>
                              )}
                            </td>
                            <td className="p-1 border-r border-slate-900 text-center font-mono"></td>
                            <td className="p-1 border-r border-slate-900 text-center font-mono"></td>
                            <td className="p-1 border-r border-slate-900 text-center font-mono"></td>
                            <td className="p-1 border-r border-slate-900 text-center font-mono font-bold"></td>
                            <td className="p-1 border-r border-slate-900 text-center font-mono"></td>
                            <td className="p-1 text-center font-bold"></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Footer Signatures Section */}
              <div className="pt-8 flex justify-between items-end text-xs font-bold text-slate-900">
                <div className="text-center space-y-1">
                  <div className="w-40 border-b border-dashed border-slate-900 mb-1" />
                  <span>পরীক্ষকের স্বাক্ষর ও তারিখ</span>
                </div>
                <div className="text-center space-y-1">
                  <div className="w-40 border-b border-dashed border-slate-900 mb-1" />
                  <span>নিরীক্ষকের স্বাক্ষর ও তারিখ</span>
                </div>
                <div className="text-center space-y-1">
                  <div className="w-40 border-b border-dashed border-slate-900 mb-1" />
                  <span>পরীক্ষা কমিটির স্বাক্ষর</span>
                </div>
                <div className="text-center space-y-1">
                  <div className="w-40 border-b border-dashed border-slate-900 mb-1" />
                  <span>অধ্যক্ষের স্বাক্ষর ও তারিখ</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
