import React from 'react';
import { StudentRecord } from '../types';
import { COLLEGE_INFO } from '../data/constants';
import { X, Printer, GraduationCap, Building } from 'lucide-react';

interface StudentCardModalProps {
  record: StudentRecord;
  onClose: () => void;
}

export const StudentCardModal: React.FC<StudentCardModalProps> = ({ record, onClose }) => {
  const handlePrint = () => {
    window.print();
  };

  const getMarks = (subject: string): number | null => {
    if (record.subjectMarks && record.subjectMarks[subject] !== undefined) {
      return record.subjectMarks[subject];
    }
    return null;
  };

  const calculateGrade = (marks: number | null): string => {
    if (marks === null) return '-';
    if (marks >= 80) return 'A+ (5.0)';
    if (marks >= 70) return 'A (4.0)';
    if (marks >= 60) return 'A- (3.5)';
    if (marks >= 50) return 'B (3.0)';
    if (marks >= 40) return 'C (2.0)';
    if (marks >= 33) return 'D (1.0)';
    return 'F (0.0)';
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-3xl shadow-2xl overflow-hidden flex flex-col my-8">
        {/* Top Control Bar (Hidden during Print) */}
        <div className="p-4 border-b border-slate-800 bg-slate-950 flex items-center justify-between print:hidden">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-200">
            <GraduationCap className="w-5 h-5 text-emerald-400" />
            <span>শিক্ষার্থী একাডেমিক তথ্য ও বিষয় সংমিশ্রণ কার্ড</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium rounded-lg shadow-md transition-all flex items-center gap-2"
            >
              <Printer className="w-3.5 h-3.5" />
              প্রিন্ট / ডাউনলোড করুন
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Card View Content */}
        <div className="p-8 sm:p-10 bg-white text-slate-900 font-sans print:p-6 print:w-full print:max-w-none print:shadow-none" id="printable-card">
          {/* Document Official Header */}
          <div className="text-center border-b-2 border-emerald-800 pb-5 space-y-1">
            <div className="flex items-center justify-center gap-2 text-emerald-800">
              <Building className="w-6 h-6" />
              <h1 className="text-2xl sm:text-3xl font-extrabold font-serif tracking-wide">
                {COLLEGE_INFO.name}
              </h1>
            </div>
            <p className="text-sm font-semibold text-slate-700">
              {COLLEGE_INFO.location}
            </p>
            <div className="flex items-center justify-center gap-4 text-xs text-slate-600 font-mono pt-1">
              <span>কোড: {COLLEGE_INFO.code}</span>
              <span>•</span>
              <span>EIIN: {COLLEGE_INFO.eiin}</span>
              <span>•</span>
              <span>স্থাপিত: {COLLEGE_INFO.established} খ্রি.</span>
            </div>

            <div className="pt-2">
              <span className="inline-block bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-xs px-4 py-1 rounded-full uppercase tracking-wide">
                শিক্ষাবর্ষ: {record.session || record.year || '২০২৫-২০২৬'}{record.examName ? ` (${record.examName})` : ''}
              </span>
            </div>
          </div>

          {/* Student Bio Grid */}
          <div className="my-6 bg-emerald-50/50 border border-emerald-200/80 rounded-xl p-4 text-xs sm:text-sm grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <span className="text-slate-500 block text-[11px]">শিক্ষার্থীর নাম:</span>
              <span className="font-bold text-slate-900">{record.studentName}</span>
            </div>

            <div>
              <span className="text-slate-500 block text-[11px]">শ্রেণি রোল:</span>
              <span className="font-bold font-mono text-emerald-800">{record.classRoll}</span>
            </div>

            <div>
              <span className="text-slate-500 block text-[11px]">রেজিস্ট্রেশন নম্বর:</span>
              <span className="font-bold font-mono text-slate-900">{record.regNo}</span>
            </div>

            <div>
              <span className="text-slate-500 block text-[11px]">বিভাগ (Group):</span>
              <span className="font-bold text-emerald-800">{record.department}</span>
            </div>

            <div>
              <span className="text-slate-500 block text-[11px]">চতুর্থ বিষয় (4th Subject):</span>
              <span className="font-bold text-slate-900">{record.fourthSubject}</span>
            </div>

            <div>
              <span className="text-slate-500 block text-[11px]">তারিখ:</span>
              <span className="font-medium text-slate-700">{new Date(record.createdAt).toLocaleDateString('bn-BD')}</span>
            </div>
          </div>

          {/* Subjects & Marks Table */}
          <div className="space-y-2 my-6">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider border-b border-slate-300 pb-1">
              নিবন্ধিত বিষয়সূচির তালিকা ও অর্জিত নম্বর
            </h3>

            <table className="w-full text-left text-xs border-collapse border border-slate-300">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-300">
                  <th className="p-2 border-r border-slate-300 w-12 text-center">ক্রম</th>
                  <th className="p-2 border-r border-slate-300">বিষয় ও পত্রের নাম</th>
                  <th className="p-2 border-r border-slate-300 w-24 text-center">টাইপ</th>
                  <th className="p-2 border-r border-slate-300 w-20 text-center">নম্বর</th>
                  <th className="p-2 text-center w-24">গ্রেড</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {/* Compulsory */}
                {record.compulsorySubjects.map((sub, idx) => {
                  const m = getMarks(sub);
                  return (
                    <tr key={sub} className="hover:bg-slate-50">
                      <td className="p-2 border-r border-slate-300 text-center font-mono">{idx + 1}</td>
                      <td className="p-2 border-r border-slate-300 font-medium text-slate-900">{sub}</td>
                      <td className="p-2 border-r border-slate-300 text-center text-[10px] text-slate-500 font-mono">আবশ্যিক</td>
                      <td className="p-2 border-r border-slate-300 text-center font-mono">{m !== null ? m : '-'}</td>
                      <td className="p-2 text-center font-mono font-semibold text-slate-800">{calculateGrade(m)}</td>
                    </tr>
                  );
                })}

                {/* Group Main Subjects */}
                {record.groupSubjects.map((sub, idx) => {
                  const m = getMarks(sub);
                  return (
                    <tr key={sub} className="hover:bg-slate-50">
                      <td className="p-2 border-r border-slate-300 text-center font-mono">{record.compulsorySubjects.length + idx + 1}</td>
                      <td className="p-2 border-r border-slate-300 font-medium text-slate-900">{sub}</td>
                      <td className="p-2 border-r border-slate-300 text-center text-[10px] text-indigo-700 font-mono">গ্রুপ বিষয়</td>
                      <td className="p-2 border-r border-slate-300 text-center font-mono">{m !== null ? m : '-'}</td>
                      <td className="p-2 text-center font-mono font-semibold text-slate-800">{calculateGrade(m)}</td>
                    </tr>
                  );
                })}

                {/* 4th Subject */}
                <tr className="bg-emerald-50/40">
                  <td className="p-2 border-r border-slate-300 text-center font-mono">
                    {record.compulsorySubjects.length + record.groupSubjects.length + 1}
                  </td>
                  <td className="p-2 border-r border-slate-300 font-bold text-slate-900">
                    {record.fourthSubject} (চতুর্থ বিষয়)
                  </td>
                  <td className="p-2 border-r border-slate-300 text-center text-[10px] text-emerald-800 font-mono">৪র্থ বিষয়</td>
                  <td className="p-2 border-r border-slate-300 text-center font-mono">
                    {getMarks(record.fourthSubject) !== null ? getMarks(record.fourthSubject) : '-'}
                  </td>
                  <td className="p-2 text-center font-mono font-semibold text-slate-800">
                    {calculateGrade(getMarks(record.fourthSubject))}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Official Signatures */}
          <div className="pt-12 mt-8 flex justify-between items-end text-xs text-slate-700 font-medium">
            <div className="text-center">
              <div className="w-36 border-b border-slate-400 mb-1" />
              <p>শ্রেণি শিক্ষক</p>
              <p className="text-[10px] text-slate-500">রংপুর কলেজ</p>
            </div>

            <div className="text-center">
              <div className="w-36 border-b border-slate-400 mb-1" />
              <p className="font-bold text-slate-900">অধ্যক্ষ</p>
              <p className="text-[10px] text-slate-500">রংপুর কলেজ, ডুমুরিয়া, খুলনা</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
