import React, { useState, useMemo, useRef, useEffect } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { StudentRecord } from '../types';
import { COLLEGE_INFO, DEFAULT_SUBJECT_ROUTINES } from '../data/constants';
import { CollegeInfoData } from '../lib/firebase';
import {
  ExportRoomReportOptions,
  buildCleanRoomReportHtml,
  downloadStandaloneRoomReportHtml,
  printRoomReportWithHiddenIframe,
  exportRoomReportToDirectPdf,
} from '../utils/pdfExportHelper';
import {
  Printer,
  Calendar,
  Building,
  CheckCircle2,
  FileSpreadsheet,
  Search,
  Users,
  FileDown,
  FileText,
  RefreshCw,
  X,
  BookOpen,
  ChevronDown,
  Check,
  Plus,
} from 'lucide-react';

interface RoomReportGeneratorProps {
  records: StudentRecord[];
  collegeInfo?: CollegeInfoData;
}

interface RoomData {
  roomNo: string;
  totalStudents: number | '';
  presentStudents: number | '';
  absentStudents: number | '';
  remarks: string;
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
];

const EXAM_OPTIONS = ['অর্ধ বার্ষিক', 'বার্ষিক', 'প্রাক নির্বাচনী', 'নির্বাচনী'];
const DAYS_OF_WEEK = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

