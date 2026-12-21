import React, { useState, useMemo, useEffect } from 'react';
import { StudentRecord } from '../types';
import { CollegeInfoData } from '../lib/firebase';
import {
  COLLEGE_INFO,
  COMPULSORY_SUBJECTS,
  SCIENCE_SUBJECTS,
  HUMANITIES_SUBJECTS,
  BUSINESS_SUBJECTS,
  FOURTH_SUBJECT_OPTIONS,
  EXAM_OPTIONS,
  SESSION_OPTIONS,
  toEnglishDigits,
} from '../data/constants';
import {
  ExportSeatPlanOptions,
  createSeatGridHelper,
  toBengaliNumerals,
  getSeatPlanPageRows,
  chunkStudentsIntoSeatPages,
  exportSeatPlanToDirectPdf,
  downloadStandaloneSeatPlanHtml,
  printSeatPlanWithHiddenIframe,
} from '../utils/pdfExportHelper';
import {
  LayoutGrid,
  Printer,
  Sparkles,
  CheckCircle2,
  Users,
  BookOpen,
  Calendar,
  Layers,
  ArrowRightLeft,
  Plus,
  ChevronDown,
  CheckSquare,
  Square,
  Search,
  X,
  FileDown,
  FileText,
  RefreshCw,
  ExternalLink,
  SlidersHorizontal,
  GraduationCap,
  Trash2,
} from 'lucide-react';

interface SeatPlanGeneratorProps {
  records: StudentRecord[];
  collegeInfo?: CollegeInfoData;
}

// Routine schedule mapping for default subject exam dates & days
const DEFAULT_SUBJECT_ROUTINES: Record<string, { date: string; day: string }> = {
  'বাংলা': { date: '১০/০৫/২০২৪', day: 'রবিবার' },
  'বাংলা ১ম পত্র': { date: '১০/০৫/২০২৪', day: 'রবিবার' },
  'বাংলা ২য় পত্র': { date: '১১/০৫/২০২৪', day: 'সোমবার' },
  'ইংরেজি': { date: '১২/০৫/২০২৪', day: 'মঙ্গলবার' },
  'ইংরেজি ১ম পত্র': { date: '১২/০৫/২০২৪', day: 'মঙ্গলবার' },
  'ইংরেজি ২য় পত্র': { date: '১৩/০৫/২০২৪', day: 'বুধবার' },
  'তথ্য ও যোগাযোগ প্রযুক্তি': { date: '১৪/০৫/২০২৪', day: 'বৃহস্পতিবার' },
  'পদার্থবিজ্ঞান': { date: '১৬/০৫/২০২৪', day: 'শনিবার' },
  'রসায়ন': { date: '১৭/০৫/২০২৪', day: 'রবিবার' },
  'জীববিজ্ঞান': { date: '১২/১০/২০২৬', day: 'সোমবার' },
  'জীববিজ্ঞান ১ম পত্র': { date: '১৮/০৫/২০২৪', day: 'সোমবার' },
  'জীববিজ্ঞান ২য় পত্র': { date: '১২/১০/২০২৬', day: 'সোমবার' },
  'জীববিজ্ঞান ২য় পত্র': { date: '১২/১০/২০২৬', day: 'সোমবার' },
  'গণিত': { date: '১৯/০৫/২০২৪', day: 'মঙ্গলবার' },
  'উচ্চতর গণিত': { date: '১৯/০৫/২০২৪', day: 'মঙ্গলবার' },
  'পৌরনীতি ও সুশাসন': { date: '১৬/০৫/২০২৪', day: 'শনিবার' },
  'অর্থনীতি': { date: '১৭/০৫/২০২৪', day: 'রবিবার' },
  'যুক্তিবিদ্যা': { date: '১৮/০৫/২০২৪', day: 'সোমবার' },
  'ইতিহাস': { date: '১৯/০৫/২০২৪', day: 'মঙ্গলবার' },
  'সংস্কৃতি': { date: '২০/০৫/২০২৪', day: 'বুধবার' },
  'হিসাববিজ্ঞান': { date: '১৬/০৫/২০২৪', day: 'শনিবার' },
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা': { date: '১৭/০৫/২০২৪', day: 'রবিবার' },
  'উৎপাদন ব্যবস্থাপনা ও বিপণন': { date: '১৮/০৫/২০২৪', day: 'সোমবার' },
  'কৃষিশিক্ষা': { date: '২০/০৫/২০২৪', day: 'বুধবার' },
  'সংস্কৃত': { date: '২১/০৫/২০২৪', day: 'বৃহস্পতিবার' },
  'ভূগোল': { date: '২২/০৫/২০২৪', day: 'শুক্রবার' },
};

const DAYS_OF_WEEK = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

