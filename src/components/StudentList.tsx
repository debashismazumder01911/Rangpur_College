import React, { useState, useRef, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { StudentRecord } from '../types';
import { SESSION_OPTIONS, toEnglishDigits } from '../data/constants';
import {
  Search,
  Filter,
  Trash2,
  Edit3,
  Printer,
  Users,
  UserCheck,
  AlertTriangle,
  X,
  FileSpreadsheet,
  Download,
  Upload,
  CheckCircle2,
} from 'lucide-react';

interface StudentListProps {
  records: StudentRecord[];
  onDeleteRecord: (id: string) => void;
  onEditRecord: (record: StudentRecord) => void;
  onViewRecordCard: (record: StudentRecord) => void;
  onAddNew: () => void;
  onImportRecords?: (records: StudentRecord[]) => void;
  onBatchUpdateSession?: (session: string) => void;
}

export const StudentList: React.FC<StudentListProps> = ({
  records,
  onDeleteRecord,
  onEditRecord,
  onViewRecordCard,
  onAddNew,
  onImportRecords,
  onBatchUpdateSession,
}) => {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filterDept, setFilterDept] = useState<string>('all');
  const [filterSession, setFilterSession] = useState<string>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMessage, setImportMessage] = useState<string>('');

  // Custom Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<StudentRecord | null>(null);

  const session2024Count = useMemo(
    () => records.filter((r) => r.session === '২০২৪-২০২৫' || r.year === '২০২৪-২০২৫').length,
    [records]
  );
  const session2025Count = useMemo(
    () => records.filter((r) => r.session === '২০২৫-২০২৬' || r.year === '২০২৫-২০২৬').length,
    [records]
  );

  const filteredRecords = records.filter((rec) => {
    const cleanSearch = searchTerm.trim().toLowerCase();
    const cleanEngSearch = toEnglishDigits(cleanSearch);

    const matchesSearch =
      !cleanSearch ||
      rec.studentName.toLowerCase().includes(cleanSearch) ||
      rec.classRoll.includes(cleanSearch) ||
      rec.classRoll.includes(cleanEngSearch) ||
      toEnglishDigits(rec.classRoll).includes(cleanEngSearch) ||
      rec.regNo.includes(cleanSearch) ||
      rec.regNo.includes(cleanEngSearch) ||
      toEnglishDigits(rec.regNo).includes(cleanEngSearch);

    const matchesDept = filterDept === 'all' || rec.department === filterDept;
    const matchesSession = filterSession === 'all' || rec.session === filterSession || rec.year === filterSession;

    return matchesSearch && matchesDept && matchesSession;
  });

  const handlePrintStudentList = () => {
    window.print();
  };

  const exportToXLSX = () => {
    const headers = [
      'শ্রেণি রোল',
      'শিক্ষার্থীর নাম',
      'রেজিস্ট্রেশন নম্বর',
      'বিভাগ',
      'শিক্ষাবর্ষ',
      'আবশ্যিক বিষয় ১',
      'আবশ্যিক বিষয় ২',
      'আবশ্যিক বিষয় ৩',
      'গ্রুপ বিষয় ১',
      'গ্রুপ বিষয় ২',
      'গ্রুপ বিষয় ৩',
      '৪র্থ বিষয়',
      'সকল বিষয় সংমিশ্রণ',
    ];

    const rows: (string | number)[][] = [headers];

    filteredRecords.forEach((record) => {
      const comp1 = record.compulsorySubjects?.[0] || 'বাংলা';
      const comp2 = record.compulsorySubjects?.[1] || 'ইংরেজি';
      const comp3 = record.compulsorySubjects?.[2] || 'তথ্য ও যোগাযোগ প্রযুক্তি';

      const grp1 = record.groupSubjects?.[0] || '';
      const grp2 = record.groupSubjects?.[1] || '';
      const grp3 = record.groupSubjects?.[2] || '';

      const fourth = record.fourthSubject || '';

      const allSubjectsStr = [
        comp1,
        comp2,
        comp3,
        grp1,
        grp2,
        grp3,
        fourth ? `${fourth} (৪র্থ)` : '',
      ]
        .filter(Boolean)
        .join(', ');

      rows.push([
        record.classRoll || '',
        record.studentName || '',
        record.regNo || '',
        record.department || '',
        record.session || record.year || '',
        comp1,
        comp2,
        comp3,
        grp1,
        grp2,
        grp3,
        fourth,
        allSubjectsStr,
      ]);
    });

    const worksheet = XLSX.utils.aoa_to_sheet(rows);

    const colWidths = headers.map((h, colIdx) => {
      let maxLen = h.length;
      rows.forEach((r) => {
        const val = String(r[colIdx] || '');
        if (val.length > maxLen) maxLen = val.length;
      });
      return { wch: Math.min(Math.max(maxLen + 3, 12), 35) };
    });
    worksheet['!cols'] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Students');

    const deptTag = filterDept !== 'all' ? `_${filterDept}` : '';
    const sessionTag = filterSession !== 'all' ? `_${filterSession}` : '';
    XLSX.writeFile(workbook, `Student_List_With_Subjects${deptTag}${sessionTag}.xlsx`);
  };

  const exportToCSV = () => {
    let csvContent = '\uFEFF'; // UTF-8 BOM for Bangla Excel compatibility

    // CSV Column Headers
    const headers = [
      'শ্রেণি রোল',
      'শিক্ষার্থীর নাম',
      'রেজিস্ট্রেশন নম্বর',
      'বিভাগ',
      'শিক্ষাবর্ষ',
      'আবশ্যিক বিষয় ১',
      'আবশ্যিক বিষয় ২',
      'আবশ্যিক বিষয় ৩',
      'গ্রুপ বিষয় ১',
      'গ্রুপ বিষয় ২',
      'গ্রুপ বিষয় ৩',
      '৪র্থ বিষয়',
      'সকল বিষয় সংমিশ্রণ',
    ];

    csvContent += headers.join(',') + '\n';

    filteredRecords.forEach((record) => {
      const comp1 = record.compulsorySubjects?.[0] || 'বাংলা';
      const comp2 = record.compulsorySubjects?.[1] || 'ইংরেজি';
      const comp3 = record.compulsorySubjects?.[2] || 'তথ্য ও যোগাযোগ প্রযুক্তি';

      const grp1 = record.groupSubjects?.[0] || '';
      const grp2 = record.groupSubjects?.[1] || '';
      const grp3 = record.groupSubjects?.[2] || '';

      const fourth = record.fourthSubject || '';

      const allSubjectsStr = [
        comp1,
        comp2,
        comp3,
        grp1,
        grp2,
        grp3,
        fourth ? `${fourth} (৪র্থ)` : '',
      ]
        .filter(Boolean)
        .join(', ');

      const rowData = [
        `"${record.classRoll || ''}"`,
        `"${record.studentName || ''}"`,
        `"${record.regNo || ''}"`,
        `"${record.department || ''}"`,
        `"${record.session || record.year || ''}"`,
        `"${comp1}"`,
        `"${comp2}"`,
        `"${comp3}"`,
        `"${grp1}"`,
        `"${grp2}"`,
        `"${grp3}"`,
        `"${fourth}"`,
        `"${allSubjectsStr}"`,
      ];

      csvContent += rowData.join(',') + '\n';
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const deptTag = filterDept !== 'all' ? `_${filterDept}` : '';
    const sessionTag = filterSession !== 'all' ? `_${filterSession}` : '';
    link.setAttribute('download', `Student_List_With_Subjects${deptTag}${sessionTag}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const confirmDelete = () => {
    if (deleteTarget) {
      onDeleteRecord(deleteTarget.id);
      setDeleteTarget(null);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data: any[] = XLSX.utils.sheet_to_json(ws);

        if (!data || data.length === 0) {
          setImportMessage('কোনো তথ্য পাওয়া যায়নি।');
          return;
        }

        const newRecords: StudentRecord[] = data.map((row, idx) => {
          const roll = String(row['শ্রেণি রোল'] || row['রোল'] || row['Roll'] || row['classRoll'] || idx + 1).trim();
          const name = String(row['শিক্ষার্থীর নাম'] || row['নাম'] || row['Name'] || row['studentName'] || `শিক্ষার্থী ${roll}`).trim();
          const reg = String(row['রেজিস্ট্রেশন নম্বর'] || row['রেজিস্ট্রেশন'] || row['regNo'] || '').trim();
          let dept = String(row['বিভাগ'] || row['Department'] || row['department'] || 'বিজ্ঞান').trim();
          if (dept.includes('মানবিক') || dept.toLowerCase().includes('humanities') || dept.toLowerCase().includes('arts')) {
            dept = 'মানবিক';
          } else if (dept.includes('ব্যবসায়') || dept.includes('বাণিজ্য') || dept.toLowerCase().includes('business') || dept.toLowerCase().includes('commerce')) {
            dept = 'ব্যবসায় শিক্ষা';
          } else {
            dept = 'বিজ্ঞান';
          }
          const session = String(row['শিক্ষাবর্ষ'] || row['সেশন'] || row['session'] || '২০২৫-২০২৬').trim();
          const fourth = String(row['৪র্থ বিষয়'] || row['fourthSubject'] || 'জীববিজ্ঞান').trim() as any;

          // Parse group subjects if provided in columns
          const customGroup: string[] = [];
          [
            'গ্রুপ বিষয় ১', 'গ্রুপ বিষয় 1', 'গ্রুপ বিষয় ১', 'গ্রুপ বিষয় 1', 'group1', 'groupSubject1',
            'গ্রুপ বিষয় ২', 'গ্রুপ বিষয় 2', 'গ্রুপ বিষয় ২', 'গ্রুপ বিষয় 2', 'group2', 'groupSubject2',
            'গ্রুপ বিষয় ৩', 'গ্রুপ বিষয় 3', 'গ্রুপ বিষয় ৩', 'গ্রুপ বিষয় 3', 'group3', 'groupSubject3',
          ].forEach((col) => {
            if (row[col] && String(row[col]).trim()) {
              customGroup.push(String(row[col]).trim());
            }
          });

          const defaultGroup =
            dept === 'বিজ্ঞান'
              ? ['পদার্থবিজ্ঞান', 'রসায়ন', 'গণিত']
              : dept === 'মানবিক'
              ? ['পৌরনীতি ও সুশাসন', 'অর্থনীতি', 'যুক্তিবিদ্যা']
              : ['হিসাববিজ্ঞান', 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা', 'উৎপাদন ব্যবস্থাপনা ও বিপণন'];

          return {
            id: `STU-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
            classRoll: roll,
            studentName: name,
            regNo: reg,
            department: dept as any,
            session: session,
            year: session,
            compulsorySubjects: ['বাংলা', 'ইংরেজি', 'তথ্য ও যোগাযোগ প্রযুক্তি'],
            groupSubjects: customGroup.length > 0 ? customGroup : defaultGroup,
            fourthSubject: fourth,
            createdAt: new Date().toISOString(),
          };
        });

        if (onImportRecords) {
          onImportRecords(newRecords);
          setImportMessage(`সফলভাবে ${newRecords.length} জন শিক্ষার্থীর তথ্য ক্লাউড ডেটাবেজে আপলোড করা হয়েছে!`);
          setTimeout(() => setImportMessage(''), 5000);
        }
      } catch (err) {
        console.error('File parsing error:', err);
        setImportMessage('ফাইলটি পড়তে সমস্যা হয়েছে। অনুগ্রহ করে সঠিক এক্সেল বা সিএসভি ফাইল আপলোড করুন।');
      }
    };
    reader.readAsBinaryString(file);
    if (e.target) e.target.value = '';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Printable Title Header for Full List Print */}
      <div className="hidden print:block text-center pb-4 mb-4 border-b-2 border-slate-900">
        <h1 className="text-2xl font-bold font-serif text-slate-950">
          রংপুর কলেজ, ডুমুরিয়া, খুলনা
        </h1>
        <p className="text-sm font-bold text-slate-800">
          সংরক্ষিত শিক্ষার্থী তালিকা ও বিষয় সংমিশ্রণ রিপোর্ট {filterSession !== 'all' ? `(শিক্ষাবর্ষ: ${filterSession})` : ''}
        </p>
        <p className="text-xs text-slate-600 font-mono mt-1">
          মুদ্রণ তারিখ: {new Date().toLocaleDateString('bn-BD')} | মোট শিক্ষার্থী: {filteredRecords.length} জন
        </p>
      </div>

      {/* Top Header & Search */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg no-print">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-bold text-slate-100 flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400" />
              সংরক্ষিত শিক্ষার্থী রেকর্ড তালিকা
            </h2>
            <div className="text-xs text-slate-400 mt-1.5 flex items-center gap-2 flex-wrap">
              <span>রংপুর কলেজ, ডুমুরিয়া, খুলনা - মোট রেকর্ড: {records.length} জন (ফিল্টারকৃত: {filteredRecords.length} জন)</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                ২০২৪-২০২৫: {session2024Count} জন
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                ২০২৫-২০২৬: {session2025Count} জন
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Hidden File Input for Excel/CSV Import */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".xlsx, .xls, .csv"
              className="hidden"
            />

            {/* Sync Session Button */}
            {onBatchUpdateSession && (
              <button
                type="button"
                onClick={() => {
                  onBatchUpdateSession();
                  setImportMessage('শিক্ষার্থীদের শিক্ষাবর্ষ সফলভাবে সিঙ্ক ও ক্লাউড ডাটাবেজে সংরক্ষণ করা হয়েছে!');
                  setTimeout(() => setImportMessage(''), 4000);
                }}
                title="শিক্ষার্থীদের শিক্ষাবর্ষ সিঙ্ক ও ক্লাউড ডাটাবেজে সংরক্ষণ করুন"
                className="px-3.5 py-2 bg-emerald-950 hover:bg-emerald-900 text-emerald-300 hover:text-white border border-emerald-700/60 rounded-xl text-xs font-semibold shadow-md transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>শিক্ষাবর্ষ সিঙ্ক করুন</span>
              </button>
            )}

            {/* Import Excel/CSV Button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="কম্পিউটার বা মোবাইল থেকে এক্সেল/CSV ফাইল আপলোড করে ক্লাউড ডেটাবেজে যুক্ত করুন"
              className="px-4 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Upload className="w-4 h-4" />
              <span>এক্সেল/CSV আপলোড</span>
            </button>

            {/* Export XLSX Button */}
            <button
              type="button"
              onClick={exportToXLSX}
              title="সকল শিক্ষার্থীদের বিষয় সংমিশ্রণসহ মাইক্রোসফট এক্সেল (.xlsx) ফাইলে ডাউনলোড করুন"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>ডাউনলোড XLSX (.xlsx)</span>
            </button>

            {/* Export CSV Button */}
            <button
              type="button"
              onClick={exportToCSV}
              title="CSV ফাইলে ডাউনলোড করুন"
              className="px-3 py-2 bg-emerald-950 hover:bg-emerald-800 text-emerald-300 hover:text-white border border-emerald-700/60 rounded-xl text-xs font-semibold shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>CSV</span>
            </button>

            {/* Top Right Print List Button */}
            <button
              type="button"
              onClick={handlePrintStudentList}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-xl text-xs font-semibold shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4 text-emerald-400" />
              <span>প্রিন্ট শিক্ষার্থী তালিকা</span>
            </button>

            {/* Add New Entry Button */}
            <button
              type="button"
              onClick={onAddNew}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <UserCheck className="w-4 h-4" />
              <span>নতুন ডাটা এন্ট্রি</span>
            </button>
          </div>
        </div>

        {/* Import Notification Banner */}
        {importMessage && (
          <div className="bg-emerald-950/80 border border-emerald-700 text-emerald-300 px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{importMessage}</span>
          </div>
        )}

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(toEnglishDigits(e.target.value))}
              placeholder="নাম, রোল অথবা রেজি. নং দিয়ে খুঁজুন..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-emerald-500 font-medium"
            />
          </div>

          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={filterDept}
              onChange={(e) => setFilterDept(e.target.value)}
              className="w-full bg-transparent text-xs text-slate-200 focus:outline-none"
            >
              <option value="all" className="bg-slate-900">সকল বিভাগ</option>
              <option value="বিজ্ঞান" className="bg-slate-900">বিজ্ঞান</option>
              <option value="মানবিক" className="bg-slate-900">মানবিক</option>
              <option value="ব্যবসায় শিক্ষা" className="bg-slate-900">ব্যবসায় শিক্ষা</option>
            </select>
          </div>

          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={filterSession}
              onChange={(e) => setFilterSession(e.target.value)}
              className="w-full bg-transparent text-xs text-slate-200 focus:outline-none"
            >
              <option value="all" className="bg-slate-900">সকল শিক্ষাবর্ষ</option>
              {SESSION_OPTIONS.map((s) => (
                <option key={s} value={s} className="bg-slate-900">
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Table Records */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-lg">
        {filteredRecords.length === 0 ? (
          <div className="p-12 text-center text-slate-500 space-y-3">
            <Users className="w-12 h-12 mx-auto text-slate-700 stroke-1" />
            <p className="text-sm font-medium">কোন শিক্ষার্থী রেকর্ড পাওয়া যায়নি</p>
            <p className="text-xs text-slate-600">
              বাম পাশের "ডাটা এন্ট্রি" অপশন এ ক্লিক করে নতুন শিক্ষার্থীর তথ্য যুক্ত করুন।
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950 text-slate-400 font-mono uppercase border-b border-slate-800 text-[11px]">
                <tr>
                  <th className="py-3 px-4">রোল</th>
                  <th className="py-3 px-4">শিক্ষার্থীর নাম</th>
                  <th className="py-3 px-4">রেজি. নং</th>
                  <th className="py-3 px-4">বিভাগ</th>
                  <th className="py-3 px-4">শিক্ষাবর্ষ</th>
                  <th className="py-3 px-4">চতুর্থ বিষয়</th>
                  <th className="py-3 px-4 text-right no-print">অ্যাকশন (কর্মপ্রক্রিয়া)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredRecords.map((record) => (
                  <tr key={record.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-emerald-400">
                      {record.classRoll}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-100">
                      {record.studentName}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {record.regNo}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                        {record.department}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                          (record.session || record.year) === '২০২৪-২০২৫'
                            ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                            : 'bg-sky-500/10 text-sky-300 border-sky-500/30'
                        }`}
                      >
                        {record.session || record.year || '২০২৫-২০২৬'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-400">
                      {record.fourthSubject}
                    </td>
                    <td className="py-3 px-4 text-right no-print">
                      <div className="flex items-center justify-end gap-2">
                        {/* Print Card Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onViewRecordCard(record);
                          }}
                          title="শিক্ষার্থী বিষয় সংমিশ্রণ কার্ড দেখুন ও প্রিন্ট করুন"
                          className="px-3 py-1.5 bg-emerald-950 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-700/60 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>প্রিন্ট</span>
                        </button>

                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditRecord(record);
                          }}
                          title="তথ্য সংশোধন করুন"
                          className="px-3 py-1.5 bg-indigo-950 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-700/60 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>সম্পাদনা</span>
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(record);
                          }}
                          title="রেকর্ড মুছে ফেলুন"
                          className="px-3 py-1.5 bg-rose-950 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-700/60 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>মুছুন</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-scale-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-base">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>রেকর্ড মুছে ফেলার নিশ্চয়তা</span>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-300">
              <p className="text-slate-200 text-sm">
                আপনি কি নিশ্চিত যে আপনি নিম্নলিখিত শিক্ষার্থীর ডাটা রেকর্ডটি স্থায়ীভাবে মুছে ফেলতে চান?
              </p>

              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-1 font-mono text-slate-200">
                <p><span className="text-slate-500">শিক্ষার্থীর নাম:</span> <strong className="text-white font-sans">{deleteTarget.studentName}</strong></p>
                <p><span className="text-slate-500">শ্রেণি রোল:</span> <strong className="text-emerald-400">{deleteTarget.classRoll}</strong></p>
                <p><span className="text-slate-500">রেজিস্ট্রেশন নং:</span> {deleteTarget.regNo}</p>
                <p><span className="text-slate-500">বিভাগ:</span> {deleteTarget.department}</p>
              </div>

              <p className="text-rose-400/90 text-[11px] italic">
                * লক্ষ্য করুন: মুছে ফেলার পর এই রেকর্ডটি পুনরায় পুনরুদ্ধার করা সম্ভব নয়।
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                বাতিল করুন
              </button>

              <button
                type="button"
                onClick={confirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-rose-950/50 transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>হ্যাঁ, মুছুন</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

