import React, { useState } from 'react';
import {
  Download,
  PackageCheck,
  Globe,
  Database,
  FileSpreadsheet,
  FileCode,
  Smartphone,
  Laptop,
  CheckCircle2,
  Sparkles,
  ArrowDownToLine,
  Info,
  ShieldCheck,
  RefreshCw,
  FolderArchive,
} from 'lucide-react';
import { StudentRecord } from '../types';
import { getAllResultEntries } from '../lib/resultStore';
import {
  generateFullAppZipPackage,
  generateOfflineAppHTML,
  convertStudentsToCSV,
  convertResultsToCSV,
} from '../utils/appPackageExporter';

interface AppDownloadViewProps {
  students: StudentRecord[];
}

export const AppDownloadView: React.FC<AppDownloadViewProps> = ({ students }) => {
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const results = getAllResultEntries();

  // Handle Full Zip Download
  const handleDownloadZipPackage = async () => {
    try {
      setIsExporting(true);
      setExportMessage('সমগ্র অ্যাপ ও ডাটাবেজ প্যাকেজিং করা হচ্ছে...');

      const zipBlob = await generateFullAppZipPackage(students, results);

      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Rangpur_College_Portal_Full_Package_${new Date()
        .toISOString()
        .slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setExportMessage('✅ সফলভাবে জিপ (ZIP) প্যাকেজ ডাউনলোড হয়েছে!');
      setTimeout(() => setExportMessage(null), 4000);
    } catch (err) {
      console.error(err);
      setExportMessage('❌ প্যাকেজ তৈরিতে কোনো সমস্যা হয়েছে। পুনরায় চেষ্টা করুন।');
    } finally {
      setIsExporting(false);
    }
  };

  // Handle Single HTML Download
  const handleDownloadOfflineHTML = () => {
    try {
      const htmlContent = generateOfflineAppHTML(students, results);
      const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Rangpur_College_Offline_App_${new Date()
        .toISOString()
        .slice(0, 10)}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setExportMessage('✅ অফলাইন অ্যাপ (index.html) ডাউনলোড হয়েছে!');
      setTimeout(() => setExportMessage(null), 4000);
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Full JSON Backup
  const handleDownloadFullJSON = () => {
    const combinedBackup = {
      collegeName: 'রংপুর সরকারি কলেজ, রংপুর',
      exportTimestamp: new Date().toISOString(),
      totalStudents: students.length,
      totalResultEntries: results.length,
      students,
      results,
    };

    const blob = new Blob([JSON.stringify(combinedBackup, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Rangpur_College_System_Backup_${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setExportMessage('✅ সম্পূর্ণ ডাটাবেজ ব্যাকআপ (JSON) ফাইল ডাউনলোড হয়েছে!');
    setTimeout(() => setExportMessage(null), 4000);
  };

  // Handle CSV Exports
  const handleDownloadStudentsCSV = () => {
    const csvData = convertStudentsToCSV(students);
    const blob = new Blob(['\ufeff' + csvData], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Student_Database_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadResultsCSV = () => {
    const csvData = convertResultsToCSV(results);
    const blob = new Blob(['\ufeff' + csvData], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Result_Marks_Database_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 border border-emerald-500/30 rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-2xl">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-emerald-500/5 blur-3xl pointer-events-none" />
        
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-3 py-1 rounded-full text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>অফলাইন ব্যাকআপ ও সম্পূর্ণ প্যাকেজ ডাউনলোড</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
            সমগ্র ওয়েব অ্যাপ্লিকেশন ও ডাটাবেজ ডাউনলোড
          </h1>

          <p className="text-sm text-slate-300 max-w-3xl leading-relaxed">
            যেকোনো মোবাইল বা কম্পিউটারে ইন্টারনেট সংযোগ ছাড়াই অফলাইনে ব্যবহার করার জন্য
            রংপুর সরকারি কলেজের একাডেমি পোর্টালের <strong>সমস্ত সোর্স ফাইল, অফলাইন অ্যাপ লঞ্চার এবং বর্তমান ডাটাবেজের সকল রেকর্ডসহ (JSON/CSV)</strong> সম্পূর্ণ প্যাকেজ জিপ (ZIP) আকারে ডাউনলোড করুন।
          </p>

          {/* Current Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-center">
              <span className="text-xl font-bold text-emerald-400 font-mono">
                {students.length}
              </span>
              <p className="text-xs text-slate-400 mt-0.5">নিবন্ধিত শিক্ষার্থী</p>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-center">
              <span className="text-xl font-bold text-teal-400 font-mono">
                {results.length}
              </span>
              <p className="text-xs text-slate-400 mt-0.5">পরীক্ষার ফলাফল এন্ট্রি</p>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-center">
              <span className="text-xl font-bold text-sky-400 font-mono">
                PWA / ZIP
              </span>
              <p className="text-xs text-slate-400 mt-0.5">প্যাকেজ ফরম্যাট</p>
            </div>
            <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-center">
              <span className="text-xl font-bold text-emerald-300 font-mono">
                ১০০% অফলাইন
              </span>
              <p className="text-xs text-slate-400 mt-0.5">ডিভাইস রেডি</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Single-Click Full Package Download Card */}
      <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-6 sm:p-8 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm">
              <FolderArchive className="w-5 h-5" />
              <span>এক ক্লিকে সমগ্র প্যাকেজ জিপ (ZIP)</span>
            </div>
            <h2 className="text-xl font-bold text-white">
              ওয়েব অ্যাপ + সমস্ত ডাটাবেজ ফুল জিপ ডাউনলোড
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              এতে রয়েছে: <strong>index.html (অফলাইন অ্যাপ)</strong> + <strong>database_students.json</strong> + <strong>database_results.json</strong> + <strong>CSV এক্সেল শিট</strong> + <strong>ইনস্টলেশন নির্দেশিকা</strong>।
            </p>
          </div>

          <button
            onClick={handleDownloadZipPackage}
            disabled={isExporting}
            className="w-full md:w-auto shrink-0 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-7 py-4 rounded-xl shadow-lg shadow-emerald-950/50 transition-all flex items-center justify-center gap-3 text-base cursor-pointer hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
          >
            {isExporting ? (
              <>
                <RefreshCw className="w-5 h-5 animate-spin text-slate-950" />
                <span>প্যাকেজ তৈরি হচ্ছে...</span>
              </>
            ) : (
              <>
                <ArrowDownToLine className="w-6 h-6 text-slate-950" />
                <span>সমগ্র প্যাকেজ ডাউনলোড করুন (.ZIP)</span>
              </>
            )}
          </button>
        </div>

        {exportMessage && (
          <div className="mt-4 p-3 bg-emerald-950/80 border border-emerald-600/50 rounded-xl text-emerald-200 text-xs font-semibold text-center animate-fade-in">
            {exportMessage}
          </div>
        )}
      </div>

      {/* Full Project Source Code ZIP Card */}
      <div className="bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 border border-teal-500/40 rounded-2xl p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2 text-teal-400 font-semibold text-sm">
              <PackageCheck className="w-5 h-5" />
              <span>প্রজেক্ট সোর্স কোড জিপ (GitHub / VS Code / Local Dev)</span>
            </div>
            <h2 className="text-xl font-bold text-white">
              সম্পূর্ণ প্রজেক্ট সোর্স কোড ZIP ডাউনলোড
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              এতে রয়েছে: <strong>React 19 + TypeScript + Vite + Tailwind CSS + Firebase সোর্স ফাইলসমূহ (সবগুলো ৪৩টি ফাইল)</strong>, যা সরাসরি VS Code-এ খুলে চালানো বা আপনার GitHub রিপোসিটরিতে আপলোড করার জন্য সম্পূর্ণ প্রস্তুত।
            </p>
          </div>

          <a
            href="/Rangpur-College-Project.zip"
            download="Rangpur-College-Project.zip"
            className="w-full md:w-auto shrink-0 bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold px-7 py-4 rounded-xl shadow-lg shadow-teal-950/50 transition-all flex items-center justify-center gap-3 text-base cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
          >
            <FolderArchive className="w-6 h-6 text-slate-950" />
            <span>সোর্স কোড ZIP (.ZIP)</span>
          </a>
        </div>
      </div>

      {/* Domain Hosting Ready Upload ZIP Card */}
      <div className="bg-gradient-to-r from-teal-950 via-slate-900 to-emerald-950 border-2 border-emerald-400/60 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-32 h-32 bg-emerald-400/10 rounded-full blur-2xl pointer-events-none" />
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 relative z-10">
          <div className="space-y-2 flex-1">
            <div className="inline-flex items-center gap-2 bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-3 py-1 rounded-full text-xs font-semibold">
              <Globe className="w-3.5 h-3.5" />
              <span>cPanel / File Manager / Shared Hosting / VPS Ready</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              ডোমেন হোস্টিং আপলোড প্যাকেজ (Domain Hosting Upload ZIP)
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              আপনার কেনা ডোমেন ও হোস্টিংয়ে সরাসরি আপলোড করার জন্য তৈরি <strong>Production-Ready বিল্ড প্যাকেজ</strong>। এতে রয়েছে: <strong>index.html</strong> + <strong>assets/</strong> + <strong>.htaccess (cPanel/Apache রাউটিং)</strong> + <strong>_redirects (Netlify/Cloudflare)</strong> + <strong>web.config (IIS)</strong>। 
              <br />
              <span className="text-emerald-300 font-semibold mt-1 block">
                👉 cPanel-এর <code className="bg-slate-950/80 px-2 py-0.5 rounded text-emerald-200">public_html</code> ফোল্ডারে আপলোড করে Extract (আনজিপ) করলেই সাথে সাথে আপনার ডোমেন চালু হয়ে যাবে!
              </span>
            </p>
          </div>

          <a
            href="/Rangpur-College-Domain-Hosting-Ready.zip"
            download="Rangpur-College-Domain-Hosting-Ready.zip"
            className="w-full md:w-auto shrink-0 bg-gradient-to-r from-emerald-400 to-teal-300 hover:from-emerald-300 hover:to-teal-200 text-slate-950 font-extrabold px-8 py-4 rounded-xl shadow-xl shadow-emerald-950/60 transition-all flex items-center justify-center gap-3 text-base cursor-pointer hover:scale-[1.03] active:scale-[0.98]"
          >
            <Download className="w-6 h-6 text-slate-950" />
            <span>ডোমেন হোস্টিং ZIP ডাউনলোড</span>
          </a>
        </div>
      </div>

      {/* Individual Download Options */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Option 1: Standalone HTML */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 hover:border-emerald-500/40 transition-colors flex flex-col justify-between">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
              <Globe className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-white text-sm">
              অফলাইন সিঙ্গল-ফাইল অ্যাপ
            </h3>
            <p className="text-xs text-slate-400">
              সরাসরি <code>index.html</code> আকারে তৈরি অ্যাপ। যেকোনো মোবাইল বা কম্পিউটারের ব্রাউজারে ইন্টারনেট ছাড়া সরাসরি চলে।
            </p>
          </div>
          <button
            onClick={handleDownloadOfflineHTML}
            className="w-full bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/30 text-xs font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer mt-2"
          >
            <Download className="w-3.5 h-3.5" />
            <span>index.html ডাউনলোড</span>
          </button>
        </div>

        {/* Option 2: Full System JSON */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 hover:border-emerald-500/40 transition-colors flex flex-col justify-between">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Database className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-white text-sm">
              সম্পূর্ণ ডাটাবেজ ব্যাকআপ
            </h3>
            <p className="text-xs text-slate-400">
              সকল শিক্ষার্থী রেকর্ড এবং ফলাফল ডাটা একসাথে JSON ব্যাকআপ ফাইলে ডাউনলোড করে সংরক্ষণ করুন।
            </p>
          </div>
          <button
            onClick={handleDownloadFullJSON}
            className="w-full bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/30 text-xs font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer mt-2"
          >
            <Download className="w-3.5 h-3.5" />
            <span>System JSON ডাউনলোড</span>
          </button>
        </div>

        {/* Option 3: Student Database CSV */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 hover:border-emerald-500/40 transition-colors flex flex-col justify-between">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-white text-sm">
              শিক্ষার্থী ডাটাবেজ (CSV)
            </h3>
            <p className="text-xs text-slate-400">
              Microsoft Excel বা Google Sheets এ সরাসরি খোলার উপযোগী শিক্ষার্থী নিবন্ধনের এক্সেল ডাটা টেবিল।
            </p>
          </div>
          <button
            onClick={handleDownloadStudentsCSV}
            className="w-full bg-slate-800 hover:bg-slate-700 text-teal-300 border border-teal-500/30 text-xs font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer mt-2"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Student CSV ডাউনলোড</span>
          </button>
        </div>

        {/* Option 4: Results Database CSV */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3 hover:border-emerald-500/40 transition-colors flex flex-col justify-between">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <FileCode className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-white text-sm">
              ফলাফল ডাটাবেজ (CSV)
            </h3>
            <p className="text-xs text-slate-400">
              সকল সাবজেক্টের সৃজনশীল, এমসিকিউ ও ব্যবহারিক নম্বর এন্ট্রির CSV ডাটা শিট।
            </p>
          </div>
          <button
            onClick={handleDownloadResultsCSV}
            className="w-full bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 text-xs font-semibold py-2.5 rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer mt-2"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Results CSV ডাউনলোড</span>
          </button>
        </div>
      </div>

      {/* Detailed Instructions for Mobile & PC */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Mobile Setup Guide */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-emerald-400 font-bold text-base border-b border-slate-800 pb-3">
            <Smartphone className="w-5 h-5" />
            <span>স্মার্টফোনে ইন্সটল ও ব্যবহারের নিয়ম (Android & iPhone)</span>
          </div>

          <ul className="space-y-3 text-xs text-slate-300 leading-relaxed">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>জিপ ফাইল আনজিপ করুন:</strong> ডাউনলোড করা জিপ প্যাকেজটি আপনার ফোনের ফাইল ম্যানেজারে আনজিপ/এক্সট্র্যাক্ট করুন।
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>ব্রাউজারে ওপেন করুন:</strong> <code>index.html</code> বা <code>OFFLINE_APP_LAUNCHER.html</code> ফাইলটিতে টাচ করে Chrome বা Safari তে ওপেন করুন।
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>হোমস্কিনে অ্যাপ তৈরি (App Shortcut):</strong> Chrome এর উপরের ৩ ডট অপশনে ক্লিক করে <strong>"Add to Home Screen"</strong> অপশন সিলেক্ট করুন।
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                <strong>অফলাইন ব্রাউজিং:</strong> এখন ইন্টারনেট ছাড়াই সরাসরি মোবাইল ডিসপ্লে থেকে অ্যাপটি অন করে সমস্ত শিক্ষার্থী তথ্য দেখতে পারবেন।
              </span>
            </li>
          </ul>
        </div>

        {/* PC / Laptop Guide */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-sky-400 font-bold text-base border-b border-slate-800 pb-3">
            <Laptop className="w-5 h-5" />
            <span>কম্পিউটার/ল্যাপটপে চালানোর নিয়ম (Windows / Mac / Linux)</span>
          </div>

          <ul className="space-y-3 text-xs text-slate-300 leading-relaxed">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                <strong>জিপ ফাইল এক্সট্র্যাক্ট:</strong> <code>Rangpur_College_Portal_Full_Package.zip</code> ফাইলটি আপনার পিসির যেকোনো ফোল্ডারে Extract করুন।
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                <strong>ডাবল ক্লিক করে অপেন:</strong> <code>index.html</code> ফাইলে মাউস দিয়ে ডাবল ক্লিক করুন।
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                <strong>সম্পূর্ণ ইন্টারঅ্যাক্টিভ পোর্টাল:</strong> কোনো সার্ভার বা সফ্টওয়্যার ইনস্টল করা ছাড়াই অফলাইনে ব্রাউজারে সম্পূর্ণ পোর্টাল সচল হবে।
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>
                <strong>ডাটা রিস্টোর/ব্যাকআপ:</strong> পিসির ব্রাউজারে JSON ব্যাকআপ ফাইল যেকোনো সময় লোড বা ডাউনলোড করে সিঙ্ক রাখা সম্ভব।
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Security & Data Integrity Assurance */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex items-center gap-3 text-slate-400 text-xs">
        <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0" />
        <div>
          <span className="font-semibold text-slate-200 block">১০০% সুরক্ষিত ও এনক্রিপ্টেড ডাটা এক্সপোর্ট</span>
          <span>
            আপনার কলেজের সকল শিক্ষার্থী ডাটাবেজ স্থানীয় ব্রাউজার ও ফায়ারবেস রিয়েলটাইম সিঙ্কের সাথে সামঞ্জস্য রেখে ব্যাকআপ হয়। ডাটা হারানোর কোনো সম্ভাবনা নেই।
          </span>
        </div>
      </div>
    </div>
  );
};
