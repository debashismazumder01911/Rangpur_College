import React from 'react';
import { UserPlus, Users, Building2, ClipboardCheck, FileCheck, LayoutGrid, FileText, Award, BarChart3, FileSpreadsheet, Download, Sparkles, SlidersHorizontal } from 'lucide-react';

export type ActiveTab = 'entry' | 'list' | 'attendance' | 'admit' | 'seatplan' | 'roomreport' | 'marklist' | 'result' | 'makeresult' | 'excel' | 'resultsettings' | 'info' | 'appdownload';

interface SidebarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  recordCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, recordCount }) => {
  const navItems = [
    {
      id: 'entry' as ActiveTab,
      label: 'ডাটা এন্ট্রি (Data Entry)',
      description: 'শিক্ষার্থীর তথ্য ও বিষয় নির্বাচন',
      icon: UserPlus,
      badge: 'প্রধান',
    },
    {
      id: 'list' as ActiveTab,
      label: 'শিক্ষার্থী তালিকা',
      description: 'সংরক্ষিত সকল শিক্ষার্থীর রেকর্ড',
      icon: Users,
      count: recordCount,
    },
    {
      id: 'attendance' as ActiveTab,
      label: 'অ্যাটেনডেন্স কার্ড (Attendance Card)',
      description: 'পরীক্ষার অ্যাটেনডেন্স কার্ড তৈরি',
      icon: ClipboardCheck,
      badge: 'নতুন',
    },
    {
      id: 'admit' as ActiveTab,
      label: 'অ্যাডমিট কার্ড (Admit Card)',
      description: 'পরীক্ষার প্রবেশপত্র/অ্যাডমিট কার্ড জেনারেটর',
      icon: FileCheck,
      badge: 'নতুন',
    },
    {
      id: 'seatplan' as ActiveTab,
      label: 'সিট প্ল্যান (Seat Plan)',
      description: 'বিষয়ভিত্তিক পরীক্ষার সিট প্ল্যান তৈরি',
      icon: LayoutGrid,
      badge: 'নতুন',
    },
    {
      id: 'roomreport' as ActiveTab,
      label: 'কক্ষ প্রতিবেদন',
      description: 'বিষয়ভিত্তিক পরীক্ষার কক্ষ প্রতিবেদন (A4 Landscape)',
      icon: FileText,
      badge: 'নতুন',
    },
    {
      id: 'marklist' as ActiveTab,
      label: 'নম্বর ফর্দ',
      description: 'বিষয়ভিত্তিক নম্বর ফর্দ তৈরি (A4 Landscape)',
      icon: Award,
      badge: 'নতুন',
    },
    {
      id: 'result' as ActiveTab,
      label: 'রেজাল্ট এন্ট্রি',
      description: 'বিষয়ভিত্তিক নম্বর এন্ট্রি',
      icon: BarChart3,
      badge: 'নতুন',
    },
    {
      id: 'makeresult' as ActiveTab,
      label: 'মেক রেজাল্ট',
      description: 'শিক্ষার্থীর পূর্ণাঙ্গ মার্কশিট ও ফলাফল তৈরি',
      icon: Award,
      badge: 'নতুন',
    },
    {
      id: 'excel' as ActiveTab,
      label: 'Excell Sheet',
      description: 'সকল শিক্ষার্থীর বিষয়ভিত্তিক ও সামগ্রিক ফলাফল শিট',
      icon: FileSpreadsheet,
      badge: 'নতুন',
    },
    {
      id: 'resultsettings' as ActiveTab,
      label: 'রেজাল্ট সেটিংস',
      description: 'গ্রেডিং স্কেল, পাস নম্বর ও ফলাফল নীতি নির্ধারণ',
      icon: SlidersHorizontal,
      badge: 'নতুন',
    },
    {
      id: 'appdownload' as ActiveTab,
      label: 'APP Download (অ্যাপ ডাউনলোড)',
      description: 'সমগ্র অ্যাপ ও ডাটাবেজ প্যাকেজ ডাউনলোড',
      icon: Download,
      badge: 'ZIP/PWA',
    },
    {
      id: 'info' as ActiveTab,
      label: 'কলেজ পরিচিতি ও নির্দেশনা',
      description: 'রংপুর কলেজ তথ্য কেন্দ্র',
      icon: Building2,
    },
  ];

  return (
    <aside className="w-full lg:w-72 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0">
      {/* Prominent APP Download Header Banner */}
      <div className="p-3 bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 border-b border-emerald-500/30">
        <button
          onClick={() => setActiveTab('appdownload')}
          className={`w-full p-2.5 rounded-xl border transition-all text-left flex items-center gap-3 cursor-pointer group ${
            activeTab === 'appdownload'
              ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold shadow-lg shadow-emerald-950/50'
              : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200 hover:bg-emerald-900/60'
          }`}
        >
          <div className={`p-2 rounded-lg shrink-0 ${activeTab === 'appdownload' ? 'bg-slate-950 text-emerald-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
            <Download className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold truncate">APP Download</span>
              <span className={`text-[9px] px-1.5 py-0.2 rounded font-mono font-semibold ${activeTab === 'appdownload' ? 'bg-slate-950 text-emerald-300' : 'bg-emerald-500/30 text-emerald-200'}`}>
                FULL ZIP
              </span>
            </div>
            <p className={`text-[10px] truncate mt-0.5 ${activeTab === 'appdownload' ? 'text-slate-900' : 'text-emerald-300/80'}`}>
              অ্যাপ ও ডাটাবেজ ডাউনলোড
            </p>
          </div>
        </button>
      </div>

      <div className="px-4 py-2.5 border-b border-slate-800/80">
        <div className="text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
          প্রধান নেভিগেশন
        </div>
        <p className="text-[11px] text-slate-400">
          ডাটা প্রসেসিং ও একাডেমি পোর্টাল
        </p>
      </div>

      <nav className="p-3 space-y-1.5 flex-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-start gap-3 p-3 rounded-xl transition-all text-left relative group ${
                isActive
                  ? 'bg-emerald-600/15 border border-emerald-500/40 text-emerald-100 shadow-md shadow-emerald-950/40'
                  : 'hover:bg-slate-800/60 text-slate-300 border border-transparent'
              }`}
            >
              <div
                className={`p-2 rounded-lg mt-0.5 shrink-0 transition-colors ${
                  isActive
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-400 group-hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className={`text-sm font-medium ${isActive ? 'text-emerald-300 font-semibold' : 'text-slate-200'}`}>
                    {item.label}
                  </span>
                  {item.badge && (
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.2 rounded font-mono">
                      {item.badge}
                    </span>
                  )}
                  {item.count !== undefined && (
                    <span className="text-xs font-mono bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full border border-slate-700">
                      {item.count}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 truncate mt-0.5">
                  {item.description}
                </p>
              </div>

              {isActive && (
                <div className="absolute right-2 top-1/2 -translate-y-1/2 w-1.5 h-6 bg-emerald-500 rounded-full" />
              )}
            </button>
          );
        })}
      </nav>

    </aside>
  );
};