export const RoomReportGenerator: React.FC<RoomReportGeneratorProps> = ({ records, collegeInfo }) => {
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['বাংলা ১ম পত্র']);
  const [isSubjectDropdownOpen, setIsSubjectDropdownOpen] = useState<boolean>(false);
  const [subjectSearchQuery, setSubjectSearchQuery] = useState<string>('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [examName, setExamName] = useState<string>('অর্ধ বার্ষিক');
  const [examDate, setExamDate] = useState<string>('১০/০৫/২০২৪');
  const [examDay, setExamDay] = useState<string>('রবিবার');
  const [roomNo, setRoomNo] = useState<string>('কক্ষ নং-১০১');

  const [isSubmitted, setIsSubmitted] = useState<boolean>(true);
  const [showPdfModal, setShowPdfModal] = useState<boolean>(false);
  const [isExportingDirectPdf, setIsExportingDirectPdf] = useState<boolean>(false);
  const [pdfProgressText, setPdfProgressText] = useState<string>('');

  const effectiveCollegeInfo = collegeInfo || COLLEGE_INFO;

  // Formatted exam name without hardcoded year
  const displayExamName = examName.includes('পরীক্ষা') ? examName : `${examName} পরীক্ষা`;

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsSubjectDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Display rows count (at least 4, or match number of selected subjects)
  const displayRowCount = Math.max(4, selectedSubjects.length);

  // Default Room rows
  const [rooms, setRooms] = useState<RoomData[]>([
    { roomNo: 'কক্ষ-১০১', totalStudents: '', presentStudents: '', absentStudents: '', remarks: '' },
    { roomNo: 'কক্ষ-১০২', totalStudents: '', presentStudents: '', absentStudents: '', remarks: '' },
    { roomNo: 'কক্ষ-১০৩', totalStudents: '', presentStudents: '', absentStudents: '', remarks: '' },
    { roomNo: 'কক্ষ-১০৪', totalStudents: '', presentStudents: '', absentStudents: '', remarks: '' },
  ]);

  // Keep rooms array large enough to cover all display rows
  useEffect(() => {
    setRooms((prev) => {
      if (prev.length >= displayRowCount) return prev;
      const extraCount = displayRowCount - prev.length;
      const extraRows: RoomData[] = Array.from({ length: extraCount }).map((_, i) => ({
        roomNo: `কক্ষ-${101 + prev.length + i}`,
        totalStudents: '',
        presentStudents: '',
        absentStudents: '',
        remarks: '',
      }));
      return [...prev, ...extraRows];
    });
  }, [displayRowCount]);

  // Toggle single subject selection
  const handleToggleSubject = (sub: string) => {
    setSelectedSubjects((prev) => {
      const exists = prev.includes(sub);
      let next: string[];
      if (exists) {
        next = prev.filter((s) => s !== sub);
      } else {
        next = [...prev, sub];
      }

      // Auto update routine date & day if adding the first subject
      if (!exists && prev.length === 0) {
        const baseSub = sub.replace(/ (১ম|২য়) পত্র/, '').trim();
        const routineInfo = DEFAULT_SUBJECT_ROUTINES[sub] || DEFAULT_SUBJECT_ROUTINES[baseSub];
        if (routineInfo) {
          setExamDate(routineInfo.date);
          setExamDay(routineInfo.day);
        }
      }

      return next;
    });
  };

  // Quick group selections
  const handleSelectGroup = (groupType: 'science' | 'arts' | 'commerce' | 'compulsory' | 'clear') => {
    if (groupType === 'clear') {
      setSelectedSubjects([]);
      return;
    }

    let subjectsToAdd: string[] = [];
    if (groupType === 'compulsory') {
      subjectsToAdd = ['বাংলা ১ম পত্র', 'ইংরেজি ১ম পত্র', 'তথ্য ও যোগাযোগ প্রযুক্তি'];
    } else if (groupType === 'science') {
      subjectsToAdd = ['পদার্থবিজ্ঞান ১ম পত্র', 'রসায়ন ১ম পত্র', 'উচ্চতর গণিত ১ম পত্র', 'জীববিজ্ঞান ১ম পত্র'];
    } else if (groupType === 'commerce') {
      subjectsToAdd = ['হিসাববিজ্ঞান ১ম পত্র', 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা ১ম পত্র', 'উৎপাদন ব্যবস্থাপনা ও বিপণন ১ম পত্র'];
    } else if (groupType === 'arts') {
      subjectsToAdd = ['পৌরনীতি ও সুশাসন ১ম পত্র', 'অর্থনীতি ১ম পত্র', 'যুক্তিবিদ্যা ১ম পত্র', 'সমাজকর্ম ১ম পত্র'];
    }

    setSelectedSubjects((prev) => {
      const merged = Array.from(new Set([...prev, ...subjectsToAdd]));
      if (prev.length === 0 && subjectsToAdd[0]) {
        const first = subjectsToAdd[0];
        const baseSub = first.replace(/ (১ম|২য়) পত্র/, '').trim();
        const routineInfo = DEFAULT_SUBJECT_ROUTINES[first] || DEFAULT_SUBJECT_ROUTINES[baseSub];
        if (routineInfo) {
          setExamDate(routineInfo.date);
          setExamDay(routineInfo.day);
        }
      }
      return merged;
    });
  };

  // Filtered subject list based on search
  const filteredSubjectOptions = useMemo(() => {
    if (!subjectSearchQuery.trim()) return ALL_SUBJECT_OPTIONS;
    const q = subjectSearchQuery.trim().toLowerCase();
    return ALL_SUBJECT_OPTIONS.filter((s) => s.toLowerCase().includes(q));
  }, [subjectSearchQuery]);

  // Calculate total students enrolled in ANY of the selected subjects across all records
  const matchingStudentsCount = useMemo(() => {
    if (selectedSubjects.length === 0) return 0;
    return records.filter((st) => {
      const allSubs = [
        ...(st.compulsorySubjects || []),
        ...(st.groupSubjects || []),
        ...(st.fourthSubject ? [st.fourthSubject] : []),
      ].map((s) => s.trim().toLowerCase());
      return selectedSubjects.some((sel) => {
        const normSel = sel.trim().toLowerCase();
        return allSubs.some((sub) => sub === normSel || sub.includes(normSel) || normSel.includes(sub));
      });
    }).length;
  }, [records, selectedSubjects]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitted(true);
  };

  const handleRoomChange = (index: number, field: keyof RoomData, value: any) => {
    setRooms((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };

      // Auto update absent if present is entered
      if (field === 'presentStudents' && value !== '') {
        const pres = Number(value) || 0;
        const tot = Number(updated[index].totalStudents) || 0;
        updated[index].absentStudents = Math.max(0, tot - pres);
      }

      return updated;
    });
  };

  const exportOptions: ExportRoomReportOptions = useMemo(() => ({
    collegeInfo: effectiveCollegeInfo,
    examName: displayExamName,
    subjects: selectedSubjects,
    roomNo,
    examDate,
    examDay,
    rooms,
    displayRowCount,
  }), [effectiveCollegeInfo, displayExamName, selectedSubjects, roomNo, examDate, examDay, rooms, displayRowCount]);

  const handlePrint = async () => {
    await printRoomReportWithHiddenIframe(exportOptions);
  };

  // Direct PDF Download via clean offscreen renderer & jsPDF (A4 Landscape)
  const handleDirectPdfDownload = async () => {
    setIsExportingDirectPdf(true);
    setPdfProgressText('কক্ষ প্রতিবেদনের PDF প্রস্তুত হচ্ছে...');
    try {
      const success = await exportRoomReportToDirectPdf(exportOptions, (msg) => {
        setPdfProgressText(msg);
      });
      if (success) {
        setTimeout(() => {
          setPdfProgressText('');
          setShowPdfModal(false);
        }, 1000);
      }
    } catch (err) {
      console.error('PDF export failed:', err);
      setPdfProgressText('PDF এক্সপোর্টে সমস্যা হয়েছে। অফলাইন HTML ফাইল ডাউনলোড করুন।');
    } finally {
      setIsExportingDirectPdf(false);
    }
  };

  // Standalone offline HTML file download (100% self-contained, offline-ready)
  const handleDownloadOfflineHtml = () => {
    downloadStandaloneRoomReportHtml(exportOptions);
  };

  const grandTotalStudents = rooms.reduce((acc, r) => acc + (Number(r.totalStudents) || 0), 0);
  const grandTotalPresent = rooms.reduce((acc, r) => acc + (r.presentStudents !== '' ? Number(r.presentStudents) : 0), 0);
  const grandTotalAbsent = rooms.reduce((acc, r) => acc + (r.absentStudents !== '' ? Number(r.absentStudents) : 0), 0);

  return (
    <div className="space-y-6">
      {/* Printable CSS overrides for A4 Landscape */}
      <style>{`
        @media print {
          @page {
            size: A4 landscape;
            margin: 8mm;
          }
          body {
            background-color: white !important;
            color: black !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .no-print {
            display: none !important;
          }
          .print-area {
            box-shadow: none !important;
            border: none !important;
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
          }
        }
      `}</style>

      {/* Control Palette / Form (No Print) */}
      <div className="no-print bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <FileSpreadsheet className="w-6 h-6 text-emerald-400" />
              কক্ষ প্রতিবেদন (Room Report) জেনারেটর
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              ড্রপ ডাউন মেনু থেকে বিষয়ের নাম সিলেক্ট করে সাবমিট দিন এবং A4 ল্যান্ডস্কেপ ফরম্যাটে কক্ষ প্রতিবেদন তৈরি ও এক্সপোর্ট করুন
            </p>
          </div>

          {/* Export PDF & Offline HTML Buttons */}
          {isSubmitted && (
            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={handleDownloadOfflineHtml}
                className="flex items-center gap-1.5 bg-sky-600 hover:bg-sky-500 text-white px-4 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-sky-950/40 cursor-pointer active:scale-95 text-xs sm:text-sm"
                title="অফলাইনে ব্যবহারের জন্য স্ট্যান্ডঅ্যালোন HTML ফাইল ডাউনলোড করুন"
              >
                <FileText className="w-4 h-4" />
                <span>অফলাইন HTML</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPdfModal(true)}
                className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-rose-950/50 cursor-pointer active:scale-95 text-sm sm:text-base"
                title="কক্ষ প্রতিবেদনটি সরাসরি PDF আকারে এক্সপোর্ট বা প্রিন্ট করুন"
              >
                <FileDown className="w-5 h-5" />
                <span>Export PDF</span>
              </button>
            </div>
          )}
        </div>

        {/* Input Form Palette */}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          {/* Multi-Select Dropdown Menu for Subject */}
          <div className="space-y-1.5 md:col-span-2 lg:col-span-3 relative" ref={dropdownRef}>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4" />
                বিষয় নির্বাচন করুন (ড্রপ ডাউন - একাধিক নির্বাচনযোগ্য)
              </label>
              {selectedSubjects.length > 0 && (
                <span className="text-[11px] font-bold text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-500/30">
                  {selectedSubjects.length} টি বিষয় নির্বাচিত
                </span>
              )}
            </div>

            {/* Dropdown Trigger Box */}
            <div
              onClick={() => setIsSubjectDropdownOpen((v) => !v)}
              className={`w-full bg-slate-800 border rounded-xl px-3 py-2 min-h-[42px] cursor-pointer flex items-center justify-between gap-2 transition-all ${
                isSubjectDropdownOpen ? 'border-emerald-500 ring-1 ring-emerald-500' : 'border-slate-700 hover:border-slate-600'
              }`}
            >
              <div className="flex flex-wrap gap-1.5 items-center flex-1 max-h-[85px] overflow-y-auto">
                {selectedSubjects.length === 0 ? (
                  <span className="text-slate-400 text-xs sm:text-sm">
                    ড্রপ ডাউন থেকে এক বা একাধিক বিষয় নির্বাচন করুন...
                  </span>
                ) : (
                  selectedSubjects.map((sub) => (
                    <span
                      key={sub}
                      className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-300 text-xs font-medium px-2 py-0.5 rounded-lg border border-emerald-500/30 shrink-0"
                    >
                      <span>{sub}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleSubject(sub);
                        }}
                        className="hover:text-rose-400 p-0.5 rounded focus:outline-none"
                        title="বাদ দিন"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>

              <div className="flex items-center gap-1.5 text-slate-400 shrink-0 ml-1">
                {selectedSubjects.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedSubjects([]);
                    }}
                    className="p-1 text-slate-400 hover:text-rose-400 text-xs"
                    title="সকল নির্বাচিত বিষয় মুছুন"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-200 ${
                    isSubjectDropdownOpen ? 'rotate-180 text-emerald-400' : ''
                  }`}
                />
              </div>
            </div>

            {/* Dropdown Floating Panel */}
            {isSubjectDropdownOpen && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-3 space-y-2.5 animate-in fade-in slide-in-from-top-2">
                {/* Search Box */}
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={subjectSearchQuery}
                    onChange={(e) => setSubjectSearchQuery(e.target.value)}
                    placeholder="বিষয় সার্চ করুন (যেমন: বাংলা, পদার্থ, হিসাববিজ্ঞান...)"
                    className="w-full bg-slate-950 border border-slate-700 text-slate-200 rounded-xl pl-9 pr-8 py-2 text-xs focus:outline-none focus:border-emerald-500"
                    onClick={(e) => e.stopPropagation()}
                    autoFocus
                  />
                  {subjectSearchQuery && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSubjectSearchQuery('');
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Quick Selection Shortcuts */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] pb-1.5 border-b border-slate-800">
                  <span className="text-slate-400 text-[10px] font-medium mr-1">দ্রুত বাছাই:</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectGroup('compulsory');
                    }}
                    className="px-2 py-0.5 rounded bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-600/30 cursor-pointer"
                  >
                    + আবশ্যিক
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectGroup('science');
                    }}
                    className="px-2 py-0.5 rounded bg-sky-950/80 hover:bg-sky-900 text-sky-300 border border-sky-600/30 cursor-pointer"
                  >
                    + বিজ্ঞান
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectGroup('commerce');
                    }}
                    className="px-2 py-0.5 rounded bg-amber-950/80 hover:bg-amber-900 text-amber-300 border border-amber-600/30 cursor-pointer"
                  >
                    + ব্যবসায়
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectGroup('arts');
                    }}
                    className="px-2 py-0.5 rounded bg-purple-950/80 hover:bg-purple-900 text-purple-300 border border-purple-600/30 cursor-pointer"
                  >
                    + মানবিক
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectGroup('clear');
                    }}
                    className="px-2 py-0.5 rounded bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-600/30 cursor-pointer ml-auto"
                  >
                    সব মুছুন
                  </button>
                </div>

                {/* Subject Checkboxes List */}
                <div className="max-h-56 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {filteredSubjectOptions.length === 0 ? (
                    <div className="text-center py-4 text-xs text-slate-400">কোন বিষয় খুঁজে পাওয়া যায়নি</div>
                  ) : (
                    filteredSubjectOptions.map((sub) => {
                      const isChecked = selectedSubjects.includes(sub);
                      return (
                        <div
                          key={sub}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleSubject(sub);
                          }}
                          className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg cursor-pointer text-xs transition-colors select-none ${
                            isChecked
                              ? 'bg-emerald-500/20 text-emerald-200 font-semibold'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {}} // handled by parent onClick
                              className="rounded border-slate-600 text-emerald-500 focus:ring-emerald-500/30 h-4 w-4 bg-slate-900 cursor-pointer accent-emerald-500"
                            />
                            <span>{sub}</span>
                          </div>
                          {isChecked && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Dropdown Footer */}
                <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-xs">
                  <span className="text-slate-400 text-[11px]">
                    মোট <strong className="text-emerald-400">{selectedSubjects.length}</strong> টি বিষয় নির্বাচিত
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsSubjectDropdownOpen(false);
                    }}
                    className="px-3.5 py-1 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-lg text-xs cursor-pointer active:scale-95"
                  >
                    সম্পন্ন (Done)
                  </button>
                </div>
              </div>
            )}

            {matchingStudentsCount > 0 && (
              <p className="text-[11px] text-slate-400">
                মোট পরীক্ষার্থী: <span className="text-emerald-400 font-bold">{matchingStudentsCount}</span> জন (তালিকাভুক্ত)
              </p>
            )}
          </div>

          {/* Exam Name */}
          <div className="space-y-1.5 lg:col-span-1">
            <label className="text-xs font-medium text-slate-300">পরীক্ষার নাম</label>
            <select
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
            >
              {EXAM_OPTIONS.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>
          </div>

          {/* Date */}
          <div className="space-y-1.5 lg:col-span-1">
            <label className="text-xs font-medium text-slate-300">তারিখ</label>
            <input
              type="text"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              placeholder="১০/০৫/২০২৪"
              className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          {/* Day */}
          <div className="space-y-1.5 lg:col-span-1">
            <label className="text-xs font-medium text-slate-300">বার</label>
            <select
              value={examDay}
              onChange={(e) => setExamDay(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-emerald-500"
            >
              {DAYS_OF_WEEK.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {/* Room No (কক্ষ নং) */}
          <div className="space-y-1.5 lg:col-span-2">
            <label className="text-xs font-medium text-slate-300">কক্ষ নং</label>
            <input
              type="text"
              value={roomNo}
              onChange={(e) => setRoomNo(e.target.value)}
              placeholder="কক্ষ নং-১০১"
              className="w-full bg-slate-800 border border-slate-700 text-slate-100 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Submit Button */}
          <div className="md:col-span-2 lg:col-span-6 flex justify-end pt-2">
            <button
              type="submit"
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-6 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <CheckCircle2 className="w-5 h-5" />
              সাবমিট (প্রতিবেদন তৈরি করুন)
            </button>
          </div>
        </form>
      </div>

      {/* Export PDF Modal */}
      {showPdfModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 no-print animate-in fade-in">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 sm:p-6 max-w-xl w-full shadow-2xl space-y-5 text-slate-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5 text-emerald-400 font-bold text-base">
                <FileDown className="w-5 h-5 text-rose-500" />
                <div>
                  <div className="text-slate-100 text-sm sm:text-base font-bold">
                    কক্ষ প্রতিবেদন PDF এক্সপোর্ট ও প্রিন্ট
                  </div>
                  <div className="text-[11px] text-slate-400 font-normal">
                    {selectedSubjects.length > 0 ? selectedSubjects.join(', ') : 'কোন বিষয় নির্বাচিত নেই'} • {roomNo} • A4 Landscape ফরম্যাট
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

            {/* Live Progress Banner */}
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
                    A4 ল্যান্ডস্কেপ ফরম্যাটে হাই-রেজোলিউশন PDF ফাইল সরাসরি আপনার ডিভাইসে ডাউনলোড করুন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDirectPdfDownload}
                  disabled={isExportingDirectPdf}
                  className="w-full py-2 px-3 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 text-xs shadow-md shadow-rose-950/40"
                >
                  {isExportingDirectPdf ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>PDF প্রস্তুত হচ্ছে...</span>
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
                    যেকোনো কম্পিউটারে অফলাইনে ওপেন করুন এবং সম্পূর্ণ অরিজিনাল ভেক্টর কোয়ালিটিতে প্রিন্ট বা সেভ করুন।
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadOfflineHtml}
                  className="w-full py-2 px-3 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-xs shadow-md shadow-sky-950/40"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>অফলাইন HTML ফাইল</span>
                </button>
              </div>
            </div>

            {/* Option 3: Browser Print / Save as PDF */}
            <div className="pt-2 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <span className="text-slate-400 text-[11px]">
                প্রিন্টারে প্রিন্ট করতে অথবা ব্রাউজারের প্রিন্ট ডায়ালগ দিয়ে 'Save as PDF' করতে:
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowPdfModal(false);
                  handlePrint();
                }}
                className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>প্রিন্ট / Save as PDF (A4 Landscape)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Report Document Preview (A4 Landscape Layout) */}
      {isSubmitted && (
        <div className="flex justify-center">
          <div className="print-area bg-white text-slate-950 p-8 rounded-xl border border-slate-300 shadow-2xl w-full max-w-[1050px] min-h-[600px] flex flex-col justify-between space-y-6">
            {/* 1. Header Section */}
            <div className="text-center space-y-1.5 border-b-2 border-slate-900 pb-4">
              <h1 className="text-2xl font-black text-slate-950 uppercase tracking-wide">
                {effectiveCollegeInfo.name}
              </h1>
              <p className="text-xs font-semibold text-slate-700">
                {effectiveCollegeInfo.location} | স্থাপিত: {effectiveCollegeInfo.established}
              </p>

              {/* Bold Title "কক্ষ প্রতিবেদন" with Room No below */}
              <div className="pt-2 flex flex-col items-center gap-1">
                <span className="inline-block px-8 py-1.5 bg-slate-900 text-white font-extrabold text-2xl tracking-wider rounded-md uppercase print:bg-black print:text-white">
                  কক্ষ প্রতিবেদন
                </span>
                {roomNo && (
                  <span className="font-extrabold text-base text-slate-950 mt-1">
                    {roomNo}
                  </span>
                )}
              </div>

              {/* Metadata Subheader bar - পরীক্ষার নাম: অর্ধ বার্ষিক পরীক্ষা (২০২৪ বাদ দেওয়া হয়েছে) */}
              <div className="flex flex-wrap items-center justify-around gap-4 mt-3 pt-2 border-t border-dashed border-slate-400 text-sm font-bold text-slate-900">
                <div>
                  <span>পরীক্ষার নাম: </span>
                  <span className="font-extrabold text-slate-950">{displayExamName}</span>
                </div>
                <div>
                  <span>বিষয়ের নাম: </span>
                  <span className="font-extrabold text-emerald-900 print:text-black bg-emerald-50 print:bg-transparent px-2 py-0.5 rounded border border-emerald-300 print:border-none">
                    {selectedSubjects.length > 0 ? selectedSubjects.join(', ') : '—'}
                  </span>
                </div>
                <div>
                  <span>তারিখ: </span>
                  <span className="font-mono font-bold">{examDate}</span>
                </div>
                <div>
                  <span>বার: </span>
                  <span className="font-bold">{examDay}</span>
                </div>
              </div>
            </div>

            {/* 2. Main 7-Column Table */}
            <div className="flex-1 my-2">
              <table className="w-full border-collapse border-2 border-slate-900 text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-200 print:bg-slate-100 text-slate-950 font-extrabold text-center border-b-2 border-slate-900">
                    <th className="p-2.5 border-r border-slate-900 w-[12%]">তারিখ</th>
                    <th className="p-2.5 border-r border-slate-900 w-[12%]">বার</th>
                    <th className="p-2.5 border-r border-slate-900 w-[24%]">বিষয়ের নাম</th>
                    <th className="p-2.5 border-r border-slate-900 w-[12%]">মোট শিক্ষার্থী</th>
                    <th className="p-2.5 border-r border-slate-900 w-[13%]">উপস্থিত শিক্ষার্থী</th>
                    <th className="p-2.5 border-r border-slate-900 w-[13%]">অনুপস্থিত শিক্ষার্থী</th>
                    <th className="p-2.5 w-[14%]">মন্তব্য</th>
                  </tr>
                </thead>
                <tbody className="divide-y border-slate-900">
                  {rooms.slice(0, displayRowCount).map((room, idx) => (
                    <tr key={idx} className="h-12 text-slate-950 border-b border-slate-900 font-medium">
                      {/* 1st Col: Date */}
                      <td className="p-2 border-r border-slate-900 text-center font-mono font-bold">
                        {idx < (selectedSubjects.length > 1 ? selectedSubjects.length : 1) ? examDate : ''}
                      </td>
                      {/* 2nd Col: Day */}
                      <td className="p-2 border-r border-slate-900 text-center font-bold">
                        {idx < (selectedSubjects.length > 1 ? selectedSubjects.length : 1) ? examDay : ''}
                      </td>
                      {/* 3rd Col: Subject */}
                      <td className="p-2 border-r border-slate-900 font-bold pl-3">
                        {selectedSubjects.length > 1
                          ? (idx < selectedSubjects.length ? selectedSubjects[idx] : '')
                          : (idx === 0 ? (selectedSubjects[0] || '') : '')}
                      </td>
                      {/* 4th Col: Total Students */}
                      <td className="p-1 border-r border-slate-900 text-center font-mono font-extrabold text-base">
                        <input
                          type="number"
                          min="0"
                          value={room.totalStudents}
                          onChange={(e) => handleRoomChange(idx, 'totalStudents', e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder="—"
                          className="w-full text-center bg-transparent border-0 focus:outline-none focus:bg-emerald-50 rounded print:placeholder-transparent font-mono font-extrabold text-base text-slate-950"
                        />
                      </td>
                      {/* 5th Col: Present Students */}
                      <td className="p-1 border-r border-slate-900 text-center font-mono font-extrabold text-base text-emerald-800 print:text-black">
                        <input
                          type="number"
                          min="0"
                          value={room.presentStudents}
                          onChange={(e) => handleRoomChange(idx, 'presentStudents', e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder="—"
                          className="w-full text-center bg-transparent border-0 focus:outline-none focus:bg-emerald-50 rounded print:placeholder-transparent font-mono font-extrabold text-base text-emerald-800 print:text-black"
                        />
                      </td>
                      {/* 6th Col: Absent Students */}
                      <td className="p-1 border-r border-slate-900 text-center font-mono font-extrabold text-base text-rose-800 print:text-black">
                        <input
                          type="number"
                          min="0"
                          value={room.absentStudents}
                          onChange={(e) => handleRoomChange(idx, 'absentStudents', e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder="—"
                          className="w-full text-center bg-transparent border-0 focus:outline-none focus:bg-emerald-50 rounded print:placeholder-transparent font-mono font-extrabold text-base text-rose-800 print:text-black"
                        />
                      </td>
                      {/* 7th Col: Remarks */}
                      <td className="p-1 text-center text-xs text-slate-700">
                        <input
                          type="text"
                          value={room.remarks || ''}
                          onChange={(e) => handleRoomChange(idx, 'remarks', e.target.value)}
                          placeholder=""
                          className="w-full text-center bg-transparent border-0 focus:outline-none focus:bg-emerald-50 rounded print:placeholder-transparent text-xs text-slate-800"
                        />
                      </td>
                    </tr>
                  ))}

                  {/* Summary Grand Total Row */}
                  <tr className="h-10 bg-slate-100 print:bg-slate-50 text-slate-950 font-extrabold border-t-2 border-slate-900">
                    <td colSpan={3} className="p-2 border-r border-slate-900 text-center font-bold">
                      সর্বমোট
                    </td>
                    <td className="p-2 border-r border-slate-900 text-center font-mono font-black text-base">
                      {grandTotalStudents > 0 ? grandTotalStudents : ''}
                    </td>
                    <td className="p-2 border-r border-slate-900 text-center font-mono font-black text-base text-emerald-800 print:text-black">
                      {grandTotalPresent > 0 ? grandTotalPresent : ''}
                    </td>
                    <td className="p-2 border-r border-slate-900 text-center font-mono font-black text-base text-rose-800 print:text-black">
                      {grandTotalAbsent > 0 ? grandTotalAbsent : ''}
                    </td>
                    <td className="p-2 text-center text-xs text-slate-500"></td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 3. Footer Signatures Section */}
            <div className="pt-10 border-t border-slate-300 flex justify-between items-end text-xs font-bold text-slate-900 mt-auto">
              <div className="text-center space-y-1">
                <div className="w-40 border-b border-dashed border-slate-900 mb-1" />
                <span>কক্ষ পরিদর্শকের স্বাক্ষর ও তারিখ</span>
              </div>
              <div className="text-center space-y-1">
                <div className="w-40 border-b border-dashed border-slate-900 mb-1" />
                <span>পরীক্ষা আহবায়কের স্বাক্ষর ও তারিখ</span>
              </div>
              <div className="text-center space-y-1">
                <div className="w-40 border-b border-dashed border-slate-900 mb-1" />
                <span>অধ্যক্ষের স্বাক্ষর ও তারিখ</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
