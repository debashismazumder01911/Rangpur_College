import React, { useState, useEffect, useMemo } from 'react';
import {
  SlidersHorizontal,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  GraduationCap,
  Award,
  Calculator,
  ShieldCheck,
  FileText,
  Layers,
  ArrowRight,
  Download,
  Upload,
  BookOpen,
  Plus,
  Trash2,
  Search,
  Sparkles,
  Info,
  Check,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  ResultSettingsConfig,
  DEFAULT_RESULT_SETTINGS,
  DEFAULT_GRADING_SCALE,
  DEFAULT_SUBJECT_MARK_RULES,
  FIFTY_MARKS_GRADING_SCALE,
  HUNDRED_MARKS_GRADING_SCALE,
  FIFTY_MARKS_SUBJECT_RULES,
  HUNDRED_MARKS_SUBJECT_RULES,
  getCachedResultSettings,
  saveResultSettings,
  saveResultSettingsToCache,
  resetResultSettingsToDefault,
  subscribeToResultSettings,
  calculateSubjectGradeAndGPA,
  GradeBand,
  SubjectMarkRule,
  findSubjectRule,
} from '../lib/resultSettingsStore';

interface ResultSettingsProps {
  onNavigateTab?: (tab: string) => void;
}

export const ResultSettings: React.FC<ResultSettingsProps> = ({ onNavigateTab }) => {
  const [settings, setSettings] = useState<ResultSettingsConfig>(getCachedResultSettings());
  const [activeSubTab, setActiveSubTab] = useState<'grading' | 'pass' | 'fourth' | 'display' | 'tester'>('grading');
  const [gradingViewMode, setGradingViewMode] = useState<'both' | 'scale' | 'subjects'>('both');
  const [saveStatus, setSaveStatus] = useState<{ message: string; type: 'success' | 'error' | null }>({
    message: '',
    type: null,
  });
  const [isSaving, setIsSaving] = useState(false);

  // Subject rules filter, search & remove states
  const [subjectSearch, setSubjectSearch] = useState<string>('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('সকল');
  const [isAddingSubject, setIsAddingSubject] = useState<boolean>(false);
  const [isRemovingSubject, setIsRemovingSubject] = useState<boolean>(false);
  const [selectedSubjectToRemoveId, setSelectedSubjectToRemoveId] = useState<string>('');
  const [selectedBatchRemoveIds, setSelectedBatchRemoveIds] = useState<string[]>([]);

  // Safe In-App Confirmation Modal (works reliably in sandboxed iframes)
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    confirmVariant?: 'danger' | 'warning' | 'primary';
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'হ্যাঁ, নিশ্চিত করুন',
    confirmVariant: 'danger',
    onConfirm: () => {},
  });

  // New subject form states
  const [newSubName, setNewSubName] = useState('');
  const [newSubGroup, setNewSubGroup] = useState<SubjectMarkRule['group']>('আবশ্যিক');
  const [newCqFull, setNewCqFull] = useState<number>(70);
  const [newCqPass, setNewCqPass] = useState<number>(23);
  const [newMcqFull, setNewMcqFull] = useState<number>(30);
  const [newMcqPass, setNewMcqPass] = useState<number>(10);
  const [newPraFull, setNewPraFull] = useState<number>(0);
  const [newPraPass, setNewPraPass] = useState<number>(0);

  // Test Calculator State
  const [testSubjectId, setTestSubjectId] = useState<string>('sub_physics_1');
  const [testMarks, setTestMarks] = useState<string>('75');
  const [testCq, setTestCq] = useState<string>('38');
  const [testMcq, setTestMcq] = useState<string>('18');
  const [testPra, setTestPra] = useState<string>('19');

  useEffect(() => {
    const unsub = subscribeToResultSettings((updated) => {
      setSettings(updated);
    });
    return () => unsub();
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveResultSettings(settings);
      setSaveStatus({
        message: 'রেজাল্ট সেটিংস ও বিষয়ভিত্তিক পূর্ণ/পাস নম্বর সফলভাবে ক্লাউড ও ডিভাইসে সংরক্ষিত হয়েছে!',
        type: 'success',
      });
      setTimeout(() => setSaveStatus({ message: '', type: null }), 4000);
    } catch (err) {
      setSaveStatus({
        message: 'সেটিংস সংরক্ষণ ব্যর্থ হয়েছে। পুনরায় চেষ্টা করুন।',
        type: 'error',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setConfirmModal({
      isOpen: true,
      title: 'ডিফল্ট সেটিংস রিস্টোর নিশ্চিতকরণ',
      message: 'আপনি কি নিশ্চিত যে সকল রেজাল্ট সেটিংস ও বিষয়ভিত্তিক নিয়মাবলী প্রাথমিক ডিফল্ট মানে রিসেট করতে চান?',
      confirmLabel: 'হ্যাঁ, ডিফল্ট রিস্টোর করুন',
      confirmVariant: 'warning',
      onConfirm: async () => {
        const def = await resetResultSettingsToDefault();
        setSettings(def);
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        setSaveStatus({
          message: 'ডিফল্ট রেজাল্ট সেটিংস সফলভাবে ফিরিয়ে আনা হয়েছে।',
          type: 'success',
        });
        setTimeout(() => setSaveStatus({ message: '', type: null }), 3500);
      },
    });
  };

  // Grade band change handler
  const handleGradeBandChange = (index: number, field: keyof GradeBand, val: any) => {
    const nextScale = [...settings.gradingScale];
    nextScale[index] = {
      ...nextScale[index],
      [field]: field === 'minMark' || field === 'maxMark' || field === 'gpa' ? Number(val) : val,
    };
    setSettings((prev) => ({
      ...prev,
      gradingScale: nextScale,
    }));
  };

  // Subject rule change handler
  const handleSubjectRuleChange = (
    id: string,
    field: 'cq' | 'mcq' | 'pra' | 'total',
    type: 'fullMarks' | 'passMarks',
    value: number
  ) => {
    setSettings((prev) => {
      const numVal = Math.max(0, Number(value) || 0);
      const updatedRules = prev.subjectRules.map((rule) => {
        if (rule.id !== id) return rule;
        const currentComponent = { ...rule[type] };
        currentComponent[field] = numVal;

        // Auto calculate total if component changes
        if (field !== 'total') {
          currentComponent.total =
            (field === 'cq' ? numVal : rule[type].cq) +
            (field === 'mcq' ? numVal : rule[type].mcq) +
            (field === 'pra' ? numVal : rule[type].pra);
        }

        const hasPractical =
          type === 'fullMarks' && field === 'pra'
            ? numVal > 0
            : rule.fullMarks.pra > 0 || (type === 'fullMarks' && field === 'pra' && numVal > 0);

        return {
          ...rule,
          [type]: currentComponent,
          hasPractical,
        };
      });
      return { ...prev, subjectRules: updatedRules };
    });
  };

  // Preset quick apply for a subject row
  const applyPresetToRule = (id: string, presetType: 'theory' | 'practical' | 'english' | 'ict50') => {
    setSettings((prev) => ({
      ...prev,
      subjectRules: prev.subjectRules.map((r) => {
        if (r.id !== id) return r;
        if (presetType === 'theory') {
          return {
            ...r,
            hasPractical: false,
            fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
            passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
            note: 'তত্ত্বীয় ১০০ (CQ ৭০/২৩, MCQ ৩০/১০)',
          };
        } else if (presetType === 'practical') {
          return {
            ...r,
            hasPractical: true,
            fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
            passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
            note: 'ব্যবহারিকযুক্ত ১০০ (CQ ৫০/১৭, MCQ ২৫/৮, PRA ২৫/৮)',
          };
        } else if (presetType === 'english') {
          return {
            ...r,
            hasPractical: false,
            fullMarks: { cq: 100, mcq: 0, pra: 0, total: 100 },
            passMarks: { cq: 33, mcq: 0, pra: 0, total: 33 },
            note: 'সম্পূর্ণ লিখিত ১০০ (CQ ১০০/৩৩)',
          };
        } else if (presetType === 'ict50') {
          return {
            ...r,
            hasPractical: true,
            fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
            passMarks: { cq: 10, mcq: 3, pra: 3, total: 17 },
            note: '৫০ নম্বরের পরীক্ষা (CQ ৩০/১০, MCQ ১০/৩, PRA ১০/৩)',
          };
        }
        return r;
      }),
    }));
  };

  // Add custom subject rule
  const handleAddNewSubject = () => {
    if (!newSubName.trim()) {
      setSaveStatus({
        message: 'অনুগ্রহ করে নতুন বিষয়ের নাম লিখুন!',
        type: 'error',
      });
      return;
    }
    const newRule: SubjectMarkRule = {
      id: `custom_${Date.now()}`,
      subjectName: newSubName.trim(),
      group: newSubGroup,
      hasPractical: newPraFull > 0,
      fullMarks: {
        cq: newCqFull,
        mcq: newMcqFull,
        pra: newPraFull,
        total: newCqFull + newMcqFull + newPraFull,
      },
      passMarks: {
        cq: newCqPass,
        mcq: newMcqPass,
        pra: newPraPass,
        total: newCqPass + newMcqPass + newPraPass,
      },
      note: 'নতুন সংযুক্ত বিষয়',
    };

    setSettings((prev) => ({
      ...prev,
      subjectRules: [newRule, ...prev.subjectRules],
    }));
    setNewSubName('');
    setIsAddingSubject(false);
  };

  // Delete / Remove single subject rule (Safe for iframes)
  const handleRemoveSubjectById = (id: string, name?: string) => {
    const target = settings.subjectRules.find((r) => r.id === id);
    const subName = name || target?.subjectName || 'বিষয়';

    setConfirmModal({
      isOpen: true,
      title: 'বিষয় রিমুভ নিশ্চিতকরণ',
      message: `আপনি কি নিশ্চিত যে "${subName}" বিষয়টি তালিকা হতে রিমুভ করতে চান?`,
      confirmLabel: 'হ্যাঁ, রিমুভ করুন',
      confirmVariant: 'danger',
      onConfirm: () => {
        setSettings((prev) => {
          const nextRules = prev.subjectRules.filter((r) => r.id !== id);
          const updated = { ...prev, subjectRules: nextRules };
          saveResultSettingsToCache(updated);
          return updated;
        });
        setSelectedBatchRemoveIds((prev) => prev.filter((item) => item !== id));
        if (selectedSubjectToRemoveId === id) setSelectedSubjectToRemoveId('');
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        setSaveStatus({
          message: `"${subName}" সফলভাবে তালিকা হতে রিমুভ করা হয়েছে। পরিবর্তন ক্লাউডে স্থায়ী করতে "সংরক্ষণ করুন" বাটনে চাপুন।`,
          type: 'success',
        });
        setTimeout(() => setSaveStatus({ message: '', type: null }), 4500);
      },
    });
  };

  // Batch remove multiple selected subjects (Safe for iframes)
  const handleBatchRemoveSubjects = () => {
    if (selectedBatchRemoveIds.length === 0) {
      setSaveStatus({
        message: 'অনুগ্রহ করে অন্তত একটি বিষয় চেকমার্ক দিয়ে নির্বাচন করুন!',
        type: 'error',
      });
      return;
    }
    const count = selectedBatchRemoveIds.length;
    setConfirmModal({
      isOpen: true,
      title: 'একাধিক বিষয় রিমুভ নিশ্চিতকরণ',
      message: `আপনি কি নিশ্চিত যে নির্বাচিত ${count}টি বিষয় তালিকা হতে স্থায়ীভাবে রিমুভ করতে চান?`,
      confirmLabel: `হ্যাঁ, ${count}টি বিষয় রিমুভ করুন`,
      confirmVariant: 'danger',
      onConfirm: () => {
        setSettings((prev) => {
          const nextRules = prev.subjectRules.filter((r) => !selectedBatchRemoveIds.includes(r.id));
          const updated = { ...prev, subjectRules: nextRules };
          saveResultSettingsToCache(updated);
          return updated;
        });
        setSelectedBatchRemoveIds([]);
        setSelectedSubjectToRemoveId('');
        setIsRemovingSubject(false);
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        setSaveStatus({
          message: `${count}টি বিষয় সফলভাবে তালিকা হতে রিমুভ করা হয়েছে। পরিবর্তন ক্লাউডে স্থায়ী করতে "সংরক্ষণ করুন" চাপুন।`,
          type: 'success',
        });
        setTimeout(() => setSaveStatus({ message: '', type: null }), 4500);
      },
    });
  };

  // Toggle selection for batch removal
  const toggleSubjectSelection = (id: string) => {
    setSelectedBatchRemoveIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Select all or deselect all filtered subjects
  const handleSelectAllFiltered = () => {
    const filteredIds = filteredSubjects.map((s) => s.id);
    const allSelected = filteredIds.length > 0 && filteredIds.every((id) => selectedBatchRemoveIds.includes(id));
    if (allSelected) {
      setSelectedBatchRemoveIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedBatchRemoveIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  // Remove all custom added subjects only
  const handleRemoveAllCustomSubjects = () => {
    const customSubjects = settings.subjectRules.filter((r) => r.id.startsWith('custom_'));
    if (customSubjects.length === 0) {
      setSaveStatus({
        message: 'কোনো কাস্টম বিষয় পাওয়া যায়নি। শুধুমাত্র বোর্ড নির্ধারিত বিষয়গুলো রয়েছে।',
        type: 'error',
      });
      return;
    }
    setConfirmModal({
      isOpen: true,
      title: 'সকল কাস্টম বিষয় মুছে ফেলা',
      message: `আপনি কি সকল (${customSubjects.length}টি) কাস্টম বিষয় তালিকা হতে মুছে ফেলতে চান?`,
      confirmLabel: 'হ্যাঁ, কাস্টম বিষয়গুলো মুছুন',
      confirmVariant: 'danger',
      onConfirm: () => {
        setSettings((prev) => {
          const nextRules = prev.subjectRules.filter((r) => !r.id.startsWith('custom_'));
          const updated = { ...prev, subjectRules: nextRules };
          saveResultSettingsToCache(updated);
          return updated;
        });
        setSelectedBatchRemoveIds([]);
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        setSaveStatus({
          message: `${customSubjects.length}টি কাস্টম বিষয় তালিকা হতে রিমুভ করা হয়েছে।`,
          type: 'success',
        });
        setTimeout(() => setSaveStatus({ message: '', type: null }), 3500);
      },
    });
  };

  // Reset only subject rules to Board Defaults (Safe for iframes)
  const handleResetSubjectRulesOnly = () => {
    setConfirmModal({
      isOpen: true,
      title: 'বোর্ড স্ট্যান্ডার্ড ডিফল্ট রিস্টোর',
      message: 'সকল বিষয়ের CQ, MCQ ও PRA পূর্ণনম্বর এবং পাস নম্বর বোর্ড স্ট্যান্ডার্ড ডিফল্ট মানে রিসেট করতে চান?',
      confirmLabel: 'হ্যাঁ, বোর্ড ডিফল্ট লোড করুন',
      confirmVariant: 'warning',
      onConfirm: () => {
        setSettings((prev) => {
          const updated = { ...prev, subjectRules: DEFAULT_SUBJECT_MARK_RULES };
          saveResultSettingsToCache(updated);
          return updated;
        });
        setSelectedBatchRemoveIds([]);
        setConfirmModal((prev) => ({ ...prev, isOpen: false }));
        setSaveStatus({
          message: 'বিষয়ভিত্তিক নম্বর কাঠামো বোর্ড ডিফল্ট মানে রিসেট করা হয়েছে।',
          type: 'success',
        });
        setTimeout(() => setSaveStatus({ message: '', type: null }), 3000);
      },
    });
  };

  // Filtered subject rules
  const filteredSubjects = useMemo(() => {
    let list = settings.subjectRules || [];
    if (selectedGroupFilter !== 'সকল') {
      if (selectedGroupFilter === 'ব্যবহারিকযুক্ত') {
        list = list.filter((r) => r.hasPractical || r.fullMarks.pra > 0);
      } else if (selectedGroupFilter === 'তত্ত্বীয়') {
        list = list.filter((r) => !r.hasPractical && r.fullMarks.pra === 0);
      } else {
        list = list.filter((r) => r.group === selectedGroupFilter);
      }
    }
    if (subjectSearch.trim()) {
      const q = subjectSearch.toLowerCase().trim();
      list = list.filter(
        (r) =>
          r.subjectName.toLowerCase().includes(q) ||
          (r.note && r.note.toLowerCase().includes(q)) ||
          r.group.toLowerCase().includes(q)
      );
    }
    return list;
  }, [settings.subjectRules, selectedGroupFilter, subjectSearch]);

  // Selected subject for simulator
  const activeTestSubjectRule = useMemo(() => {
    return (
      settings.subjectRules.find((r) => r.id === testSubjectId) ||
      settings.subjectRules[0] ||
      DEFAULT_SUBJECT_MARK_RULES[0]
    );
  }, [settings.subjectRules, testSubjectId]);

  // Calculate test result based on current settings & selected subject
  const calculateTestResult = () => {
    const markNum = parseFloat(testMarks);
    if (isNaN(markNum)) return { grade: 'N/A', gpa: 0, status: 'নম্বর লিখুন', details: [] };

    const cqNum = parseFloat(testCq);
    const mcqNum = parseFloat(testMcq);
    const praNum = parseFloat(testPra);

    const rule = activeTestSubjectRule;
    const evalRes = calculateSubjectGradeAndGPA(
      rule.subjectName,
      testCq,
      testMcq,
      testPra,
      testMarks,
      settings
    );

    return {
      grade: evalRes.grade || 'F',
      gpa: evalRes.gpa,
      status: evalRes.isPass ? 'উত্তীর্ণ (পাস)' : 'অনুত্তীর্ণ (ফেল)',
      details:
        evalRes.failReasons.length > 0
          ? evalRes.failReasons
          : [`প্রাপ্ত মোট নম্বর: ${evalRes.total}`, `GP: ${evalRes.gpa.toFixed(2)}`],
    };
  };

  // Export settings as JSON
  const handleExportJson = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(settings, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute('href', dataStr);
    dlAnchorElem.setAttribute('download', `result_settings_${Date.now()}.json`);
    dlAnchorElem.click();
  };

  // Import settings from JSON
  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileReader = new FileReader();
    if (e.target.files && e.target.files[0]) {
      fileReader.readAsText(e.target.files[0], 'UTF-8');
      fileReader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (parsed.gradingScale && parsed.passMarks) {
            setSettings({
              ...DEFAULT_RESULT_SETTINGS,
              ...parsed,
              subjectRules: Array.isArray(parsed.subjectRules) ? parsed.subjectRules : DEFAULT_SUBJECT_MARK_RULES,
            });
            setSaveStatus({
              message: 'সেটিংস ফাইল সফলভাবে লোড হয়েছে। এখন "সংরক্ষণ করুন" বাটনে চাপুন।',
              type: 'success',
            });
          } else {
            setSaveStatus({
              message: 'অকার্যকর ফাইল ফরম্যাট! সঠিক JSON ফাইল আপলোড করুন।',
              type: 'error',
            });
          }
        } catch (err) {
          setSaveStatus({
            message: 'ফাইল পড়তে ত্রুটি হয়েছে! সঠিক ফাইল ফরম্যাট নির্বাচন করুন।',
            type: 'error',
          });
        }
      };
    }
  };

  const testResult = calculateTestResult();

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Top Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3.5 bg-gradient-to-br from-emerald-600 to-teal-700 rounded-xl text-white shadow-lg shadow-emerald-950/60 ring-1 ring-emerald-400/30">
              <SlidersHorizontal className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl font-bold text-white tracking-tight">রেজাল্ট সেটিংস ও নীতিমালা</h1>
                <span className="text-[11px] bg-emerald-500/20 text-emerald-300 font-semibold px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                  বোর্ড নির্দেশিত সিস্টেম
                </span>
              </div>
              <p className="text-sm text-slate-400 mt-1">
                লেটার গ্রেডিং স্কেল, বিষয়ভিত্তিক CQ, MCQ ও PRA পূর্ণনম্বর এবং পাস নম্বর নির্ধারণ প্যালেট
              </p>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2.5">
            <button
              onClick={handleReset}
              className="px-3.5 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700/80 text-slate-300 border border-slate-700 transition flex items-center gap-2 cursor-pointer"
              title="ডিফল্ট সেটিংস ফিরিয়ে আনুন"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ডিফল্ট রিস্টোর
            </button>

            <button
              onClick={handleExportJson}
              className="px-3 py-2 text-xs font-medium rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
              title="JSON হিসেবে ব্যাকআপ ডাউনলোড করুন"
            >
              <Download className="w-3.5 h-3.5" />
              ব্যাকআপ
            </button>

            <label className="px-3 py-2 text-xs font-medium rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              ইমপোর্ট
              <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
            </label>

            <button
              onClick={handleSave}
              disabled={isSaving}
              className="px-5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-slate-950 transition flex items-center gap-2 shadow-lg shadow-emerald-950/60 disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {isSaving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
            </button>
          </div>
        </div>

        {/* Status notification */}
        {saveStatus.type && (
          <div
            className={`mt-4 p-3.5 rounded-xl border flex items-center gap-3 animate-fadeIn text-sm ${
              saveStatus.type === 'success'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
            }`}
          >
            {saveStatus.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            )}
            <span className="font-medium">{saveStatus.message}</span>
          </div>
        )}
      </div>

      {/* Sub-Tab Navigation Bar */}
      <div className="flex border-b border-slate-800 space-x-1 sm:space-x-2 overflow-x-auto pb-1">
        <button
          onClick={() => setActiveSubTab('grading')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-semibold transition border-b-2 cursor-pointer whitespace-nowrap ${
            activeSubTab === 'grading'
              ? 'bg-slate-900 border-emerald-500 text-emerald-300'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
          }`}
        >
          <GraduationCap className="w-4 h-4" />
          ১. লেটার গ্রেডিং ও বিষয়ভিত্তিক নম্বর প্যালেট
        </button>

        <button
          onClick={() => setActiveSubTab('pass')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-semibold transition border-b-2 cursor-pointer whitespace-nowrap ${
            activeSubTab === 'pass'
              ? 'bg-slate-900 border-emerald-500 text-emerald-300'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          ২. পাস/ফেল সার্বজনীন নীতিমালা
        </button>

        <button
          onClick={() => setActiveSubTab('fourth')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-semibold transition border-b-2 cursor-pointer whitespace-nowrap ${
            activeSubTab === 'fourth'
              ? 'bg-slate-900 border-emerald-500 text-emerald-300'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
          }`}
        >
          <Award className="w-4 h-4" />
          ৩. ৪র্থ বিষয় নীতি
        </button>

        <button
          onClick={() => setActiveSubTab('display')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-semibold transition border-b-2 cursor-pointer whitespace-nowrap ${
            activeSubTab === 'display'
              ? 'bg-slate-900 border-emerald-500 text-emerald-300'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
          }`}
        >
          <FileText className="w-4 h-4" />
          ৪. মার্কশিট ও স্বাক্ষর সেটিংস
        </button>

        <button
          onClick={() => setActiveSubTab('tester')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-t-xl text-sm font-semibold transition border-b-2 cursor-pointer whitespace-nowrap ${
            activeSubTab === 'tester'
              ? 'bg-slate-900 border-emerald-500 text-emerald-300'
              : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
          }`}
        >
          <Calculator className="w-4 h-4" />
          ৫. বিষয়ভিত্তিক টেস্ট সিমুলেটর
        </button>
      </div>

      {/* Sub-Tab 1: Grading Scale & Subject-wise CQ/MCQ/PRA Palette */}
      {activeSubTab === 'grading' && (
        <div className="space-y-8">
          {/* Section Mode Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/70 p-3 rounded-xl border border-slate-800">
            <div className="text-xs text-slate-300 flex items-center gap-2 font-medium">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>প্যালেট প্রদর্শন ভিউ:</span>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-lg border border-slate-800">
              <button
                onClick={() => setGradingViewMode('both')}
                className={`px-3 py-1 text-xs rounded-md font-semibold transition cursor-pointer ${
                  gradingViewMode === 'both' ? 'bg-emerald-600 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                উভয় প্যালেট (গ্রেড + বিষয়ভিত্তিক নম্বর)
              </button>
              <button
                onClick={() => setGradingViewMode('subjects')}
                className={`px-3 py-1 text-xs rounded-md font-semibold transition cursor-pointer ${
                  gradingViewMode === 'subjects' ? 'bg-emerald-600 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                বিষয়ভিত্তিক CQ, MCQ ও PRA প্যালেট
              </button>
              <button
                onClick={() => setGradingViewMode('scale')}
                className={`px-3 py-1 text-xs rounded-md font-semibold transition cursor-pointer ${
                  gradingViewMode === 'scale' ? 'bg-emerald-600 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                লেটার গ্রেডিং স্কেল
              </button>
            </div>
          </div>

          {/* PART 1: Board-prescribed Letter Grading Scale */}
          {(gradingViewMode === 'both' || gradingViewMode === 'scale') && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-emerald-400" />
                    মাধ্যমিক ও উচ্চ মাধ্যমিক শিক্ষা বোর্ড নির্ধারিত লেটার গ্রেডিং স্কেল
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    প্রতিটি গ্রেডের জন্য সর্বনিম্ন ও সর্বোচ্চ নম্বর এবং জিপিএ পয়েন্ট মান নির্ধারণ
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                    GPA Scale: 5.00
                  </span>
                  <button
                    onClick={() => {
                      setSettings((prev) => ({
                        ...prev,
                        gradingScale: FIFTY_MARKS_GRADING_SCALE,
                        passMarks: {
                          ...prev.passMarks,
                          totalPassMark: 17,
                        },
                      }));
                      setSaveStatus({
                        message: '৫০ নম্বরের স্কেল (৪০-৫০: A+, ৩৫-৩৯: A, পাস ১৭) লোড করা হয়েছে!',
                        type: 'success',
                      });
                      setTimeout(() => setSaveStatus({ message: '', type: null }), 3000);
                    }}
                    className="text-xs text-emerald-300 hover:text-white flex items-center gap-1 bg-emerald-950/80 px-2.5 py-1 rounded-lg border border-emerald-700/60 transition cursor-pointer font-semibold shadow-sm"
                    title="৫০ নম্বরের স্কেল লোড করুন (৪০-৫০: A+, ৩৫-৩৯: A, পাস ১৭)"
                  >
                    <Award className="w-3.5 h-3.5 text-emerald-400" />
                    ৫০ নম্বরের স্কেল (পাস ১৭)
                  </button>
                  <button
                    onClick={() => {
                      setSettings((prev) => ({
                        ...prev,
                        gradingScale: HUNDRED_MARKS_GRADING_SCALE,
                        passMarks: {
                          ...prev.passMarks,
                          totalPassMark: 33,
                        },
                      }));
                      setSaveStatus({
                        message: '১০০ নম্বরের বোর্ড স্ট্যান্ডার্ড স্কেল (৮০-১০০: A+, পাস ৩৩) লোড করা হয়েছে!',
                        type: 'success',
                      });
                      setTimeout(() => setSaveStatus({ message: '', type: null }), 3000);
                    }}
                    className="text-xs text-sky-300 hover:text-white flex items-center gap-1 bg-sky-950/80 px-2.5 py-1 rounded-lg border border-sky-700/60 transition cursor-pointer font-semibold shadow-sm"
                    title="১০০ নম্বরের বোর্ড স্ট্যান্ডার্ড স্কেল লোড করুন (৮০-১০০: A+, পাস ৩৩)"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-sky-400" />
                    ১০০ নম্বরের স্কেল (পাস ৩৩)
                  </button>
                  <button
                    onClick={() =>
                      setSettings((prev) => ({
                        ...prev,
                        gradingScale: DEFAULT_GRADING_SCALE,
                        passMarks: {
                          ...prev.passMarks,
                          totalPassMark: 17,
                        },
                      }))
                    }
                    className="text-xs text-slate-400 hover:text-white flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700 transition cursor-pointer"
                    title="ডিফল্ট গ্রেড স্কেল রিসেট"
                  >
                    <RotateCcw className="w-3 h-3" />
                    রিসেট
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-200 border-collapse">
                  <thead>
                    <tr className="bg-slate-800/80 text-slate-300 text-xs uppercase tracking-wider border-b border-slate-700">
                      <th className="p-3.5 font-bold">লেটার গ্রেড</th>
                      <th className="p-3.5 font-bold">নম্বর সীমা (সর্বনিম্ন)</th>
                      <th className="p-3.5 font-bold">নম্বর সীমা (সর্বোচ্চ)</th>
                      <th className="p-3.5 font-bold">গ্রেড পয়েন্ট (GP)</th>
                      <th className="p-3.5 font-bold">বিবরণ / মন্তব্য</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {settings.gradingScale.map((band, idx) => (
                      <tr key={band.grade} className="hover:bg-slate-800/40 transition">
                        <td className="p-3.5 font-bold">
                          <span
                            className={`inline-block px-3 py-1 rounded-md text-sm font-black ${
                              band.grade === 'A+'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : band.grade === 'A'
                                ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                                : band.grade === 'A-'
                                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                                : band.grade === 'B'
                                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                : band.grade === 'C'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : band.grade === 'D'
                                ? 'bg-orange-500/20 text-orange-300 border border-orange-500/30'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {band.grade}
                          </span>
                        </td>
                        <td className="p-3.5">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={band.minMark}
                            onChange={(e) => handleGradeBandChange(idx, 'minMark', e.target.value)}
                            className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono text-center focus:border-emerald-500 focus:outline-none"
                          />
                        </td>
                        <td className="p-3.5">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={band.maxMark}
                            onChange={(e) => handleGradeBandChange(idx, 'maxMark', e.target.value)}
                            className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-white font-mono text-center focus:border-emerald-500 focus:outline-none"
                          />
                        </td>
                        <td className="p-3.5">
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            max="5"
                            value={band.gpa}
                            onChange={(e) => handleGradeBandChange(idx, 'gpa', e.target.value)}
                            className="w-24 bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-emerald-400 font-mono font-bold text-center focus:border-emerald-500 focus:outline-none"
                          />
                        </td>
                        <td className="p-3.5">
                          <input
                            type="text"
                            value={band.description}
                            onChange={(e) => handleGradeBandChange(idx, 'description', e.target.value)}
                            className="w-full min-w-[200px] bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-slate-300 text-xs focus:border-emerald-500 focus:outline-none"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PART 2: Subject-wise CQ, MCQ & PRA Full Marks and Pass Marks Palette (Requested by User) */}
          {(gradingViewMode === 'both' || gradingViewMode === 'subjects') && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-6 relative">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg border border-emerald-500/20">
                      <BookOpen className="w-5 h-5" />
                    </span>
                    <h2 className="text-lg font-bold text-white tracking-tight">
                      মাধ্যমিক ও উচ্চ মাধ্যমিক শিক্ষা বোর্ড নির্ধারিত বিষয়ভিত্তিক CQ, MCQ ও PRA পূর্ণনম্বর এবং পাস নম্বর
                      নির্ধারণ প্যালেট
                    </h2>
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5">
                    প্রতিটি বিষয়ের নাম অনুযায়ী সৃজনশীল (CQ), বহুনির্বাচনী (MCQ) এবং ব্যবহারিক (PRA) অংশের পূর্ণনম্বর ও
                    ন্যূনতম পাস নম্বর নির্ধারণ করুন
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={handleResetSubjectRulesOnly}
                    className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700/90 text-slate-300 border border-slate-700 transition flex items-center gap-1.5 cursor-pointer"
                    title="বোর্ড স্ট্যান্ডার্ডে সকল বিষয় রিস্টোর করুন"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                    বোর্ড ডিফল্ট লোড
                  </button>

                  <button
                    onClick={() => {
                      setIsAddingSubject(!isAddingSubject);
                      if (isRemovingSubject) setIsRemovingSubject(false);
                    }}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-md cursor-pointer ${
                      isAddingSubject
                        ? 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-300'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-slate-950 shadow-emerald-950/40'
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    নতুন বিষয় যুক্ত করুন
                  </button>

                  <button
                    onClick={() => {
                      setIsRemovingSubject(!isRemovingSubject);
                      if (isAddingSubject) setIsAddingSubject(false);
                    }}
                    className={`px-3.5 py-1.5 text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-md cursor-pointer ${
                      isRemovingSubject
                        ? 'bg-rose-600 text-white shadow-rose-950/60 ring-2 ring-rose-400'
                        : 'bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-700/60 shadow-rose-950/40'
                    }`}
                    title="তালিকা হতে কোনো বিষয় রিমুভ / মুছে ফেলুন"
                  >
                    <Trash2 className="w-4 h-4 text-rose-300" />
                    রিমুভ করুন
                    {selectedBatchRemoveIds.length > 0 && (
                      <span className="ml-1 px-1.5 py-0.2 bg-rose-500 text-white text-[10px] rounded-full font-mono font-bold">
                        {selectedBatchRemoveIds.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {/* Board Reference Callout */}
              <div className="p-4 bg-slate-950/80 rounded-xl border border-slate-800/80 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-900/70 rounded-lg border border-slate-800">
                  <div className="font-bold text-emerald-400 flex items-center gap-1.5 mb-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    তত্ত্বীয় বিষয় (১০০ নম্বর)
                  </div>
                  <div className="text-slate-300">
                    CQ: ৭০ (পাস ২৩) + MCQ: ৩০ (পাস ১০)
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">যেমন: বাংলা, পৌরনীতি, অর্থনীতি, হিসাববিজ্ঞান</div>
                </div>

                <div className="p-3 bg-slate-900/70 rounded-lg border border-slate-800">
                  <div className="font-bold text-teal-400 flex items-center gap-1.5 mb-1">
                    <span className="w-2 h-2 rounded-full bg-teal-400" />
                    ব্যবহারিকযুক্ত বিষয় (১০০ নম্বর)
                  </div>
                  <div className="text-slate-300">
                    CQ: ৫০ (পাস ১৭) + MCQ: ২৫ (পাস ৮) + PRA: ২৫ (পাস ৮)
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">যেমন: পদার্থবিজ্ঞান, রসায়ন, জীববিজ্ঞান, ICT, কৃষিশিক্ষা</div>
                </div>

                <div className="p-3 bg-slate-900/70 rounded-lg border border-slate-800">
                  <div className="font-bold text-cyan-400 flex items-center gap-1.5 mb-1">
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                    ইংরেজি / লিখিত বিষয় (১০০ নম্বর)
                  </div>
                  <div className="text-slate-300">
                    CQ/লিখিত: ১০০ (পাস ৩৩) | MCQ: ০ | PRA: ০
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">যেমন: ইংরেজি ১ম পত্র, ইংরেজি ২য় পত্র</div>
                </div>
              </div>

              {/* Add New Subject Drawer/Form */}
              {isAddingSubject && (
                <div className="p-5 bg-slate-950 border-2 border-emerald-500/40 rounded-xl space-y-4 animate-fadeIn">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                      <Plus className="w-4 h-4" />
                      নতুন বিষয়ের নম্বর বণ্টন যোগ করুন
                    </h3>
                    <button
                      onClick={() => setIsAddingSubject(false)}
                      className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800"
                    >
                      বাতিল
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="md:col-span-2">
                      <label className="text-xs font-semibold text-slate-300 block mb-1">বিষয়ের নাম</label>
                      <input
                        type="text"
                        value={newSubName}
                        onChange={(e) => setNewSubName(e.target.value)}
                        placeholder="যেমন: সমাজবিজ্ঞান ১ম পত্র"
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">শাখা / বিভাগ</label>
                      <select
                        value={newSubGroup}
                        onChange={(e) => setNewSubGroup(e.target.value as any)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 focus:outline-none"
                      >
                        <option value="আবশ্যিক">আবশ্যিক</option>
                        <option value="বিজ্ঞান">বিজ্ঞান</option>
                        <option value="মানবিক">মানবিক</option>
                        <option value="ব্যবসায় শিক্ষা">ব্যবসায় শিক্ষা</option>
                        <option value="ঐচ্ছিক">ঐচ্ছিক</option>
                        <option value="অন্যান্য">অন্যান্য</option>
                      </select>
                    </div>

                    <div className="flex items-end">
                      <div className="flex gap-2 w-full">
                        <button
                          type="button"
                          onClick={() => {
                            setNewCqFull(70);
                            setNewCqPass(23);
                            setNewMcqFull(30);
                            setNewMcqPass(10);
                            setNewPraFull(0);
                            setNewPraPass(0);
                          }}
                          className="flex-1 py-2 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-200 border border-slate-700"
                        >
                          ৭০+৩০ প্রিসেট
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNewCqFull(50);
                            setNewCqPass(17);
                            setNewMcqFull(25);
                            setNewMcqPass(8);
                            setNewPraFull(25);
                            setNewPraPass(8);
                          }}
                          className="flex-1 py-2 text-[11px] font-semibold bg-emerald-950 hover:bg-emerald-900/80 rounded-lg text-emerald-300 border border-emerald-700/50"
                        >
                          ৫০+২৫+২৫ প্রিসেট
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Component Full & Pass Inputs */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-2 border-t border-slate-800/80">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">CQ পূর্ণনম্বর</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={newCqFull}
                        onChange={(e) => setNewCqFull(Number(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-center font-mono text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-emerald-400 block mb-1">CQ পাস নম্বর</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={newCqPass}
                        onChange={(e) => setNewCqPass(Number(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-emerald-500/40 rounded-lg px-2.5 py-1.5 text-center font-mono text-emerald-300 font-bold text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">MCQ পূর্ণনম্বর</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={newMcqFull}
                        onChange={(e) => setNewMcqFull(Number(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-center font-mono text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-emerald-400 block mb-1">MCQ পাস নম্বর</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={newMcqPass}
                        onChange={(e) => setNewMcqPass(Number(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-emerald-500/40 rounded-lg px-2.5 py-1.5 text-center font-mono text-emerald-300 font-bold text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">PRA পূর্ণনম্বর</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={newPraFull}
                        onChange={(e) => setNewPraFull(Number(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-center font-mono text-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-emerald-400 block mb-1">PRA পাস নম্বর</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={newPraPass}
                        onChange={(e) => setNewPraPass(Number(e.target.value) || 0)}
                        className="w-full bg-slate-900 border border-emerald-500/40 rounded-lg px-2.5 py-1.5 text-center font-mono text-emerald-300 font-bold text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="text-xs text-slate-400 font-mono">
                      মোট পূর্ণনম্বর:{' '}
                      <span className="font-bold text-white">{newCqFull + newMcqFull + newPraFull}</span> | মোট পাস
                      নম্বর:{' '}
                      <span className="font-bold text-emerald-400">{newCqPass + newMcqPass + newPraPass}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddNewSubject}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs rounded-xl transition cursor-pointer"
                    >
                      তালিকায় যুক্ত করুন
                    </button>
                  </div>
                </div>
              )}

              {/* Remove Subject Drawer/Form */}
              {isRemovingSubject && (
                <div className="p-5 bg-slate-950 border-2 border-rose-500/50 rounded-xl space-y-4 animate-fadeIn">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 bg-rose-500/20 text-rose-400 rounded-lg border border-rose-500/30">
                        <Trash2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-rose-200">বিষয় রিমুভ / মুছে ফেলার প্যানেল</h3>
                        <p className="text-[11px] text-slate-400">
                          নিচের ড্রপডাউন থেকে নির্বাচন করে অথবা নিচের তালিকায় চেকমার্ক দিয়ে এক বা একাধিক বিষয় রিমুভ করুন
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setIsRemovingSubject(false)}
                      className="self-end sm:self-auto text-xs text-slate-400 hover:text-white px-2.5 py-1 rounded bg-slate-800 border border-slate-700 transition cursor-pointer"
                    >
                      প্যানেল বন্ধ করুন
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                    <div className="md:col-span-2">
                      <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                        রিমুভ করার জন্য বিষয় নির্বাচন করুন:
                      </label>
                      <select
                        value={selectedSubjectToRemoveId}
                        onChange={(e) => setSelectedSubjectToRemoveId(e.target.value)}
                        className="w-full bg-slate-900 border border-rose-500/40 rounded-lg px-3 py-2 text-white text-xs focus:border-rose-400 focus:outline-none"
                      >
                        <option value="">-- যে বিষয়টি রিমুভ করতে চান তা ড্রপডাউন থেকে বেছে নিন --</option>
                        {settings.subjectRules.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.subjectName} ({r.group}) — CQ: {r.fullMarks.cq}, MCQ: {r.fullMarks.mcq}, PRA: {r.fullMarks.pra} (মোট: {r.fullMarks.total})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!selectedSubjectToRemoveId) {
                            alert('অনুগ্রহ করে ড্রপডাউন থেকে একটি বিষয় নির্বাচন করুন!');
                            return;
                          }
                          handleRemoveSubjectById(selectedSubjectToRemoveId);
                        }}
                        disabled={!selectedSubjectToRemoveId}
                        className="w-full py-2 px-4 bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold text-xs rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed shadow-md shadow-rose-950/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        এই বিষয়টি রিমুভ করুন
                      </button>
                    </div>
                  </div>

                  {/* Batch remove actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-800 text-xs">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSelectAllFiltered}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded border border-slate-700 text-[11px] cursor-pointer"
                      >
                        {filteredSubjects.length > 0 && filteredSubjects.every((s) => selectedBatchRemoveIds.includes(s.id))
                          ? 'সব আনসিলেক্ট করুন'
                          : 'বর্তমান তালিকার সব নির্বাচন করুন'}
                      </button>

                      {selectedBatchRemoveIds.length > 0 && (
                        <span className="text-rose-300 text-[11px] font-mono font-medium">
                          ({selectedBatchRemoveIds.length} টি বিষয় সিলেক্টেড)
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedBatchRemoveIds.length > 0 && (
                        <button
                          type="button"
                          onClick={handleBatchRemoveSubjects}
                          className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded text-xs transition flex items-center gap-1.5 cursor-pointer shadow-md shadow-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          চিহ্নিত {selectedBatchRemoveIds.length} টি বিষয় রিমুভ করুন
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleRemoveAllCustomSubjects}
                        className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 rounded border border-slate-700 text-[11px] cursor-pointer"
                      >
                        শুধুমাত্র কাস্টম বিষয়সমূহ রিমুভ করুন
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Filters & Search Toolbar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                {/* Search Bar */}
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={subjectSearch}
                    onChange={(e) => setSubjectSearch(e.target.value)}
                    placeholder="বিষয়ের নাম বা কি-ওয়ার্ড দিয়ে খুঁজুন..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                  {subjectSearch && (
                    <button
                      onClick={() => setSubjectSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Group Filter Tabs */}
                <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
                  {['সকল', 'আবশ্যিক', 'বিজ্ঞান', 'মানবিক', 'ব্যবসায় শিক্ষা', 'ব্যবহারিকযুক্ত', 'তত্ত্বীয়'].map((grp) => (
                    <button
                      key={grp}
                      onClick={() => setSelectedGroupFilter(grp)}
                      className={`px-3 py-1.5 text-xs rounded-lg font-medium transition whitespace-nowrap cursor-pointer ${
                        selectedGroupFilter === grp
                          ? 'bg-emerald-600 text-slate-950 font-bold'
                          : 'bg-slate-800/70 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subject CQ/MCQ/PRA Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs text-slate-200 border-collapse min-w-[950px]">
                  <thead>
                    <tr className="bg-slate-800/90 text-slate-300 uppercase tracking-wider border-b border-slate-700 text-[11px]">
                      {isRemovingSubject && (
                        <th className="p-3 w-10 text-center">
                          <input
                            type="checkbox"
                            checked={
                              filteredSubjects.length > 0 &&
                              filteredSubjects.every((s) => selectedBatchRemoveIds.includes(s.id))
                            }
                            onChange={handleSelectAllFiltered}
                            className="w-4 h-4 text-rose-500 rounded border-slate-700 bg-slate-900 focus:ring-rose-500 cursor-pointer"
                            title="সকল বিষয় নির্বাচন / বাতিল করুন"
                          />
                        </th>
                      )}
                      <th className="p-3 w-12 text-center">ক্রম</th>
                      <th className="p-3 min-w-[190px]">প্রতিটি বিষয়ের নাম</th>
                      <th className="p-3 text-center">গ্রুপ / ধরণ</th>
                      <th className="p-3 text-center bg-slate-800/50">
                        <span className="text-emerald-300 font-bold">CQ পূর্ণ</span> /{' '}
                        <span className="text-amber-300 font-bold">পাস</span>
                      </th>
                      <th className="p-3 text-center bg-slate-800/30">
                        <span className="text-emerald-300 font-bold">MCQ পূর্ণ</span> /{' '}
                        <span className="text-amber-300 font-bold">পাস</span>
                      </th>
                      <th className="p-3 text-center bg-slate-800/50">
                        <span className="text-emerald-300 font-bold">PRA পূর্ণ</span> /{' '}
                        <span className="text-amber-300 font-bold">পাস</span>
                      </th>
                      <th className="p-3 text-center">
                        <span className="text-white font-bold">মোট পূর্ণ</span> /{' '}
                        <span className="text-emerald-400 font-bold">পাস</span>
                      </th>
                      <th className="p-3 text-center min-w-[170px]">কুইক প্রিসেট ও অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 bg-slate-950/40">
                    {filteredSubjects.map((rule, idx) => {
                      const isPractical = rule.hasPractical || rule.fullMarks.pra > 0;
                      const isSelected = selectedBatchRemoveIds.includes(rule.id);
                      return (
                        <tr
                          key={rule.id}
                          className={`transition ${
                            isSelected
                              ? 'bg-rose-950/30 hover:bg-rose-950/50'
                              : 'hover:bg-slate-800/50'
                          }`}
                        >
                          {isRemovingSubject && (
                            <td className="p-3 text-center">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSubjectSelection(rule.id)}
                                className="w-4 h-4 text-rose-500 rounded border-slate-700 bg-slate-900 focus:ring-rose-500 cursor-pointer"
                              />
                            </td>
                          )}
                          <td className="p-3 text-center text-slate-500 font-mono text-[11px]">{idx + 1}</td>

                          {/* Subject Name */}
                          <td className="p-3">
                            <input
                              type="text"
                              value={rule.subjectName}
                              onChange={(e) => {
                                const newName = e.target.value;
                                setSettings((prev) => ({
                                  ...prev,
                                  subjectRules: prev.subjectRules.map((r) =>
                                    r.id === rule.id ? { ...r, subjectName: newName } : r
                                  ),
                                }));
                              }}
                              className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-white font-medium text-xs focus:border-emerald-500 focus:outline-none"
                            />
                            {rule.note && <div className="text-[10px] text-slate-500 mt-1 truncate">{rule.note}</div>}
                          </td>

                          {/* Group & Type Badge */}
                          <td className="p-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                  rule.group === 'আবশ্যিক'
                                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                    : rule.group === 'বিজ্ঞান'
                                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                    : rule.group === 'মানবিক'
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                    : rule.group === 'ব্যবসায় শিক্ষা'
                                    ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                                    : 'bg-slate-700/50 text-slate-300'
                                }`}
                              >
                                {rule.group}
                              </span>
                              <span
                                className={`text-[10px] font-medium ${
                                  isPractical ? 'text-emerald-400' : 'text-slate-500'
                                }`}
                              >
                                {isPractical ? 'ব্যবহারিকযুক্ত' : 'তত্ত্বীয়'}
                              </span>
                            </div>
                          </td>

                          {/* CQ: Full / Pass */}
                          <td className="p-3 text-center bg-slate-900/40">
                            <div className="flex items-center justify-center gap-1">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={rule.fullMarks.cq}
                                onChange={(e) =>
                                  handleSubjectRuleChange(rule.id, 'cq', 'fullMarks', Number(e.target.value))
                                }
                                className="w-14 bg-slate-950 border border-slate-700 rounded-lg px-1.5 py-1 text-center font-mono text-white text-xs focus:border-emerald-500 focus:outline-none"
                                title="CQ এর পূর্ণনম্বর"
                              />
                              <span className="text-slate-600 font-bold">/</span>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={rule.passMarks.cq}
                                onChange={(e) =>
                                  handleSubjectRuleChange(rule.id, 'cq', 'passMarks', Number(e.target.value))
                                }
                                className="w-14 bg-slate-950 border border-amber-500/40 rounded-lg px-1.5 py-1 text-center font-mono font-bold text-amber-300 text-xs focus:border-amber-400 focus:outline-none"
                                title="CQ এর পাশ নম্বর"
                              />
                            </div>
                          </td>

                          {/* MCQ: Full / Pass */}
                          <td className="p-3 text-center bg-slate-900/20">
                            <div className="flex items-center justify-center gap-1">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={rule.fullMarks.mcq}
                                onChange={(e) =>
                                  handleSubjectRuleChange(rule.id, 'mcq', 'fullMarks', Number(e.target.value))
                                }
                                className="w-14 bg-slate-950 border border-slate-700 rounded-lg px-1.5 py-1 text-center font-mono text-white text-xs focus:border-emerald-500 focus:outline-none"
                                title="MCQ এর পূর্ণনম্বর"
                              />
                              <span className="text-slate-600 font-bold">/</span>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={rule.passMarks.mcq}
                                onChange={(e) =>
                                  handleSubjectRuleChange(rule.id, 'mcq', 'passMarks', Number(e.target.value))
                                }
                                className="w-14 bg-slate-950 border border-amber-500/40 rounded-lg px-1.5 py-1 text-center font-mono font-bold text-amber-300 text-xs focus:border-amber-400 focus:outline-none"
                                title="MCQ এর পাশ নম্বর"
                              />
                            </div>
                          </td>

                          {/* PRA: Full / Pass */}
                          <td className="p-3 text-center bg-slate-900/40">
                            <div className="flex items-center justify-center gap-1">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={rule.fullMarks.pra}
                                onChange={(e) =>
                                  handleSubjectRuleChange(rule.id, 'pra', 'fullMarks', Number(e.target.value))
                                }
                                className={`w-14 bg-slate-950 border rounded-lg px-1.5 py-1 text-center font-mono text-xs focus:outline-none ${
                                  rule.fullMarks.pra > 0
                                    ? 'border-emerald-500/50 text-white'
                                    : 'border-slate-800 text-slate-600'
                                }`}
                                title="PRA (ব্যবহারিক) এর পূর্ণনম্বর"
                              />
                              <span className="text-slate-600 font-bold">/</span>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={rule.passMarks.pra}
                                onChange={(e) =>
                                  handleSubjectRuleChange(rule.id, 'pra', 'passMarks', Number(e.target.value))
                                }
                                className={`w-14 bg-slate-950 border rounded-lg px-1.5 py-1 text-center font-mono font-bold text-xs focus:outline-none ${
                                  rule.fullMarks.pra > 0
                                    ? 'border-amber-500/40 text-amber-300'
                                    : 'border-slate-800 text-slate-600'
                                }`}
                                title="PRA (ব্যবহারিক) এর পাশ নম্বর"
                              />
                            </div>
                          </td>

                          {/* Total Full / Total Pass */}
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1 font-mono">
                              <span className="font-bold text-white text-xs px-2 py-0.5 bg-slate-900 rounded border border-slate-700">
                                {rule.fullMarks.total}
                              </span>
                              <span className="text-slate-600">/</span>
                              <span className="font-bold text-emerald-400 text-xs px-2 py-0.5 bg-emerald-950/60 rounded border border-emerald-500/30">
                                {rule.passMarks.total}
                              </span>
                            </div>
                          </td>

                          {/* Actions & Quick Preset Buttons */}
                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => applyPresetToRule(rule.id, 'theory')}
                                className="px-2 py-1 text-[10px] font-semibold rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                                title="তত্ত্বীয় ৭০+৩০ (পাস ২৩/১০) প্রিসেট প্রয়োগ"
                              >
                                ৭০+৩০
                              </button>
                              <button
                                type="button"
                                onClick={() => applyPresetToRule(rule.id, 'practical')}
                                className="px-2 py-1 text-[10px] font-semibold rounded bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border border-emerald-700/50 cursor-pointer"
                                title="ব্যবহারিক ৫০+২৫+২৫ (পাস ১৭/৮/৮) প্রিসেট প্রয়োগ"
                              >
                                ৫০+২৫+২৫
                              </button>
                              <button
                                type="button"
                                onClick={() => applyPresetToRule(rule.id, 'english')}
                                className="px-2 py-1 text-[10px] font-semibold rounded bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700/50 cursor-pointer"
                                title="লিখিত ১০০ (পাস ৩৩) প্রিসেট প্রয়োগ"
                              >
                                ১০০ লিখিত
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveSubjectById(rule.id, rule.subjectName)}
                                className="px-2 py-1 text-[10px] font-bold rounded bg-rose-950/80 hover:bg-rose-900 text-rose-300 border border-rose-700/60 transition flex items-center gap-1 cursor-pointer"
                                title={`"${rule.subjectName}" বিষয় তালিকা হতে রিমুভ করুন`}
                              >
                                <Trash2 className="w-3 h-3 text-rose-400" />
                                রিমুভ
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Table Footer Summary & Notes */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400 pt-2 border-t border-slate-800">
                <div className="flex items-center gap-3">
                  <span>
                    মোট বিষয় তালিকাভুক্ত:{' '}
                    <strong className="text-white font-mono">{settings.subjectRules.length}</strong> টি
                  </span>
                  <span>•</span>
                  <span>
                    ব্যবহারিকযুক্ত বিষয়:{' '}
                    <strong className="text-emerald-400 font-mono">
                      {settings.subjectRules.filter((r) => r.hasPractical || r.fullMarks.pra > 0).length}
                    </strong>{' '}
                    টি
                  </span>
                </div>
                <div className="flex items-center gap-2 text-emerald-300/80">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>পরিবর্তন সম্পন্ন হলে উপরে ডানে "সংরক্ষণ করুন" বাটনে চাপুন</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-Tab 2: Universal Pass Rules */}
      {activeSubTab === 'pass' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg space-y-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              পাস/ফেল সার্বজনীন নম্বর ও কম্পোনেন্ট নীতিমালা
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              যেকোনো বিষয়ের জন্য সার্বজনীন ফলব্যাক পাস নম্বর এবং পৃথকভাবে পাসের শর্ত নিয়ন্ত্রণ
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Box: Pass Thresholds */}
            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 space-y-4">
              <h3 className="text-sm font-bold text-slate-200 border-b border-slate-800 pb-2">
                সার্বজনীন ফলব্যাক পাস নম্বর সীমা
              </h3>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block">মোট পাস নম্বর (১০০ তে)</label>
                    <span className="text-[11px] text-slate-500">বোর্ড স্ট্যান্ডার্ড: ৩৩ নম্বর</span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={settings.passMarks.totalPassMark}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        passMarks: { ...prev.passMarks, totalPassMark: Number(e.target.value) },
                      }))
                    }
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-center font-mono font-bold text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block">CQ ন্যূনতম পাস নম্বর</label>
                    <span className="text-[11px] text-slate-500">৭০ নম্বরের পরীক্ষায় ২৩ (বা ৫০ এ ১৭)</span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="70"
                    value={settings.passMarks.cqMinMark}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        passMarks: { ...prev.passMarks, cqMinMark: Number(e.target.value) },
                      }))
                    }
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-center font-mono font-bold text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block">MCQ ন্যূনতম পাস নম্বর</label>
                    <span className="text-[11px] text-slate-500">৩০ নম্বরের পরীক্ষায় ১০ (বা ২৫ এ ৮)</span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="30"
                    value={settings.passMarks.mcqMinMark}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        passMarks: { ...prev.passMarks, mcqMinMark: Number(e.target.value) },
                      }))
                    }
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-center font-mono font-bold text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block">ব্যবহারিক (PRA) পাস নম্বর</label>
                    <span className="text-[11px] text-slate-500">২৫ নম্বরের পরীক্ষায় ন্যূনতম ৮</span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="25"
                    value={settings.passMarks.praMinMark}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        passMarks: { ...prev.passMarks, praMinMark: Number(e.target.value) },
                      }))
                    }
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-center font-mono font-bold text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Right Box: Pass Policy Toggles */}
            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 space-y-4">
              <h3 className="text-sm font-bold text-slate-200 border-b border-slate-800 pb-2">
                পাস শর্ত ও অগ্রাধিকার নীতি
              </h3>

              <div className="space-y-4 pt-2">
                <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg hover:bg-slate-900 transition border border-transparent hover:border-slate-800">
                  <input
                    type="checkbox"
                    checked={settings.passMarks.useSubjectSpecificRules}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        passMarks: { ...prev.passMarks, useSubjectSpecificRules: e.target.checked },
                      }))
                    }
                    className="mt-1 w-4 h-4 text-emerald-500 rounded border-slate-700 bg-slate-900 focus:ring-emerald-500"
                  />
                  <div>
                    <div className="text-xs font-bold text-white">
                      ১ম ট্যাবের বিষয়ভিত্তিক নির্ধারিত CQ/MCQ/PRA পাস নম্বর কার্যকর থাকবে (প্রস্তাবিত)
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      সক্রিয় থাকলে প্রতিটি বিষয়ের জন্য প্রথম ট্যাবের প্যালেটে নির্ধারিত নির্দিষ্ট CQ, MCQ ও PRA পাস
                      নম্বর প্রয়োগ করা হবে।
                    </div>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg hover:bg-slate-900 transition border border-transparent hover:border-slate-800">
                  <input
                    type="checkbox"
                    checked={settings.passMarks.requireIndividualPass}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        passMarks: { ...prev.passMarks, requireIndividualPass: e.target.checked },
                      }))
                    }
                    className="mt-1 w-4 h-4 text-emerald-500 rounded border-slate-700 bg-slate-900 focus:ring-emerald-500"
                  />
                  <div>
                    <div className="text-xs font-bold text-white">
                      CQ, MCQ এবং ব্যবহারিক অংশে পৃথকভাবে পাস আবশ্যক
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      বাংলাদেশ শিক্ষাবোর্ডের নির্দেশ অনুযায়ী CQ, MCQ এবং ব্যবহারিক (PRA) কোনো একটিতে নির্ধারিত পাসের কম
                      পেলে সামগ্রিকভাবে উক্ত বিষয়ে অনুত্তীর্ণ (F গ্রেড) গণ্য হবে।
                    </div>
                  </div>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 3: 4th Subject Rules */}
      {activeSubTab === 'fourth' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg space-y-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-400" />
              ৪র্থ বা ঐচ্ছিক বিষয় (Optional Subject) হিসাব নীতিমালা
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              ৪র্থ বিষয়ের প্রাপ্ত পয়েন্ট কীভাবে মূল জিপিএ তে সমন্বিত হবে তার নিয়মাবলী
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 space-y-4">
              <h3 className="text-sm font-bold text-slate-200 border-b border-slate-800 pb-2">
                গ্রেড পয়েন্ট বোনাস থ্রেশহোল্ড
              </h3>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block">বোনাস পয়েন্ট কাটঅফ (Threshold)</label>
                    <span className="text-[11px] text-slate-500">বোর্ড নীতি: ২.০ পয়েন্টের অতিরিক্ত যোগ হবে</span>
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="5"
                    value={settings.fourthSubject.bonusThreshold}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        fourthSubject: { ...prev.fourthSubject, bonusThreshold: Number(e.target.value) },
                      }))
                    }
                    className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-center font-mono font-bold text-emerald-400 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-xs text-emerald-300 space-y-1">
                  <div className="font-bold">হিসাবের উদাহরণ:</div>
                  <div>• ৪র্থ বিষয়ে GP 5.00 পেলে যোগ হবে: 5.00 - 2.00 = +3.00 পয়েন্ট</div>
                  <div>• ৪র্থ বিষয়ে GP 4.00 পেলে যোগ হবে: 4.00 - 2.00 = +2.00 পয়েন্ট</div>
                  <div>• ৪র্থ বিষয়ে GP 3.00 পেলে যোগ হবে: 3.00 - 2.00 = +1.00 পয়েন্ট</div>
                  <div>• ৪র্থ বিষয়ে GP 2.00 বা কম পেলে: কোনো অতিরিক্ত পয়েন্ট যোগ হবে না (০.০০)</div>
                </div>
              </div>
            </div>

            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 space-y-4">
              <h3 className="text-sm font-bold text-slate-200 border-b border-slate-800 pb-2">
                ৪র্থ বিষয়ে অনুত্তীর্ণ হওয়ার প্রভাব
              </h3>

              <div className="space-y-4 pt-2">
                <label className="flex items-start gap-3 cursor-pointer p-3 rounded-lg hover:bg-slate-900 transition border border-transparent hover:border-slate-800">
                  <input
                    type="checkbox"
                    checked={settings.fourthSubject.failsWholeExamIfFail}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        fourthSubject: { ...prev.fourthSubject, failsWholeExamIfFail: e.target.checked },
                      }))
                    }
                    className="mt-1 w-4 h-4 text-emerald-500 rounded border-slate-700 bg-slate-900 focus:ring-emerald-500"
                  />
                  <div>
                    <div className="text-xs font-bold text-white">
                      ৪র্থ বিষয়ে ফেল করলে সামগ্রিক ফলাফল অকৃতকার্য (F) হিসেবে গণ্য হবে
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      (ডিফল্ট: আনচেকড / বন্ধ। বাংলাদেশ শিক্ষা বোর্ডের নিয়মানুযায়ী ৪র্থ বিষয়ে অকৃতকার্য হলেও মূল
                      ফলাফলে ফেল ধরা হয় না, শুধুমাত্র কোনো অতিরিক্ত পয়েন্ট যোগ হয় না।)
                    </div>
                  </div>
                </label>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 4: Marksheet & Signatures */}
      {activeSubTab === 'display' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg space-y-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-400" />
              মার্কশিট ও রিপোর্ট কার্ড স্বাক্ষর ও লেবেল সেটিংস
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              মেক রেজাল্ট মার্কশিট ও ফলাফল শিটে প্রদর্শিত সিল, স্বাক্ষরকারী ও পরীক্ষার ডিফল্ট মান
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 space-y-4">
              <h3 className="text-sm font-bold text-slate-200 border-b border-slate-800 pb-2">
                স্বাক্ষরকারী কর্মকর্তাদের পদবী
              </h3>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">প্রতিষ্ঠান প্রধানের পদবী</label>
                  <input
                    type="text"
                    value={settings.examDefaults.headOfInstituteTitle}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        examDefaults: { ...prev.examDefaults, headOfInstituteTitle: e.target.value },
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 focus:outline-none"
                    placeholder="অধ্যক্ষ / ভারপ্রাপ্ত অধ্যক্ষ"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">
                    পরীক্ষা নিয়ন্ত্রক / আহ্বায়কের পদবী
                  </label>
                  <input
                    type="text"
                    value={settings.examDefaults.examControllerTitle}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        examDefaults: { ...prev.examDefaults, examControllerTitle: e.target.value },
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 focus:outline-none"
                    placeholder="পরীক্ষা আহ্বায়ক"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">ফলাফল প্রস্তুতকারকের পদবী</label>
                  <input
                    type="text"
                    value={settings.examDefaults.tabulatorTitle}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        examDefaults: { ...prev.examDefaults, tabulatorTitle: e.target.value },
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 focus:outline-none"
                    placeholder="ফলাফল প্রস্তুতকারক"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 space-y-4">
              <h3 className="text-sm font-bold text-slate-200 border-b border-slate-800 pb-2">
                ডিফল্ট ফিল্টার ও মন্তব্য
              </h3>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">ডিফল্ট পরীক্ষার নাম</label>
                    <input
                      type="text"
                      value={settings.examDefaults.defaultExam}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          examDefaults: { ...prev.examDefaults, defaultExam: e.target.value },
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-300 block mb-1">ডিফল্ট শিক্ষাবর্ষ</label>
                    <input
                      type="text"
                      value={settings.examDefaults.defaultSession}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          examDefaults: { ...prev.examDefaults, defaultSession: e.target.value },
                        }))
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">ফলাফল প্রকাশের তারিখ</label>
                  <input
                    type="text"
                    value={settings.examDefaults.publishDate}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        examDefaults: { ...prev.examDefaults, publishDate: e.target.value },
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 focus:outline-none"
                    placeholder="যেমন: ১২/১০/২০২৬"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1">মার্কশিটের পাদটীকা / মন্তব্য</label>
                  <textarea
                    rows={2}
                    value={settings.examDefaults.remarksNote}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        examDefaults: { ...prev.examDefaults, remarksNote: e.target.value },
                      }))
                    }
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 focus:outline-none resize-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 5: Tester Simulator */}
      {activeSubTab === 'tester' && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg space-y-6">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Calculator className="w-5 h-5 text-emerald-400" />
              লাইভ বিষয়ভিত্তিক গ্রেড ও পাস/ফেল সিমুলেটর (Simulator)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              যেকোনো বিষয়ের CQ, MCQ ও ব্যবহারিক নম্বর লিখে ফলাফল, গ্রেড ও জিপিএ তাৎক্ষণিকভাবে যাচাই করুন
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <h3 className="text-sm font-bold text-slate-200">বিষয় নির্বাচন ও নম্বর ইনপুট</h3>
                <span className="text-[11px] text-emerald-400 font-medium">
                  {activeTestSubjectRule.hasPractical ? 'ব্যবহারিকযুক্ত' : 'তত্ত্বীয়'}
                </span>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">যাচাইয়ের জন্য বিষয় বেছে নিন</label>
                <select
                  value={testSubjectId}
                  onChange={(e) => {
                    setTestSubjectId(e.target.value);
                    const selected = settings.subjectRules.find((r) => r.id === e.target.value);
                    if (selected) {
                      // Set default good sample marks
                      setTestCq(String(Math.round(selected.fullMarks.cq * 0.75)));
                      setTestMcq(String(Math.round(selected.fullMarks.mcq * 0.75)));
                      setTestPra(String(Math.round(selected.fullMarks.pra * 0.75)));
                      setTestMarks(
                        String(
                          Math.round(selected.fullMarks.cq * 0.75) +
                            Math.round(selected.fullMarks.mcq * 0.75) +
                            Math.round(selected.fullMarks.pra * 0.75)
                        )
                      );
                    }
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white text-xs focus:border-emerald-500 focus:outline-none"
                >
                  {settings.subjectRules.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.subjectName} ({r.group}) - পূর্ণ: {r.fullMarks.total} (CQ:{r.fullMarks.cq}, MCQ:
                      {r.fullMarks.mcq}, PRA:{r.fullMarks.pra})
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-slate-900/60 rounded-lg border border-slate-800 text-xs space-y-1">
                <div className="text-slate-300 font-semibold">নির্বাচিত বিষয়ের বোর্ড পাস নম্বর কাঠামো:</div>
                <div className="text-slate-400 grid grid-cols-3 gap-2 pt-1 font-mono">
                  <div>
                    CQ পাস:{' '}
                    <span className="text-amber-400 font-bold">
                      {activeTestSubjectRule.passMarks.cq} / {activeTestSubjectRule.fullMarks.cq}
                    </span>
                  </div>
                  <div>
                    MCQ পাস:{' '}
                    <span className="text-amber-400 font-bold">
                      {activeTestSubjectRule.passMarks.mcq} / {activeTestSubjectRule.fullMarks.mcq}
                    </span>
                  </div>
                  <div>
                    PRA পাস:{' '}
                    <span className="text-amber-400 font-bold">
                      {activeTestSubjectRule.passMarks.pra} / {activeTestSubjectRule.fullMarks.pra}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-xs font-medium text-slate-400 block mb-1">
                    CQ প্রাপ্ত নম্বর (পূর্ণ: {activeTestSubjectRule.fullMarks.cq})
                  </label>
                  <input
                    type="number"
                    value={testCq}
                    onChange={(e) => {
                      const v = e.target.value;
                      setTestCq(v);
                      const t =
                        (parseFloat(v) || 0) + (parseFloat(testMcq) || 0) + (parseFloat(testPra) || 0);
                      setTestMarks(String(t));
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-400 block mb-1">
                    MCQ প্রাপ্ত নম্বর (পূর্ণ: {activeTestSubjectRule.fullMarks.mcq})
                  </label>
                  <input
                    type="number"
                    value={testMcq}
                    onChange={(e) => {
                      const v = e.target.value;
                      setTestMcq(v);
                      const t =
                        (parseFloat(testCq) || 0) + (parseFloat(v) || 0) + (parseFloat(testPra) || 0);
                      setTestMarks(String(t));
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-400 block mb-1">
                    ব্যবহারিক নম্বর (পূর্ণ: {activeTestSubjectRule.fullMarks.pra})
                  </label>
                  <input
                    type="number"
                    disabled={!activeTestSubjectRule.hasPractical && activeTestSubjectRule.fullMarks.pra === 0}
                    value={testPra}
                    onChange={(e) => {
                      const v = e.target.value;
                      setTestPra(v);
                      const t =
                        (parseFloat(testCq) || 0) + (parseFloat(testMcq) || 0) + (parseFloat(v) || 0);
                      setTestMarks(String(t));
                    }}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-emerald-500 focus:outline-none disabled:opacity-30"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-slate-400 block mb-1">
                    মোট নম্বর (পূর্ণ: {activeTestSubjectRule.fullMarks.total})
                  </label>
                  <input
                    type="number"
                    value={testMarks}
                    onChange={(e) => setTestMarks(e.target.value)}
                    className="w-full bg-slate-900 border border-emerald-500/40 rounded-lg px-3 py-2 text-white font-mono font-bold focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="bg-slate-950 p-5 rounded-xl border border-slate-800 flex flex-col justify-between">
              <h3 className="text-sm font-bold text-slate-200 border-b border-slate-800 pb-2">সিমুলেশন আউটপুট</h3>

              <div className="py-4 text-center space-y-2">
                <div className="text-xs text-slate-400 uppercase tracking-widest">নির্ধারিত লেটার গ্রেড</div>
                <div
                  className={`text-6xl font-black tracking-tight ${
                    testResult.grade === 'A+'
                      ? 'text-emerald-400'
                      : testResult.grade === 'F'
                      ? 'text-rose-500'
                      : 'text-teal-400'
                  }`}
                >
                  {testResult.grade}
                </div>
                <div className="text-xl font-bold font-mono text-emerald-300">
                  GPA: {testResult.gpa.toFixed(2)}
                </div>
                <div
                  className={`inline-block px-3.5 py-1 rounded-full text-xs font-bold ${
                    testResult.grade === 'F'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  }`}
                >
                  {testResult.status}
                </div>

                {testResult.details.length > 0 && (
                  <div className="pt-2 text-[11px] text-slate-400 space-y-0.5">
                    {testResult.details.map((d, i) => (
                      <div key={i}>{d}</div>
                    ))}
                  </div>
                )}
              </div>

              <div className="text-[11px] text-slate-400 text-center border-t border-slate-800/80 pt-2 flex items-center justify-center gap-1">
                <Info className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  পৃথকভাবে পাস শর্ত:{' '}
                  <strong className="text-white">
                    {settings.passMarks.requireIndividualPass ? 'সক্রিয় (Enforced)' : 'নিষ্ক্রিয়'}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick navigation link to Result Entry & Make Result */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 bg-slate-900/60 border border-slate-800 rounded-xl text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-400" />
          <span>এই সেটিংসগুলো সরাসরি 'রেজাল্ট এন্ট্রি', 'মেক রেজাল্ট' এবং 'Excell Sheet' এ সমন্বিত হয়।</span>
        </div>
        <div className="flex items-center gap-3">
          {onNavigateTab && (
            <>
              <button
                onClick={() => onNavigateTab('result')}
                className="text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1 transition cursor-pointer"
              >
                রেজাল্ট এন্ট্রি দেখুন
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onNavigateTab('makeresult')}
                className="text-emerald-400 hover:text-emerald-300 font-medium flex items-center gap-1 transition cursor-pointer"
              >
                মেক রেজাল্ট দেখুন
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Safe In-App Confirmation Modal (Works reliably in iframe sandboxes) */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fadeIn">
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`p-3 rounded-xl shrink-0 ${
                  confirmModal.confirmVariant === 'danger'
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}
              >
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-bold text-white tracking-tight">{confirmModal.title}</h3>
                <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{confirmModal.message}</p>
              </div>
              <button
                onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                className="text-slate-500 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition cursor-pointer"
              >
                বাতিল করুন
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmModal.onConfirm();
                }}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-lg ${
                  confirmModal.confirmVariant === 'danger'
                    ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-950/60'
                    : 'bg-amber-600 hover:bg-amber-500 text-slate-950 shadow-amber-950/60'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                {confirmModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
