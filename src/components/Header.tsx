import React, { useState } from 'react';
import { GraduationCap, MapPin, Calendar, BookOpen, Flame, RefreshCw, CheckCircle2, Download, Globe } from 'lucide-react';
import { COLLEGE_INFO } from '../data/constants';
import { CollegeInfoData } from '../lib/firebase';

interface HeaderProps {
  totalRecords: number;
  collegeInfo?: CollegeInfoData;
}

export const Header: React.FC<HeaderProps> = ({ totalRecords, collegeInfo }) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncedRecently, setSyncedRecently] = useState(false);

  const info = collegeInfo || COLLEGE_INFO;

  const handleManualSync = () => {
    setIsSyncing(true);
    // Dispatch events to re-check all listeners
    window.dispatchEvent(new Event('result_marks_updated'));
    setTimeout(() => {
      setIsSyncing(false);
      setSyncedRecently(true);
      setTimeout(() => setSyncedRecently(false), 3000);
    }, 600);
  };

  return (
    <header className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white shadow-lg border-b border-emerald-700/40 sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* College Logo & Title */}
        <div className="flex items-center gap-3.5 text-center sm:text-left">
          <div className="w-12 h-12 rounded-full bg-emerald-500/20 border-2 border-emerald-400/60 flex items-center justify-center shrink-0 shadow-inner">
            <GraduationCap className="w-7 h-7 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2 justify-center sm:justify-start flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-emerald-100 font-serif">
                {info.name}
              </h1>
              <span className="text-[11px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 rounded-full font-mono">
                EIIN: {info.eiin}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-2.5 py-0.5 rounded-full font-medium">
                <Flame className="w-3 h-3 text-amber-400 fill-amber-400 animate-pulse" />
                <span>সব ডিভাইসে লাইভ সিঙ্ক</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-white flex items-center gap-1.5 justify-center sm:justify-start mt-0.5">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              {info.location}
            </p>
          </div>
        </div>

        {/* Quick Meta Stats & Sync Controls */}
        <div className="flex items-center gap-2 sm:gap-3 text-xs flex-wrap justify-center">
          <div className="flex items-center gap-3 bg-emerald-950/60 border border-emerald-800/60 rounded-xl px-3.5 py-2">
            <div className="flex items-center gap-1.5 text-emerald-200">
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>মোট রেকর্ড:</span>
              <span className="font-bold text-white bg-emerald-700/80 px-2 py-0.5 rounded-md font-mono text-xs">
                {totalRecords}
              </span>
            </div>
            <div className="h-4 w-px bg-emerald-800" />
            <div className="flex items-center gap-1.5 text-emerald-300">
              <Calendar className="w-3.5 h-3.5 text-emerald-400" />
              <span>শিক্ষাবর্ষ: ২০২৪–২০২৫</span>
            </div>
          </div>

          {/* Quick Manual Refresh/Sync Button */}
          <button
            type="button"
            onClick={handleManualSync}
            disabled={isSyncing}
            title="যেকোনো ডিভাইসের পরিবর্তনসমূহ রিফ্রেশ করুন"
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-800/80 hover:bg-emerald-700 active:scale-95 border border-emerald-600/50 rounded-xl text-emerald-200 hover:text-white transition-all text-xs font-semibold shadow-sm cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-amber-300' : 'text-emerald-300'}`} />
            <span>{syncedRecently ? 'লাইভ সিঙ্ক হালনাগাদ!' : isSyncing ? 'সিঙ্ক হচ্ছে...' : 'লাইভ রিফ্রেশ'}</span>
            {syncedRecently && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />}
          </button>

          {/* Direct Project ZIP Download Link */}
          <a
            href="/Rangpur-College-Project.zip"
            download="Rangpur-College-Project.zip"
            title="সম্পূর্ণ প্রজেক্টের সোর্স কোড জিপ (ZIP) ফাইল ডাউনলোড করুন"
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-400 hover:bg-emerald-300 active:scale-95 text-slate-950 font-bold rounded-xl transition-all text-xs shadow-md shadow-emerald-950/40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-950" />
            <span>সোর্স ZIP</span>
          </a>

          {/* Direct Domain Hosting Upload ZIP Link */}
          <a
            href="/Rangpur-College-Domain-Hosting-Ready.zip"
            download="Rangpur-College-Domain-Hosting-Ready.zip"
            title="cPanel বা ডোমেন হোস্টিংয়ে আপলোড করার জন্য প্রস্তুত জিপ (ZIP)"
            className="flex items-center gap-1.5 px-3 py-2 bg-teal-300 hover:bg-teal-200 active:scale-95 text-slate-950 font-bold rounded-xl transition-all text-xs shadow-md shadow-teal-950/40 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-slate-950" />
            <span>ডোমেন হোস্টিং ZIP</span>
          </a>
        </div>
      </div>
    </header>
  );
};
