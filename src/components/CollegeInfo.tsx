import React, { useState } from 'react';
import { COLLEGE_INFO, EXAM_OPTIONS, DEPARTMENT_OPTIONS, COMPULSORY_SUBJECTS, SCIENCE_SUBJECTS, FOURTH_SUBJECT_OPTIONS } from '../data/constants';
import { Building2, MapPin, Award, CheckCircle, GraduationCap, BookOpen, Layers, Edit3, Save, X, CheckCircle2 } from 'lucide-react';
import { CollegeInfoData } from '../lib/firebase';

interface CollegeInfoProps {
  collegeInfo?: CollegeInfoData;
  onUpdateCollegeInfo?: (info: CollegeInfoData) => Promise<void>;
}

export const CollegeInfo: React.FC<CollegeInfoProps> = ({ collegeInfo, onUpdateCollegeInfo }) => {
  const currentInfo = collegeInfo || COLLEGE_INFO;
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(currentInfo.name);
  const [location, setLocation] = useState(currentInfo.location);
  const [eiin, setEiin] = useState(currentInfo.eiin);
  const [code, setCode] = useState(currentInfo.code);
  const [centerCode, setCenterCode] = useState(currentInfo.centerCode || '৫৫২');
  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (onUpdateCollegeInfo) {
      await onUpdateCollegeInfo({
        name: name.trim(),
        location: location.trim(),
        eiin: eiin.trim(),
        code: code.trim(),
        centerCode: centerCode.trim(),
      });
      setSavedMsg('কলেজের তথ্য ক্লাউড ডেটাবেজে সফলভাবে আপডেট হয়েছে এবং সকল ডিভাইসে লাইভ প্রদর্শিত হবে!');
      setIsEditing(false);
      setTimeout(() => setSavedMsg(''), 4000);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* College Overview Hero */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-950 border border-emerald-800/60 rounded-2xl p-6 sm:p-8 shadow-xl text-slate-100">
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="w-20 h-20 rounded-2xl bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0 shadow-inner">
            <GraduationCap className="w-10 h-10 text-emerald-300" />
          </div>

          <div className="space-y-2 text-center sm:text-left flex-1">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
                <Building2 className="w-3.5 h-3.5" />
                অফিসিয়াল কলেজ পরিচিতি (সব ডিভাইসে লাইভ সিঙ্ক)
              </div>
              {onUpdateCollegeInfo && !isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setName(currentInfo.name);
                    setLocation(currentInfo.location);
                    setEiin(currentInfo.eiin);
                    setCode(currentInfo.code);
                    setCenterCode(currentInfo.centerCode || '৫৫২');
                    setIsEditing(true);
                  }}
                  className="px-3 py-1.5 bg-emerald-700/60 hover:bg-emerald-600 border border-emerald-500/50 rounded-lg text-xs font-semibold text-emerald-100 flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>কলেজ তথ্য সম্পাদন</span>
                </button>
              )}
            </div>

            {savedMsg && (
              <div className="bg-emerald-900/80 border border-emerald-600 text-emerald-200 px-3.5 py-2 rounded-xl text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{savedMsg}</span>
              </div>
            )}

            {!isEditing ? (
              <>
                <h2 className="text-2xl sm:text-3xl font-bold font-serif text-emerald-100 tracking-tight">
                  {currentInfo.name}
                </h2>
                <p className="text-sm text-white flex items-center justify-center sm:justify-start gap-1.5">
                  <MapPin className="w-4 h-4 text-emerald-400" />
                  {currentInfo.location}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="text-xs bg-slate-800/80 border border-slate-700 text-emerald-300 px-2.5 py-1 rounded-lg">
                    EIIN: {currentInfo.eiin}
                  </span>
                  <span className="text-xs bg-slate-800/80 border border-slate-700 text-sky-300 px-2.5 py-1 rounded-lg">
                    কলেজ কোড: {currentInfo.code}
                  </span>
                  {currentInfo.centerCode && (
                    <span className="text-xs bg-slate-800/80 border border-slate-700 text-amber-300 px-2.5 py-1 rounded-lg">
                      কেন্দ্র কোড: {currentInfo.centerCode}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <form onSubmit={handleSave} className="space-y-3 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">কলেজের নাম</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-emerald-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">ঠিকানা / অবস্থান</label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      required
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-emerald-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">EIIN নম্বর</label>
                    <input
                      type="text"
                      value={eiin}
                      onChange={(e) => setEiin(e.target.value)}
                      required
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-emerald-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">কলেজ কোড</label>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      required
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-emerald-400 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-300 block mb-1">কেন্দ্র কোড</label>
                    <input
                      type="text"
                      value={centerCode}
                      onChange={(e) => setCenterCode(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:border-emerald-400 outline-none"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>ক্লাউডে সেভ করুন</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>বাতিল</span>
                  </button>
                </div>
              </form>
            )}

            <p className="text-xs text-slate-400 leading-relaxed max-w-2xl pt-2">
              উচ্চ মাধ্যমিক পর্যায়ে শিক্ষার্থীদের একাডেমিক ডেটা এন্ট্রি, রেজিস্ট্রেশন, রোল ও পরীক্ষা ভিত্তিক বিষয় বণ্টন সহজ করতে এই ওয়েব পোর্টালে সুবিধা প্রদান করা হয়েছে।
            </p>
          </div>
        </div>
      </div>

      {/* Structured Guidelines and System Specs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Exam & Dept Info */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-lg">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-emerald-400 font-semibold text-sm">
            <Award className="w-4 h-4" />
            <span>১. পরীক্ষা ও বিভাগ অপশনসমূহ</span>
          </div>

          <div className="space-y-3 text-xs text-slate-300">
            <div>
              <span className="font-semibold text-slate-200 block mb-1">পরীক্ষার নাম (ড্রপডাউন অপশন):</span>
              <div className="flex flex-wrap gap-1.5">
                {EXAM_OPTIONS.map((e) => (
                  <span key={e} className="px-2.5 py-1 bg-slate-950 border border-slate-800 rounded-lg text-emerald-300 font-medium">
                    {e}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-2">
              <span className="font-semibold text-slate-200 block mb-1">বিভাগ (ড্রপডাউন অপশন):</span>
              <div className="flex flex-wrap gap-1.5">
                {DEPARTMENT_OPTIONS.map((d) => (
                  <span key={d} className="px-2.5 py-1 bg-slate-950 border border-slate-800 rounded-lg text-indigo-300 font-medium">
                    {d}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Compulsory & Fourth Subject Info */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-lg">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800 text-emerald-400 font-semibold text-sm">
            <BookOpen className="w-4 h-4" />
            <span>২. আবশ্যিক ও চতুর্থ বিষয় সংমিশ্রণ</span>
          </div>

          <div className="space-y-3 text-xs text-slate-300">
            <div>
              <span className="font-semibold text-slate-200 block mb-1">আবশ্যিক বিষয় (সকলের জন্য):</span>
              <ul className="grid grid-cols-2 gap-1.5 text-slate-400">
                {COMPULSORY_SUBJECTS.map((sub) => (
                  <li key={sub} className="flex items-center gap-1.5">
                    <CheckCircle className="w-3 h-3 text-emerald-400" />
                    <span>{sub}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-2">
              <span className="font-semibold text-slate-200 block mb-1">চতুর্থ বিষয় ড্রপডাউন অপশন:</span>
              <div className="flex flex-wrap gap-1.5">
                {FOURTH_SUBJECT_OPTIONS.map((f) => (
                  <span key={f} className="px-2 py-0.5 bg-slate-950 border border-slate-800 rounded text-slate-300">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