export const SeatPlanGenerator: React.FC<SeatPlanGeneratorProps> = ({ records, collegeInfo }) => {
  // Collect all available subjects with 1st & 2nd paper for all except ICT
  const allAvailableSubjects = useMemo(() => {
    const rawSet = new Set<string>();
    COMPULSORY_SUBJECTS.forEach((s) => rawSet.add(s));
    SCIENCE_SUBJECTS.forEach((s) => rawSet.add(s));
    HUMANITIES_SUBJECTS.forEach((s) => rawSet.add(s));
    BUSINESS_SUBJECTS.forEach((s) => rawSet.add(s));
    FOURTH_SUBJECT_OPTIONS.forEach((s) => rawSet.add(s));

    // Also collect subjects from records
    records.forEach((r) => {
      r.compulsorySubjects?.forEach((s) => rawSet.add(s));
      r.groupSubjects?.forEach((s) => rawSet.add(s));
      if (r.fourthSubject) rawSet.add(r.fourthSubject);
    });

    const result = new Set<string>();

    // Standard preset subject list with 1st & 2nd papers (excluding ICT)
    const PRESET_ORDER = [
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

    PRESET_ORDER.forEach((p) => result.add(p));

    rawSet.forEach((s) => {
      if (!s) return;
      const trimmed = s.trim();
      if (trimmed === 'তথ্য ও যোগাযোগ প্রযুক্তি' || trimmed.includes('তথ্য ও যোগাযোগ প্রযুক্তি')) {
        result.add('তথ্য ও যোগাযোগ প্রযুক্তি');
      } else if (trimmed.endsWith('১ম পত্র') || trimmed.endsWith('২য় পত্র') || trimmed.endsWith('২য় পত্র')) {
        result.add(trimmed);
      } else {
        const base = trimmed === 'গণিত' ? 'উচ্চতর গণিত' : trimmed;
        result.add(`${base} ১ম পত্র`);
        result.add(`${base} ২য় পত্র`);
      }
    });

    return Array.from(result);
  }, [records]);

  // Form State
  const initialSub = 'বাংলা ১ম পত্র';
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([initialSub]);
  const [selectedExam, setSelectedExam] = useState<string>('অর্ধবার্ষিক');

  // Custom sessions added by the user (persisted in localStorage)
  const [customSessions, setCustomSessions] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('seat_plan_custom_sessions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });
  const [newSessionInput, setNewSessionInput] = useState<string>('');
  const [isSessionPickerOpen, setIsSessionPickerOpen] = useState<boolean>(false);

  // Available sessions derived from constants, student records, and custom additions
  const allAvailableSessions = useMemo(() => {
    const sSet = new Set<string>();
    sSet.add('২০২৫-২০২৬');
    sSet.add('২০২৪-২০২৫');
    SESSION_OPTIONS.forEach((s) => {
      if (s && s !== 'সকল শিক্ষাবর্ষ') sSet.add(s);
    });

    records.forEach((r) => {
      const s = (r.session || r.year || '').trim();
      if (s) sSet.add(s);
    });

    customSessions.forEach((s) => {
      if (s.trim()) sSet.add(s.trim());
    });

    return Array.from(sSet);
  }, [records, customSessions]);

  // Student count per academic session
  const getSessionStudentCount = (sess: string): number => {
    return records.filter((r) => {
      const s = (r.session || r.year || '').trim();
      return (
        s === sess.trim() ||
        toEnglishDigits(s) === toEnglishDigits(sess.trim())
      );
    }).length;
  };

  // Multi-session state (default to all primary sessions or loaded from localStorage)
  const [selectedSessions, setSelectedSessions] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('seat_plan_form_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.selectedSessions) && parsed.selectedSessions.length > 0) {
          return parsed.selectedSessions;
        }
      }
    } catch {}
    return ['২০২৫-২০২৬', '২০২৪-২০২৫'];
  });

  const [roomNo, setRoomNo] = useState<string>('১০১');
  const [rollStart, setRollStart] = useState<string>('');
  const [rollEnd, setRollEnd] = useState<string>('');
  
  // Subject Picker Filter & UI state
  const [subjectSearch, setSubjectSearch] = useState<string>('');
  const [isSubjectPickerOpen, setIsSubjectPickerOpen] = useState<boolean>(false);

  // Routine Date & Day State
  const [examDate, setExamDate] = useState<string>(
    DEFAULT_SUBJECT_ROUTINES[initialSub]?.date || '১০/০৫/২০২৪'
  );
  const [examDay, setExamDay] = useState<string>(
    DEFAULT_SUBJECT_ROUTINES[initialSub]?.day || 'রবিবার'
  );

  // Zig-Zag Arrangement Type
  const [zigzagType, setZigzagType] = useState<'column' | 'cross' | 'snake' | 'diagonal'>('column');

  // Bench rows per column selection (Auto 18 for 69+ students, or manual 15-20 rows)
  const [rowsOption, setRowsOption] = useState<'auto' | '18' | '17' | '16' | '15' | '20'>('auto');
  const [submittedRowsOption, setSubmittedRowsOption] = useState<'auto' | '18' | '17' | '16' | '15' | '20'>('auto');

  // PDF Export Modal and Progress State
  const [showPdfModal, setShowPdfModal] = useState<boolean>(false);
  const [isExportingDirectPdf, setIsExportingDirectPdf] = useState<boolean>(false);
  const [isExportingPDF, setIsExportingPDF] = useState<boolean>(false);
  const [pdfProgressText, setPdfProgressText] = useState<string>('');

  // Auto-update date & day when primary selected subject changes
  useEffect(() => {
    if (selectedSubjects.length > 0) {
      const primarySub = selectedSubjects[0];
      const baseSub = primarySub.replace(/ (১ম|২য়|২য়) পত্র/, '').trim();
      const routineInfo = DEFAULT_SUBJECT_ROUTINES[primarySub] || DEFAULT_SUBJECT_ROUTINES[baseSub];
      if (routineInfo) {
        setExamDate(routineInfo.date);
        setExamDay(routineInfo.day);
      }
    }
  }, [selectedSubjects]);

  // Generated State
  const [submittedSubjects, setSubmittedSubjects] = useState<string[]>([initialSub]);
  const [submittedRoom, setSubmittedRoom] = useState<string>('১০১');
  const [submittedDate, setSubmittedDate] = useState<string>(
    DEFAULT_SUBJECT_ROUTINES[initialSub]?.date || '১০/০৫/২০২৪'
  );
  const [submittedDay, setSubmittedDay] = useState<string>(
    DEFAULT_SUBJECT_ROUTINES[initialSub]?.day || 'রবিবার'
  );
  const [submittedRollStart, setSubmittedRollStart] = useState<string>('');
  const [submittedRollEnd, setSubmittedRollEnd] = useState<string>('');
  const [submittedSessions, setSubmittedSessions] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('seat_plan_form_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.selectedSessions) && parsed.selectedSessions.length > 0) {
          return parsed.selectedSessions;
        }
      }
    } catch {}
    return ['২০২৫-২০২৬', '২০২৪-২০২৫'];
  });
  const [submittedZigzag, setSubmittedZigzag] = useState<'column' | 'cross' | 'snake' | 'diagonal'>('column');
  const [isGenerated, setIsGenerated] = useState<boolean>(true);

  // Effective College Information
  const effectiveCollegeInfo = collegeInfo || COLLEGE_INFO;

  // Helper to check if a student is enrolled in a specific subject
  const isStudentTakingSubject = (student: StudentRecord, subjectName: string) => {
    const baseSub = subjectName.replace(/ (১ম|২য়|২য়) পত্র/, '').trim();
    const isMath = baseSub === 'উচ্চতর গণিত' || baseSub === 'গণিত';
    const fourth = student.fourthSubject as string | undefined;

    return (
      student.compulsorySubjects?.some((s) => s === subjectName || s === baseSub || (isMath && (s === 'গণিত' || s === 'উচ্চতর গণিত'))) ||
      student.groupSubjects?.some((s) => s === subjectName || s === baseSub || (isMath && (s === 'গণিত' || s === 'উচ্চতর গণিত'))) ||
      fourth === subjectName ||
      fourth === baseSub ||
      (isMath && (fourth === 'গণিত' || fourth === 'উচ্চতর গণিত'))
    );
  };

  // Toggle single subject selection
  const toggleSubject = (sub: string) => {
    setSelectedSubjects((prev) => {
      if (prev.includes(sub)) {
        if (prev.length === 1) return prev; // Keep at least one subject
        return prev.filter((s) => s !== sub);
      } else {
        return [...prev, sub];
      }
    });
  };

  // Toggle single session selection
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
        localStorage.setItem('seat_plan_custom_sessions', JSON.stringify(updated));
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
      localStorage.setItem('seat_plan_custom_sessions', JSON.stringify(updated));
    } catch {}
    setSelectedSessions((prev) => prev.filter((s) => s !== sess));
  };

  // Available rolls for selected subjects in current form view
  const availableRollsForSubject = useMemo(() => {
    if (selectedSubjects.length === 0) return [];

    const rollSet = new Set<string>();

    records.forEach((student) => {
      const matchesSession =
        selectedSessions.length === 0 ||
        selectedSessions.includes('সকল শিক্ষাবর্ষ') ||
        selectedSessions.some((sess) => {
          const s = (student.session || student.year || '').trim();
          return (
            s === sess.trim() ||
            toEnglishDigits(s) === toEnglishDigits(sess.trim())
          );
        });

      if (!matchesSession) return;

      const matchesAnySubject = selectedSubjects.some((sub) =>
        isStudentTakingSubject(student, sub)
      );

      if (matchesAnySubject) {
        rollSet.add(student.classRoll);
      }
    });

    return Array.from(rollSet).sort(
      (a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0)
    );
  }, [records, selectedSubjects, selectedSessions]);

  // Handle Submit
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedSubjects(selectedSubjects);
    setSubmittedRoom(roomNo);
    setSubmittedDate(examDate);
    setSubmittedDay(examDay);
    setSubmittedRollStart(rollStart);
    setSubmittedRollEnd(rollEnd);
    setSubmittedSessions(selectedSessions);
    setSubmittedZigzag(zigzagType);
    setSubmittedRowsOption(rowsOption);
    setIsGenerated(true);

    try {
      localStorage.setItem(
        'seat_plan_form_settings',
        JSON.stringify({
          selectedSubjects,
          selectedSessions,
          roomNo,
          examDate,
          examDay,
          rollStart,
          rollEnd,
          zigzagType,
          rowsOption,
        })
      );
    } catch {}
  };

  // Filter students enrolled in any of the submitted subjects and matching any of the submittedSessions
  const matchingStudents = useMemo(() => {
    if (!isGenerated || submittedSubjects.length === 0) return [];

    const studentMap = new Map<string, StudentRecord>();

    records.forEach((student) => {
      const matchesSession =
        submittedSessions.length === 0 ||
        submittedSessions.includes('সকল শিক্ষাবর্ষ') ||
        submittedSessions.some((sess) => {
          const s = (student.session || student.year || '').trim();
          return (
            s === sess.trim() ||
            toEnglishDigits(s) === toEnglishDigits(sess.trim())
          );
        });

      if (!matchesSession) return;

      const matchesAnySubject = submittedSubjects.some((sub) =>
        isStudentTakingSubject(student, sub)
      );

      if (!matchesAnySubject) return;

      // Roll filtering
      const studentRollNum = parseInt(student.classRoll, 10);
      const startNum = parseInt(submittedRollStart, 10);
      const endNum = parseInt(submittedRollEnd, 10);

      let matchesRoll = true;
      if (!isNaN(startNum) && !isNaN(studentRollNum)) {
        matchesRoll = matchesRoll && studentRollNum >= startNum;
      }
      if (!isNaN(endNum) && !isNaN(studentRollNum)) {
        matchesRoll = matchesRoll && studentRollNum <= endNum;
      }

      if (matchesRoll) {
        studentMap.set(student.id, student);
      }
    });

    return Array.from(studentMap.values()).sort((a, b) => {
      const rollA = parseInt(a.classRoll, 10) || 0;
      const rollB = parseInt(b.classRoll, 10) || 0;
      return rollA - rollB;
    });
  }, [records, isGenerated, submittedSubjects, submittedSessions, submittedRollStart, submittedRollEnd]);

  // Dynamic per-page rows & capacity calculation
  // নিয়ম: প্রথম পেজে ১৭টি বেঞ্চ (৬৮ জন শিক্ষার্থী), দ্বিতীয় পেজে ৯টি বেঞ্চ (৩৬ জন শিক্ষার্থী)
  const studentPagesInfo = useMemo(() => {
    return chunkStudentsIntoSeatPages(matchingStudents, (pageIdx) => {
      return getSeatPlanPageRows(pageIdx, submittedRowsOption);
    });
  }, [matchingStudents, submittedRowsOption]);

  const effectiveRows = useMemo(() => {
    return getSeatPlanPageRows(0, submittedRowsOption);
  }, [submittedRowsOption]);

  // Backward compatibility alias for page array
  const studentPages = useMemo(() => {
    return studentPagesInfo.map((p) => p.pageStudents);
  }, [studentPagesInfo]);

  // Sessions display text
  const submittedSessionsDisplay = useMemo(() => {
    if (submittedSessions.length === 0) return 'সকল শিক্ষাবর্ষ';
    return submittedSessions.join(', ');
  }, [submittedSessions]);

  const hasMultiSession = useMemo(() => {
    return submittedSessions.length > 1;
  }, [submittedSessions]);

  // Export Options Object
  const seatPlanExportOptions: ExportSeatPlanOptions = useMemo(
    () => ({
      students: matchingStudents,
      collegeInfo: effectiveCollegeInfo,
      subjects: submittedSubjects,
      roomNo: submittedRoom,
      examDate: submittedDate,
      examDay: submittedDay,
      session: submittedSessionsDisplay,
      sessions: submittedSessions,
      zigzagType: submittedZigzag,
      rowsPerColumn: effectiveRows,
      rowsOption: submittedRowsOption,
      getPageRows: (pageIdx: number) => getSeatPlanPageRows(pageIdx, submittedRowsOption),
    }),
    [
      matchingStudents,
      effectiveCollegeInfo,
      submittedSubjects,
      submittedRoom,
      submittedDate,
      submittedDay,
      submittedSessionsDisplay,
      submittedSessions,
      submittedZigzag,
      effectiveRows,
      submittedRowsOption,
    ]
  );

  // 1. Direct PDF Download (.pdf file download)
  const handleDirectPdfDownload = async () => {
    setIsExportingDirectPdf(true);
    setPdfProgressText('PDF প্রস্তুত হচ্ছে... পাতা বিন্যাস করা হচ্ছে');
    try {
      const ok = await exportSeatPlanToDirectPdf(seatPlanExportOptions, (msg) => {
        setPdfProgressText(msg);
      });
      if (!ok) {
        downloadStandaloneSeatPlanHtml(seatPlanExportOptions);
      }
    } catch (err) {
      console.error('Direct PDF export error:', err);
      downloadStandaloneSeatPlanHtml(seatPlanExportOptions);
    } finally {
      setTimeout(() => {
        setIsExportingDirectPdf(false);
        setPdfProgressText('');
      }, 2000);
    }
  };

  // 2. Download Standalone Offline Printable HTML (.html file)
  const handleDownloadOfflineHtml = () => {
    downloadStandaloneSeatPlanHtml(seatPlanExportOptions);
  };

  // 3. Print via hidden iframe (bypasses iframe restrictions and popup blockers)
  const handleHiddenIframePrint = async () => {
    setIsExportingPDF(true);
    try {
      await printSeatPlanWithHiddenIframe(seatPlanExportOptions);
    } catch (err) {
      console.error('Print error:', err);
      window.print();
    } finally {
      setIsExportingPDF(false);
    }
  };

  // 4. Main Print Button: "সিট প্ল্যান প্রিন্ট করুন (A4)"
  const handlePrint = () => {
    setIsGenerated(true);
    handleHiddenIframePrint();
  };

  // 5. Open Modal: "Export PDF"
  const handleExportPDF = () => {
    setShowPdfModal(true);
  };

  return (
    <div className="space-y-6">
      {/* Top Header Bar (Hidden during Print) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800 no-print">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
            <LayoutGrid className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-100 flex items-center gap-2">
              সিট প্ল্যান জেনারেটর (Seat Plan)
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              A4 কাগজে ২ কলামের {effectiveRows} সারিতে (প্রতি সারিতে ২ আসন) জিক-জ্যাক নিয়মে পরীক্ষার সিট প্ল্যান
            </p>
          </div>
        </div>

        {isGenerated && matchingStudents.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {/* Offline HTML Quick Download */}
            <button
              type="button"
              onClick={handleDownloadOfflineHtml}
              className="flex items-center justify-center gap-1.5 bg-sky-950/70 hover:bg-sky-900/80 border border-sky-600/50 text-sky-200 font-bold px-3.5 py-2.5 rounded-xl transition-all text-xs cursor-pointer active:scale-95 shadow-lg"
              title="অফলাইন HTML ফাইল ডাউনলোড করুন"
            >
              <FileText className="w-4 h-4 text-sky-400" />
              <span>অফলাইন ফাইল (.html)</span>
            </button>

            {/* Export PDF Modal Button */}
            <button
              type="button"
              onClick={handleExportPDF}
              className="flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-rose-950/50 cursor-pointer active:scale-95 text-xs sm:text-sm"
              title="সরাসরি PDF ডাউনলোড বা এক্সপোর্ট করুন"
            >
              <FileDown className="w-4 h-4" />
              <span>Export PDF</span>
            </button>

            {/* Main Print Button: সিট প্ল্যান প্রিন্ট করুন (A4) */}
            <button
              type="button"
              onClick={handlePrint}
              disabled={isExportingPDF}
              className="flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold px-5 py-2.5 rounded-xl transition-all shadow-lg shadow-emerald-950/50 cursor-pointer active:scale-95 disabled:opacity-50"
            >
              <Printer className="w-4 h-4" />
              <span>{isExportingPDF ? 'প্রিন্ট হচ্ছে...' : 'সিট প্ল্যান প্রিন্ট করুন (A4)'}</span>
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
                    সিট প্ল্যান PDF এক্সপোর্ট ও প্রিন্ট
                  </div>
                  <div className="text-[11px] text-slate-400 font-normal">
                    {matchingStudents.length} জন শিক্ষার্থী • শিক্ষাবর্ষ: {submittedSessionsDisplay} • মোট {studentPagesInfo.length} টি A4 পাতা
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
                    সব শিক্ষার্থীর সিট প্ল্যান একক PDF ফাইলে রূপান্তরিত হয়ে সরাসরি আপনার ডিভাইসে ডাউনলোড হবে।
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

              {/* Option 3: Browser Direct Print via Hidden Iframe */}
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-emerald-500/30 hover:border-emerald-500/60 transition-colors flex flex-col justify-between space-y-2.5">
                <div>
                  <div className="flex items-center gap-2 font-bold text-emerald-400 mb-1">
                    <Printer className="w-4 h-4" />
                    <span>৩. ব্রাউজারে সরাসরি প্রিন্ট (Save as PDF)</span>
                  </div>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    হিডেন ফ্রেমের মাধ্যমে ব্রাউজারের প্রিন্ট ডায়ালগ খুলুন এবং "Save as PDF" অপশন দিয়ে A4 সেভ করুন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleHiddenIframePrint}
                  disabled={isExportingPDF}
                  className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-xs disabled:opacity-50"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isExportingPDF ? 'প্রিন্ট ডায়ালগ খুলছে...' : 'প্রিন্ট ডায়ালগ ওপেন'}</span>
                </button>
              </div>

              {/* Option 4: Fullscreen Preview in New Tab */}
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-700 hover:border-slate-500 transition-colors flex flex-col justify-between space-y-2.5">
                <div>
                  <div className="flex items-center gap-2 font-bold text-slate-200 mb-1">
                    <ExternalLink className="w-4 h-4 text-emerald-400" />
                    <span>৪. নতুন ট্যাবে ফুলস্ক্রিন প্রিভিউ</span>
                  </div>
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    আইফ্রেম ফ্রেম বাউন্ডারি ছাড়া নতুন ব্রাউজার উইন্ডোতে সম্পূর্ণ সিট প্ল্যান শিটটি ওপেন করুন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const htmlContent = downloadStandaloneSeatPlanHtml; // will trigger standalone html
                    handleDownloadOfflineHtml();
                  }}
                  className="w-full py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>HTML ফাইল ওপেন/ডাউনলোড</span>
                </button>
              </div>
            </div>

            <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-2xl text-[11px] text-slate-400 space-y-1">
              <div className="font-semibold text-slate-300">💡 নিখুঁত প্রিন্টিং টিপস:</div>
              <div>• ৬৯ জনের তালিকার ক্ষেত্রে স্বয়ংক্রিয়ভাবে ১৮ সারি (৭২ আসন) ১ পৃষ্ঠায় প্রিন্ট হবে।</div>
              <div>• প্রিন্ট ডায়ালগে <strong>More settings &gt; Margin: None/Minimum</strong> এবং <strong>Background graphics: [✓] চালু</strong> রাখুন।</div>
            </div>
          </div>
        </div>
      )}

      {/* Control Palette (Hidden during Print) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5 no-print shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
            <Sparkles className="w-4 h-4" />
            <span>বিষয়, পরীক্ষার তারিখ ও সিট প্ল্যান তথ্য সেটআপ</span>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            মোট তালিকাভুক্ত বিষয়: {allAvailableSubjects.length}টি
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Subject Selector (Multi-select) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                  <span>বিষয়/সাবজেক্ট নির্বাচন (এক বা একাধিক) <span className="text-emerald-400">*</span></span>
                </label>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSelectedSubjects([...allAvailableSubjects])}
                    className="text-emerald-400 hover:underline cursor-pointer font-medium"
                  >
                    সব নির্বাচন
                  </button>
                  <span className="text-slate-600">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedSubjects([initialSub])}
                    className="text-slate-400 hover:underline cursor-pointer font-medium"
                  >
                    রিসেট
                  </button>
                </div>
              </div>

              {/* Selected Subjects Chips & Toggle Button */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2 min-h-[42px] space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedSubjects.map((sub) => (
                    <span
                      key={sub}
                      className="inline-flex items-center gap-1 bg-emerald-950/80 border border-emerald-700/60 text-emerald-200 text-xs px-2.5 py-1 rounded-lg font-medium"
                    >
                      <span>{sub}</span>
                      {selectedSubjects.length > 1 && (
                        <button
                          type="button"
                          onClick={() => toggleSubject(sub)}
                          className="text-emerald-400 hover:text-red-300 cursor-pointer p-0.5 rounded"
                          title="সরিয়ে ফেলুন"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}

                  <button
                    type="button"
                    onClick={() => setIsSubjectPickerOpen(!isSubjectPickerOpen)}
                    className="inline-flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-2.5 py-1 rounded-lg font-medium transition-all cursor-pointer border border-slate-700 ml-auto sm:ml-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-400" />
                    <span>বিষয় যোগ/পরিবর্তন</span>
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isSubjectPickerOpen ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {/* Dropdown / Checkbox Panel */}
                {isSubjectPickerOpen && (
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-500" />
                      <input
                        type="text"
                        value={subjectSearch}
                        onChange={(e) => setSubjectSearch(e.target.value)}
                        placeholder="বিষয় খুঁজুন..."
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-1 bg-slate-900/60 rounded-lg border border-slate-800/80">
                      {allAvailableSubjects
                        .filter((s) => !subjectSearch.trim() || s.toLowerCase().includes(subjectSearch.toLowerCase().trim()))
                        .map((sub) => {
                          const isChecked = selectedSubjects.includes(sub);
                          return (
                            <div
                              key={sub}
                              onClick={() => toggleSubject(sub)}
                              className={`flex items-center gap-2 p-1.5 rounded-md text-xs cursor-pointer select-none transition-colors ${
                                isChecked
                                  ? 'bg-emerald-950/60 text-emerald-200 font-medium border border-emerald-800/50'
                                  : 'text-slate-300 hover:bg-slate-800/60'
                              }`}
                            >
                              {isChecked ? (
                                <CheckSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : (
                                <Square className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                              )}
                              <span className="truncate">{sub}</span>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Academic Session Selector (Multi-select with Add Custom Session) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-emerald-400" />
                  <span>শিক্ষাবর্ষ নির্বাচন (একাধিক শিক্ষাবর্ষ যুক্ত করুন) <span className="text-emerald-400">*</span></span>
                </label>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={handleSelectAllSessions}
                    className="text-emerald-400 hover:underline cursor-pointer font-medium"
                    title="সব শিক্ষাবর্ষ নির্বাচন করুন"
                  >
                    সব নির্বাচন ({records.length} জন)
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
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2 min-h-[42px] space-y-2">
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
                          {count} জন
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
                        className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:hover:bg-emerald-600 text-slate-950 font-bold px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer shrink-0"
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
                                ({count} জন)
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

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 pt-2 border-t border-slate-800/60">
            {/* Room No Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                কক্ষ নম্বর / রুম নং
              </label>
              <input
                type="text"
                value={roomNo}
                onChange={(e) => setRoomNo(e.target.value)}
                placeholder="যেমন: ১০১"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            {/* Exam Date */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-emerald-400" />
                <span>পরীক্ষার তারিখ (রুটিন হতে)</span>
              </label>
              <input
                type="text"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                placeholder="যেমন: ১০/০৫/২০২৪"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors font-mono"
              />
            </div>

            {/* Exam Day */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                পরীক্ষার বার
              </label>
              <select
                value={examDay}
                onChange={(e) => setExamDay(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors"
              >
                {DAYS_OF_WEEK.map((day) => (
                  <option key={day} value={day}>
                    {day}
                  </option>
                ))}
              </select>
            </div>

            {/* Roll Range (Start & End) */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-300">
                রোল রেঞ্জ শুরু - শেষ (ঐচ্ছিক)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={rollStart}
                  onChange={(e) => setRollStart(toEnglishDigits(e.target.value))}
                  placeholder="শুরু (101)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors font-mono"
                />
                <input
                  type="text"
                  value={rollEnd}
                  onChange={(e) => setRollEnd(toEnglishDigits(e.target.value))}
                  placeholder="শেষ (150)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500 transition-colors font-mono"
                />
              </div>
            </div>
          </div>

          {/* Zig-Zag Pattern Selector */}
          <div className="pt-2 border-t border-slate-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
              <ArrowRightLeft className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>জিক-জ্যাক (Zig-Zag) সাজানোর পদ্ধতি:</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setZigzagType('column')}
                title="কলাম-১ ও কলাম-২ উভয়টিতে সর্বদা সমান সংখ্যক রোল বণ্টিত থাকবে"
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  zigzagType === 'column'
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                উভয় কলামে সমান বিন্যাস (ডিফল্ট)
              </button>
              <button
                type="button"
                onClick={() => setZigzagType('cross')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  zigzagType === 'cross'
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                ক্রস-কলাম (Cross-Column)
              </button>
              <button
                type="button"
                onClick={() => setZigzagType('snake')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  zigzagType === 'snake'
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                স্নেক জিক-জ্যাক (Snake)
              </button>
              <button
                type="button"
                onClick={() => setZigzagType('diagonal')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  zigzagType === 'diagonal'
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                কোনা-কুনি
              </button>
            </div>
          </div>

          {/* Bench Rows Per Column Selector (Capacity per A4 Page) */}
          <div className="pt-2 border-t border-slate-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
              <SlidersHorizontal className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>প্রতি কলামে বেঞ্চ/সারি সংখ্যা (A4 পেজ ক্যাপাসিটি):</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setRowsOption('auto')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  rowsOption === 'auto'
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
                title="১ম পেজে ১৭ বেঞ্চ (৬৮ শিক্ষার্থী) এবং ২য় পেজে ৯ বেঞ্চ (৩৬ শিক্ষার্থী)"
              >
                ১ম পেজ ১৭ বেঞ্চ (৬৮ জন) + ২য় পেজ ৯ বেঞ্চ (৩৬ জন) [ডিফল্ট]
              </button>
              <button
                type="button"
                onClick={() => setRowsOption('17')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  rowsOption === '17'
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
                title="১৭ সারি (৬৮ আসন)"
              >
                ১৭ সারি (৬৮ আসন)
              </button>
              <button
                type="button"
                onClick={() => setRowsOption('16')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  rowsOption === '16'
                    ? 'bg-emerald-600 border-emerald-500 text-white shadow-md'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                ১৬ সারি (৬৪ আসন)
              </button>
            </div>
          </div>

          {/* Display Student Roll Numbers fetched from Student List Database */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-slate-300">
              <span className="font-semibold flex items-center gap-1.5 text-emerald-400">
                <Users className="w-3.5 h-3.5" />
                শিক্ষার্থী ডাটাবেজ হতে প্রাপ্ত রোল নম্বরসমূহ ({selectedSubjects.join(', ')}):
              </span>
              <span className="text-slate-400 text-[11px] font-mono">
                {availableRollsForSubject.length} জন নিবন্ধিত
              </span>
            </div>
            {availableRollsForSubject.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {availableRollsForSubject.map((roll) => (
                  <span
                    key={roll}
                    className="bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 px-2 py-0.5 rounded font-mono font-medium text-[11px]"
                  >
                    রোল: {roll}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-slate-500 italic text-[11px]">
                উক্ত বিষয়সমূহে কোনো শিক্ষার্থীর ডাটাবেজ রেকর্ডে পাওয়া যায়নি।
              </p>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold px-6 py-2.5 rounded-xl transition-all shadow-lg shadow-emerald-950/50 cursor-pointer active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>সাবমিট (সিট প্ল্যান তৈরি করুন)</span>
            </button>
          </div>
        </form>
      </div>

      {/* Generated Seat Plan Area */}
      {isGenerated && (
        <div className="space-y-6">
          {/* Summary Bar */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-3 text-slate-200 text-sm flex-wrap">
              <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                বিষয়: <strong className="text-emerald-400">{submittedSubjects.join(', ')}</strong> | শিক্ষাবর্ষ:{' '}
                <strong className="text-sky-300">{submittedSessionsDisplay}</strong> | কক্ষ নং:{' '}
                <strong className="text-white">{submittedRoom || '১০১'}</strong> | তারিখ:{' '}
                <strong className="text-emerald-300 font-mono">{submittedDate} ({submittedDay})</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              {submittedSessions.length > 1 && (
                <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-400">
                  {submittedSessions.map((sess) => {
                    const count = matchingStudents.filter((st) => {
                      const s = (st.session || st.year || '').trim();
                      return s === sess || toEnglishDigits(s) === toEnglishDigits(sess);
                    }).length;
                    return (
                      <span key={sess} className="bg-slate-950 px-2 py-0.5 rounded border border-slate-800 text-[11px]">
                        {sess}: <strong className="text-sky-300 font-mono">{count}জন</strong>
                      </span>
                    );
                  })}
                </div>
              )}
              <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs px-3 py-1 rounded-full font-bold font-mono">
                মোট পরীক্ষার্থী: {matchingStudents.length} জন
              </div>
            </div>
          </div>

          {/* Empty state if no student found for selected subject */}
          {matchingStudents.length === 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center text-slate-400 space-y-3 no-print">
              <Users className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-lg font-semibold text-slate-200">
                "{submittedSubjects.join(', ')}" বিষয়সমূহে কোনো শিক্ষার্থী পাওয়া যায়নি
              </h3>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                অন্য কোনো বিষয় বা শিক্ষাবর্ষ নির্বাচন করে 'সাবমিট (সিট প্ল্যান তৈরি করুন)' বাটনে ক্লিক করুন।
              </p>
            </div>
          )}

          {/* Printable Seat Sheets (A4 Layout - 2 Columns x dynamic rows x 2 Seats) */}
          {studentPagesInfo.map(({ pageStudents, rows: pageRows }, pageIdx) => {
            const grid = createSeatGridHelper(pageStudents, pageRows, submittedZigzag);

            return (
              <div
                key={pageIdx}
                className="print-page bg-white text-slate-950 border-2 border-slate-900 rounded-2xl p-6 shadow-2xl space-y-4 print:border-none print:shadow-none print:p-0 print:m-0 print:bg-white"
              >
                {/* Header (Strictly College Name, Seat Plan Title, Subject, Room, Date & Day - NO department, session, reg. no., or info center text) */}
                <div className="text-center pb-3 border-b-2 border-slate-900 space-y-1">
                  <h1 className="text-xl sm:text-2xl font-black tracking-wide font-serif text-slate-950">
                    {effectiveCollegeInfo.name}
                  </h1>
                  <p className="text-xs font-semibold text-slate-800">
                    {effectiveCollegeInfo.location}
                  </p>
                  <div className="inline-block bg-slate-950 text-white font-bold text-xs sm:text-sm px-4 py-0.5 rounded-full mt-1 print:bg-black print:text-white">
                    পরীক্ষার সিট প্ল্যান (Seat Plan)
                  </div>

                  {/* Metadata Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs font-bold text-slate-900 px-2 border-t border-slate-300 mt-2">
                    <span>বিষয়: <strong className="text-slate-950">{submittedSubjects.join(', ')}</strong></span>
                    {submittedSessionsDisplay && (
                      <span>শিক্ষাবর্ষ: <strong className="text-slate-950">{submittedSessionsDisplay}</strong></span>
                    )}
                    <span>কক্ষ নম্বর: <strong className="text-slate-950">{submittedRoom || '১০১'}</strong></span>
                    <span>তারিখ ও বার: <strong className="text-slate-950">{submittedDate} ({submittedDay})</strong></span>
                    <span className="font-mono">মোট পরীক্ষার্থী: {pageStudents.length} জন</span>
                  </div>
                </div>

                {/* Grid: 2 Columns side-by-side */}
                <div className="grid grid-cols-2 gap-3 print:gap-2">
                  {/* Column 1 */}
                  <div className="border border-slate-900 rounded-lg overflow-hidden">
                    <div className="bg-slate-950 text-white text-center text-xs font-bold py-1 print:bg-black print:text-white flex items-center justify-center gap-1.5">
                      <span>কলাম - ১ (বেঞ্চ ১ হতে {pageRows})</span>
                      <span className="text-[11px] font-mono text-emerald-400 print:text-white">
                        ({toBengaliNumerals(grid[0].flat().filter(Boolean).length)} জন)
                      </span>
                    </div>
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-900 text-[11px]">
                          <th className="py-1 px-1.5 border-r border-slate-900 w-10 text-center">সারি</th>
                          <th className="py-1 px-1.5 border-r border-slate-900 w-1/2 text-center">আসন - ১ (রোল)</th>
                          <th className="py-1 px-1.5 text-center">আসন - ২ (রোল)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {grid[0].map((seats, rowIdx) => (
                          <tr key={rowIdx} className="hover:bg-slate-50 transition-colors">
                            <td className="py-1 px-1 text-center font-bold font-mono border-r border-slate-800 bg-slate-100/60 text-[11px]">
                              {rowIdx + 1}
                            </td>
                            {/* Seat 1 */}
                            <td className="py-1 px-1.5 text-center border-r border-slate-800">
                              {seats[0] ? (
                                <div className="leading-tight">
                                  <span className="font-mono font-black text-sm block text-slate-950">
                                    {seats[0].classRoll}
                                  </span>
                                  <span className="text-[10px] text-slate-600 block truncate max-w-[110px] mx-auto">
                                    {seats[0].studentName}
                                  </span>
                                  {hasMultiSession && (seats[0].session || seats[0].year) && (
                                    <span className="text-[9px] text-slate-500 font-mono block">
                                      {seats[0].session || seats[0].year}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300 font-mono text-[10px]">---</span>
                              )}
                            </td>
                            {/* Seat 2 */}
                            <td className="py-1 px-1.5 text-center">
                              {seats[1] ? (
                                <div className="leading-tight">
                                  <span className="font-mono font-black text-sm block text-slate-950">
                                    {seats[1].classRoll}
                                  </span>
                                  <span className="text-[10px] text-slate-600 block truncate max-w-[110px] mx-auto">
                                    {seats[1].studentName}
                                  </span>
                                  {hasMultiSession && (seats[1].session || seats[1].year) && (
                                    <span className="text-[9px] text-slate-500 font-mono block">
                                      {seats[1].session || seats[1].year}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300 font-mono text-[10px]">---</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Column 2 */}
                  <div className="border border-slate-900 rounded-lg overflow-hidden">
                    <div className="bg-slate-950 text-white text-center text-xs font-bold py-1 print:bg-black print:text-white flex items-center justify-center gap-1.5">
                      <span>কলাম - ২ (বেঞ্চ ১ হতে {pageRows})</span>
                      <span className="text-[11px] font-mono text-emerald-400 print:text-white">
                        ({toBengaliNumerals(grid[1].flat().filter(Boolean).length)} জন)
                      </span>
                    </div>
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-900 text-[11px]">
                          <th className="py-1 px-1.5 border-r border-slate-900 w-10 text-center">সারি</th>
                          <th className="py-1 px-1.5 border-r border-slate-900 w-1/2 text-center">আসন - ১ (রোল)</th>
                          <th className="py-1 px-1.5 text-center">আসন - ২ (রোল)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {grid[1].map((seats, rowIdx) => (
                          <tr key={rowIdx} className="hover:bg-slate-50 transition-colors">
                            <td className="py-1 px-1 text-center font-bold font-mono border-r border-slate-800 bg-slate-100/60 text-[11px]">
                              {rowIdx + 1}
                            </td>
                            {/* Seat 1 */}
                            <td className="py-1 px-1.5 text-center border-r border-slate-800">
                              {seats[0] ? (
                                <div className="leading-tight">
                                  <span className="font-mono font-black text-sm block text-slate-950">
                                    {seats[0].classRoll}
                                  </span>
                                  <span className="text-[10px] text-slate-600 block truncate max-w-[110px] mx-auto">
                                    {seats[0].studentName}
                                  </span>
                                  {hasMultiSession && (seats[0].session || seats[0].year) && (
                                    <span className="text-[9px] text-slate-500 font-mono block">
                                      {seats[0].session || seats[0].year}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300 font-mono text-[10px]">---</span>
                              )}
                            </td>
                            {/* Seat 2 */}
                            <td className="py-1 px-1.5 text-center">
                              {seats[1] ? (
                                <div className="leading-tight">
                                  <span className="font-mono font-black text-sm block text-slate-950">
                                    {seats[1].classRoll}
                                  </span>
                                  <span className="text-[10px] text-slate-600 block truncate max-w-[110px] mx-auto">
                                    {seats[1].studentName}
                                  </span>
                                  {hasMultiSession && (seats[1].session || seats[1].year) && (
                                    <span className="text-[9px] text-slate-500 font-mono block">
                                      {seats[1].session || seats[1].year}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-300 font-mono text-[10px]">---</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Footer Page Number */}
                <div className="pt-2 border-t border-slate-300 flex justify-between items-center text-[10px] text-slate-600 font-mono">
                  <span>সিট প্ল্যান লেআউট (A4 - ২ কলাম, {pageRows} সারি, জিক-জ্যাক বিন্যাস)</span>
                  <span>পৃষ্ঠা: {pageIdx + 1} / {studentPagesInfo.length}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
