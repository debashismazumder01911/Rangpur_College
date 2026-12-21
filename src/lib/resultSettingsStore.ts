import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

export interface GradeBand {
  grade: string;
  minMark: number;
  maxMark: number;
  gpa: number;
  description: string;
}

export interface SubjectComponentMarks {
  cq: number;
  mcq: number;
  pra: number;
  total: number;
}

export interface SubjectMarkRule {
  id: string;
  subjectName: string;
  group: 'আবশ্যিক' | 'বিজ্ঞান' | 'মানবিক' | 'ব্যবসায় শিক্ষা' | 'ঐচ্ছিক' | 'অন্যান্য';
  hasPractical: boolean;
  fullMarks: SubjectComponentMarks;
  passMarks: SubjectComponentMarks;
  note?: string;
}

export interface ResultSettingsConfig {
  gradingScale: GradeBand[];
  subjectRules: SubjectMarkRule[];
  passMarks: {
    totalPassMark: number; // default: 33
    cqMinMark: number; // default: 23 (out of 70)
    mcqMinMark: number; // default: 10 (out of 30)
    praMinMark: number; // default: 8 (out of 25)
    requireIndividualPass: boolean; // default: true (CQ, MCQ, PRA separate pass)
    useSubjectSpecificRules: boolean; // default: true (use subject-specific CQ/MCQ/PRA pass marks)
  };
  fourthSubject: {
    bonusThreshold: number; // default: 2.0 (points above 2.0 added)
    failsWholeExamIfFail: boolean; // default: false (failing 4th sub does not fail whole exam)
    maxBonusGpa: number; // default: 3.0 (5.0 - 2.0)
  };
  examDefaults: {
    defaultExam: string; // 'অর্ধ বার্ষিক'
    defaultSession: string; // '২০২৫-২০২৬'
    defaultClassYear: string; // 'একাদশ'
    publishDate: string; // '১২/১০/২০২৬'
    headOfInstituteTitle: string; // 'অধ্যক্ষ'
    examControllerTitle: string; // 'পরীক্ষা আহ্বায়ক / নিয়ন্ত্রক'
    tabulatorTitle: string; // 'ফলাফল প্রস্তুতকারক'
    remarksNote: string; // '৪র্থ বিষয়ের অতিরিক্ত গ্রেড পয়েন্ট (GP > ২.০) মূল জিপিএ তে যুক্ত করা হয়েছে।'
  };
  updatedAt?: string;
}

export const FIFTY_MARKS_GRADING_SCALE: GradeBand[] = [
  { grade: 'A+', minMark: 40, maxMark: 50, gpa: 5.0, description: 'Outstanding / অসাধারণ (৪০-৫০)' },
  { grade: 'A', minMark: 35, maxMark: 39, gpa: 4.0, description: 'Excellent / চমৎকার (৩৫-৩৯)' },
  { grade: 'A-', minMark: 30, maxMark: 34, gpa: 3.5, description: 'Very Good / খুব ভালো (৩০-৩৪)' },
  { grade: 'B', minMark: 25, maxMark: 29, gpa: 3.0, description: 'Good / ভালো (২৫-২৯)' },
  { grade: 'C', minMark: 20, maxMark: 24, gpa: 2.0, description: 'Satisfactory / সন্তোষজনক (২০-২৪)' },
  { grade: 'D', minMark: 17, maxMark: 19, gpa: 1.0, description: 'Pass / উত্তীর্ণ (১৭-১৯)' },
  { grade: 'F', minMark: 0, maxMark: 16, gpa: 0.0, description: 'Fail / অনুত্তীর্ণ (০-১৬)' },
];

export const HUNDRED_MARKS_GRADING_SCALE: GradeBand[] = [
  { grade: 'A+', minMark: 80, maxMark: 100, gpa: 5.0, description: 'Outstanding / অসাধারণ (৮০-১০০)' },
  { grade: 'A', minMark: 70, maxMark: 79, gpa: 4.0, description: 'Excellent / চমৎকার (৭০-৭৯)' },
  { grade: 'A-', minMark: 60, maxMark: 69, gpa: 3.5, description: 'Very Good / খুব ভালো (৬০-৬৯)' },
  { grade: 'B', minMark: 50, maxMark: 59, gpa: 3.0, description: 'Good / ভালো (৫০-৫৯)' },
  { grade: 'C', minMark: 40, maxMark: 49, gpa: 2.0, description: 'Satisfactory / সন্তোষজনক (৪০-৪৯)' },
  { grade: 'D', minMark: 33, maxMark: 39, gpa: 1.0, description: 'Pass / উত্তীর্ণ (৩৩-৩৯)' },
  { grade: 'F', minMark: 0, maxMark: 32, gpa: 0.0, description: 'Fail / অনুত্তীর্ণ (০-৩২)' },
];

export const DEFAULT_GRADING_SCALE: GradeBand[] = FIFTY_MARKS_GRADING_SCALE;

export const HUNDRED_MARKS_SUBJECT_RULES: SubjectMarkRule[] = [
  // আবশ্যিক বিষয়সমূহ
  {
    id: 'sub_bangla_1',
    subjectName: 'বাংলা ১ম পত্র',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'সৃজনশীল ৭০ তে ২৩, MCQ ৩০ তে ১০',
  },
  {
    id: 'sub_bangla_2',
    subjectName: 'বাংলা ২য় পত্র',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'ব্যাকরণ ও নির্মিতি ৭০/২৩, MCQ ৩০/১০',
  },
  {
    id: 'sub_bangla_gen',
    subjectName: 'বাংলা',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'একীভূত বাংলা বিষয়',
  },
  {
    id: 'sub_english_1',
    subjectName: 'ইংরেজি ১ম পত্র',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 100, mcq: 0, pra: 0, total: 100 },
    passMarks: { cq: 33, mcq: 0, pra: 0, total: 33 },
    note: 'সম্পূর্ণ লিখিত পরীক্ষা ১০০ নম্বর (পাস ৩৩)',
  },
  {
    id: 'sub_english_2',
    subjectName: 'ইংরেজি ২য় পত্র',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 100, mcq: 0, pra: 0, total: 100 },
    passMarks: { cq: 33, mcq: 0, pra: 0, total: 33 },
    note: 'সম্পূর্ণ লিখিত পরীক্ষা ১০০ নম্বর (পাস ৩৩)',
  },
  {
    id: 'sub_english_gen',
    subjectName: 'ইংরেজি',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 100, mcq: 0, pra: 0, total: 100 },
    passMarks: { cq: 33, mcq: 0, pra: 0, total: 33 },
    note: 'একীভূত ইংরেজি বিষয়',
  },
  {
    id: 'sub_ict',
    subjectName: 'তথ্য ও যোগাযোগ প্রযুক্তি',
    group: 'আবশ্যিক',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'CQ ৫০ তে ১৭, MCQ ২৫ এ ৮, ব্যবহারিক ২৫ এ ৮',
  },
  {
    id: 'sub_physics_1',
    subjectName: 'পদার্থবিজ্ঞান ১ম পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত বিষয়',
  },
  {
    id: 'sub_physics_2',
    subjectName: 'পদার্থবিজ্ঞান ২য় পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত বিষয়',
  },
  {
    id: 'sub_physics_gen',
    subjectName: 'পদার্থবিজ্ঞান',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত বিষয়',
  },
  {
    id: 'sub_chemistry_1',
    subjectName: 'রসায়ন ১ম পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত বিষয়',
  },
  {
    id: 'sub_chemistry_2',
    subjectName: 'রসায়ন ২য় পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত বিষয়',
  },
  {
    id: 'sub_chemistry_gen',
    subjectName: 'রসায়ন',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত বিষয়',
  },
  {
    id: 'sub_biology_1',
    subjectName: 'জীববিজ্ঞান ১ম পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'উদ্ভিদবিজ্ঞান (ব্যবহারিকযুক্ত)',
  },
  {
    id: 'sub_biology_2',
    subjectName: 'জীববিজ্ঞান ২য় পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'প্রাণিবিজ্ঞান (ব্যবহারিকযুক্ত)',
  },
  {
    id: 'sub_biology_gen',
    subjectName: 'জীববিজ্ঞান',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত বিষয়',
  },
  {
    id: 'sub_hm_1',
    subjectName: 'উচ্চতর গণিত ১ম পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত বিষয়',
  },
  {
    id: 'sub_hm_2',
    subjectName: 'উচ্চতর গণিত ২য় পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত বিষয়',
  },
  {
    id: 'sub_hm_gen',
    subjectName: 'গণিত',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'উচ্চতর গণিত / সাধারণ গণিত (ব্যবহারিকযুক্ত)',
  },
  {
    id: 'sub_civics',
    subjectName: 'পৌরনীতি ও সুশাসন',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'তত্ত্বীয় ১০০ নম্বর (CQ ৭০/২৩, MCQ ৩০/১০)',
  },
  {
    id: 'sub_economics',
    subjectName: 'অর্থনীতি',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'তত্ত্বীয় ১০০ নম্বর (CQ ৭০/২৩, MCQ ৩০/১০)',
  },
  {
    id: 'sub_logic',
    subjectName: 'যুক্তিবিদ্যা',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'তত্ত্বীয় ১০০ নম্বর (CQ ৭০/২৩, MCQ ৩০/১০)',
  },
  {
    id: 'sub_history',
    subjectName: 'ইতিহাস',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'তত্ত্বীয় ১০০ নম্বর (CQ ৭০/২৩, MCQ ৩০/১০)',
  },
  {
    id: 'sub_soc_work',
    subjectName: 'সমাজকর্ম',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'তত্ত্বীয় ১০০ নম্বর (CQ ৭০/২৩, MCQ ৩০/১০)',
  },
  {
    id: 'sub_geography',
    subjectName: 'ভূগোল',
    group: 'মানবিক',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত মানবিক বিষয়',
  },
  {
    id: 'sub_sanskrit',
    subjectName: 'সংস্কৃত',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'তত্ত্বীয় ১০০ নম্বর (CQ ৭০/২৩, MCQ ৩০/১০)',
  },
  {
    id: 'sub_accounting',
    subjectName: 'হিসাববিজ্ঞান',
    group: 'ব্যবসায় শিক্ষা',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'তত্ত্বীয় ১০০ নম্বর (CQ ৭০/২৩, MCQ ৩০/১০)',
  },
  {
    id: 'sub_business_org',
    subjectName: 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা',
    group: 'ব্যবসায় শিক্ষা',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'তত্ত্বীয় ১০০ নম্বর (CQ ৭০/২৩, MCQ ৩০/১০)',
  },
  {
    id: 'sub_production',
    subjectName: 'উৎপাদন ব্যবস্থাপনা ও বিপণন',
    group: 'ব্যবসায় শিক্ষা',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'তত্ত্বীয় ১০০ নম্বর (CQ ৭০/২৩, MCQ ৩০/১০)',
  },
  {
    id: 'sub_finance',
    subjectName: 'ফিন্যান্স, ব্যাংকিং ও বীমা',
    group: 'ব্যবসায় শিক্ষা',
    hasPractical: false,
    fullMarks: { cq: 70, mcq: 30, pra: 0, total: 100 },
    passMarks: { cq: 23, mcq: 10, pra: 0, total: 33 },
    note: 'তত্ত্বীয় ১০০ নম্বর (CQ ৭০/২৩, MCQ ৩০/১০)',
  },
  {
    id: 'sub_agriculture',
    subjectName: 'কৃষিশিক্ষা',
    group: 'ঐচ্ছিক',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত ঐচ্ছিক বিষয় (৫০+২৫+২৫)',
  },
  {
    id: 'sub_statistics',
    subjectName: 'পরিসংখ্যান',
    group: 'ঐচ্ছিক',
    hasPractical: true,
    fullMarks: { cq: 50, mcq: 25, pra: 25, total: 100 },
    passMarks: { cq: 17, mcq: 8, pra: 8, total: 33 },
    note: 'ব্যবহারিকযুক্ত ঐচ্ছিক বিষয় (৫০+২৫+২৫)',
  },
];

export const FIFTY_MARKS_SUBJECT_RULES: SubjectMarkRule[] = [
  // আবশ্যিক বিষয়সমূহ (৫০ নম্বরের পূর্ণমান ও ১৭ পাস নম্বর)
  {
    id: 'sub_50_bangla_1',
    subjectName: 'বাংলা ১ম পত্র',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: '৫০ নম্বরের পরীক্ষা (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },
  {
    id: 'sub_50_bangla_2',
    subjectName: 'বাংলা ২য় পত্র',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: '৫০ নম্বরের পরীক্ষা (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },
  {
    id: 'sub_50_bangla_gen',
    subjectName: 'বাংলা',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'একীভূত বাংলা বিষয় (৫০ নম্বরে পাস ১৭)',
  },
  {
    id: 'sub_50_english_1',
    subjectName: 'ইংরেজি ১ম পত্র',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 50, mcq: 0, pra: 0, total: 50 },
    passMarks: { cq: 17, mcq: 0, pra: 0, total: 17 },
    note: 'সম্পূর্ণ লিখিত পরীক্ষা ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_english_2',
    subjectName: 'ইংরেজি ২য় পত্র',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 50, mcq: 0, pra: 0, total: 50 },
    passMarks: { cq: 17, mcq: 0, pra: 0, total: 17 },
    note: 'সম্পূর্ণ লিখিত পরীক্ষা ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_english_gen',
    subjectName: 'ইংরেজি',
    group: 'আবশ্যিক',
    hasPractical: false,
    fullMarks: { cq: 50, mcq: 0, pra: 0, total: 50 },
    passMarks: { cq: 17, mcq: 0, pra: 0, total: 17 },
    note: 'একীভূত ইংরেজি বিষয় (৫০ নম্বরে পাস ১৭)',
  },
  {
    id: 'sub_50_ict',
    subjectName: 'তথ্য ও যোগাযোগ প্রযুক্তি',
    group: 'আবশ্যিক',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: '৫০ নম্বরের ব্যবহারিকযুক্ত (CQ ৩০/১০, MCQ ১০/৪, PRA ১০/৩)',
  },

  // বিজ্ঞান বিভাগ (৫০ নম্বর)
  {
    id: 'sub_50_physics_1',
    subjectName: 'পদার্থবিজ্ঞান ১ম পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_physics_2',
    subjectName: 'পদার্থবিজ্ঞান ২য় পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_physics_gen',
    subjectName: 'পদার্থবিজ্ঞান',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_chemistry_1',
    subjectName: 'রসায়ন ১ম পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_chemistry_2',
    subjectName: 'রসায়ন ২য় পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_chemistry_gen',
    subjectName: 'রসায়ন',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_biology_1',
    subjectName: 'জীববিজ্ঞান ১ম পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'উদ্ভিদবিজ্ঞান (ব্যবহারিকযুক্ত ৫০ নম্বর)',
  },
  {
    id: 'sub_50_biology_2',
    subjectName: 'জীববিজ্ঞান ২য় পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'প্রাণিবিজ্ঞান (ব্যবহারিকযুক্ত ৫০ নম্বর)',
  },
  {
    id: 'sub_50_biology_gen',
    subjectName: 'জীববিজ্ঞান',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_hm_1',
    subjectName: 'উচ্চতর গণিত ১ম পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_hm_2',
    subjectName: 'উচ্চতর গণিত ২য় পত্র',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_hm_gen',
    subjectName: 'গণিত',
    group: 'বিজ্ঞান',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'উচ্চতর গণিত / সাধারণ গণিত ৫০ নম্বর (পাস ১৭)',
  },

  // মানবিক বিভাগ (৫০ নম্বর)
  {
    id: 'sub_50_civics',
    subjectName: 'পৌরনীতি ও সুশাসন',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'তত্ত্বীয় ৫০ নম্বর (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },
  {
    id: 'sub_50_economics',
    subjectName: 'অর্থনীতি',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'তত্ত্বীয় ৫০ নম্বর (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },
  {
    id: 'sub_50_logic',
    subjectName: 'যুক্তিবিদ্যা',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'তত্ত্বীয় ৫০ নম্বর (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },
  {
    id: 'sub_50_history',
    subjectName: 'ইতিহাস',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'তত্ত্বীয় ৫০ নম্বর (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },
  {
    id: 'sub_50_soc_work',
    subjectName: 'সমাজকর্ম',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'তত্ত্বীয় ৫০ নম্বর (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },
  {
    id: 'sub_50_geography',
    subjectName: 'ভূগোল',
    group: 'মানবিক',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (পাস ১৭)',
  },
  {
    id: 'sub_50_sanskrit',
    subjectName: 'সংস্কৃত',
    group: 'মানবিক',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'তত্ত্বীয় ৫০ নম্বর (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },

  // ব্যবসায় শিক্ষা বিভাগ (৫০ নম্বর)
  {
    id: 'sub_50_accounting',
    subjectName: 'হিসাববিজ্ঞান',
    group: 'ব্যবসায় শিক্ষা',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'তত্ত্বীয় ৫০ নম্বর (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },
  {
    id: 'sub_50_business_org',
    subjectName: 'ব্যবসায় সংগঠন ও ব্যবস্থাপনা',
    group: 'ব্যবসায় শিক্ষা',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'তত্ত্বীয় ৫০ নম্বর (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },
  {
    id: 'sub_50_production',
    subjectName: 'উৎপাদন ব্যবস্থাপনা ও বিপণন',
    group: 'ব্যবসায় শিক্ষা',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'তত্ত্বীয় ৫০ নম্বর (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },
  {
    id: 'sub_50_finance',
    subjectName: 'ফিন্যান্স, ব্যাংকিং ও বীমা',
    group: 'ব্যবসায় শিক্ষা',
    hasPractical: false,
    fullMarks: { cq: 35, mcq: 15, pra: 0, total: 50 },
    passMarks: { cq: 12, mcq: 5, pra: 0, total: 17 },
    note: 'তত্ত্বীয় ৫০ নম্বর (CQ ৩৫/১২, MCQ ১৫/৫, পাস ১৭)',
  },

  // ঐচ্ছিক বিষয়সমূহ (৫০ নম্বর)
  {
    id: 'sub_50_agriculture',
    subjectName: 'কৃষিশিক্ষা',
    group: 'ঐচ্ছিক',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (CQ ৩০/১০, MCQ ১০/৪, PRA ১০/৩)',
  },
  {
    id: 'sub_50_statistics',
    subjectName: 'পরিসংখ্যান',
    group: 'ঐচ্ছিক',
    hasPractical: true,
    fullMarks: { cq: 30, mcq: 10, pra: 10, total: 50 },
    passMarks: { cq: 10, mcq: 4, pra: 3, total: 17 },
    note: 'ব্যবহারিকযুক্ত ৫০ নম্বর (CQ ৩০/১০, MCQ ১০/৪, PRA ১০/৩)',
  },
];

export const DEFAULT_SUBJECT_MARK_RULES: SubjectMarkRule[] = FIFTY_MARKS_SUBJECT_RULES;

export const DEFAULT_RESULT_SETTINGS: ResultSettingsConfig = {
  gradingScale: DEFAULT_GRADING_SCALE,
  subjectRules: DEFAULT_SUBJECT_MARK_RULES,
  passMarks: {
    totalPassMark: 17, // ০ হতে ১৬ পেলে F, ১৭ হতে ১৯ পেলে D (পাস ১৭)
    cqMinMark: 12,
    mcqMinMark: 5,
    praMinMark: 3,
    requireIndividualPass: true,
    useSubjectSpecificRules: true,
  },
  fourthSubject: {
    bonusThreshold: 2.0,
    failsWholeExamIfFail: false,
    maxBonusGpa: 3.0,
  },
  examDefaults: {
    defaultExam: 'অর্ধ বার্ষিক',
    defaultSession: '২০২৫-২০২৬',
    defaultClassYear: 'একাদশ',
    publishDate: new Date().toLocaleDateString('bn-BD'),
    headOfInstituteTitle: 'অধ্যক্ষ',
    examControllerTitle: 'পরীক্ষা আহ্বায়ক',
    tabulatorTitle: 'ফলাফল প্রস্তুতকারক',
    remarksNote: '৪র্থ বিষয়ের অতিরিক্ত গ্রেড পয়েন্ট (GP > ২.০) মূল জিপিএ তে যুক্ত করা হয়েছে।',
  },
};

const SETTINGS_STORAGE_KEY = 'result_calculation_settings_v2';
const SETTINGS_COLLECTION = 'system_settings';
const RESULT_SETTINGS_DOC = 'result_settings';

// Helper to look up subject rule by subject name with comprehensive smart matching
export const findSubjectRule = (
  subjectName: string,
  rules: SubjectMarkRule[] = DEFAULT_SUBJECT_MARK_RULES
): SubjectMarkRule | undefined => {
  if (!subjectName) return undefined;

  // 1. Clean annotations such as (৪র্থ বিষয়), (৪র্থ), and extra whitespace
  const rawClean = subjectName
    .replace(/\s*\(৪র্থ\s*বিষয়\)\s*/g, '')
    .replace(/\s*\(৪র্থ\)\s*/g, '')
    .replace(/[()]/g, '')
    .trim();
  const target = rawClean.toLowerCase();

  // Exact match on raw clean name
  const exact = rules.find((r) => r.subjectName.trim().toLowerCase() === target);
  if (exact) return exact;

  // 2. Base name without paper suffix (১ম পত্র, ২য় পত্র, ২য় পত্র)
  const baseTarget = target.replace(/\s*(১ম|২য়|২য়|1st|2nd)\s*পত্র/g, '').trim();

  // Try matching base name directly against rule subjectName (or rule base name)
  const baseMatch = rules.find((r) => {
    const rClean = r.subjectName.trim().toLowerCase();
    const rBase = rClean.replace(/\s*(১ম|২য়|২য়|1st|2nd)\s*পত্র/g, '').trim();
    return rClean === baseTarget || rBase === baseTarget || rClean === target;
  });
  if (baseMatch) return baseMatch;

  // 3. Prefix / Substring matching
  const prefixMatch = rules.find((r) => {
    const rName = r.subjectName.trim().toLowerCase();
    const rBase = rName.replace(/\s*(১ম|২য়|২য়|1st|2nd)\s*পত্র/g, '').trim();
    return (
      target.startsWith(rName) ||
      rName.startsWith(target) ||
      baseTarget.startsWith(rBase) ||
      rBase.startsWith(baseTarget)
    );
  });
  if (prefixMatch) return prefixMatch;

  // 4. Keyword / Subject Equivalence mappings
  if (target.includes('বাংলা') || target.includes('bangla')) {
    return rules.find((r) => r.subjectName.includes('বাংলা'));
  }
  if (target.includes('ইংরেজি') || target.includes('english')) {
    return rules.find((r) => r.subjectName.includes('ইংরেজি'));
  }
  if (target.includes('ict') || target.includes('তথ্য') || target.includes('যোগাযোগ') || target.includes('আইসিটি')) {
    return rules.find((r) => r.subjectName.includes('তথ্য ও যোগাযোগ'));
  }
  if (target.includes('পদার্থ') || target.includes('physics')) {
    return rules.find((r) => r.subjectName.includes('পদার্থবিজ্ঞান'));
  }
  if (target.includes('রসায়ন') || target.includes('chemistry')) {
    return rules.find((r) => r.subjectName.includes('রসায়ন'));
  }
  if (target.includes('জীব') || target.includes('biology')) {
    return rules.find((r) => r.subjectName.includes('জীববিজ্ঞান'));
  }
  if (target.includes('উচ্চতর গণিত') || target.includes('higher math')) {
    return (
      rules.find((r) => r.subjectName.includes('উচ্চতর গণিত')) ||
      rules.find((r) => r.subjectName.includes('গণিত'))
    );
  }
  if (target.includes('গণিত') || target.includes('math')) {
    return (
      rules.find((r) => r.subjectName === 'গণিত') ||
      rules.find((r) => r.subjectName.includes('গণিত'))
    );
  }
  if (target.includes('পৌরনীতি') || target.includes('civics')) {
    return rules.find((r) => r.subjectName.includes('পৌরনীতি'));
  }
  if (target.includes('অর্থনীতি') || target.includes('economics')) {
    return rules.find((r) => r.subjectName.includes('অর্থনীতি'));
  }
  if (target.includes('যুক্তিবিদ্যা') || target.includes('logic')) {
    return rules.find((r) => r.subjectName.includes('যুক্তিবিদ্যা'));
  }
  if (target.includes('ইতিহাস') || target.includes('history')) {
    return rules.find((r) => r.subjectName.includes('ইতিহাস'));
  }
  if (target.includes('সমাজকর্ম') || target.includes('social work')) {
    return rules.find((r) => r.subjectName.includes('সমাজকর্ম'));
  }
  if (target.includes('ভূগোল') || target.includes('geography')) {
    return rules.find((r) => r.subjectName.includes('ভূগোল'));
  }
  if (target.includes('সংস্কৃত') || target.includes('সংস্কৃতি') || target.includes('sanskrit')) {
    return rules.find((r) => r.subjectName.includes('সংস্কৃত'));
  }
  if (target.includes('হিসাববিজ্ঞান') || target.includes('accounting')) {
    return rules.find((r) => r.subjectName.includes('হিসাববিজ্ঞান'));
  }
  if (target.includes('ব্যবসায়') || target.includes('business')) {
    return rules.find((r) => r.subjectName.includes('ব্যবসায় সংগঠন'));
  }
  if (target.includes('উৎপাদন') || target.includes('production')) {
    return rules.find((r) => r.subjectName.includes('উৎপাদন ব্যবস্থাপনা'));
  }
  if (target.includes('ফিন্যান্স') || target.includes('finance') || target.includes('বীমা')) {
    return rules.find((r) => r.subjectName.includes('ফিন্যান্স'));
  }
  if (target.includes('কৃষি') || target.includes('agriculture')) {
    return rules.find((r) => r.subjectName.includes('কৃষিশিক্ষা'));
  }
  if (target.includes('পরিসংখ্যান') || target.includes('statistics')) {
    return rules.find((r) => r.subjectName.includes('পরিসংখ্যান'));
  }

  return undefined;
};

export const getCachedResultSettings = (): ResultSettingsConfig => {
  try {
    const cached = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      const isOldScale =
        Array.isArray(parsed.gradingScale) &&
        parsed.gradingScale.length > 0 &&
        parsed.gradingScale[0].maxMark === 100 &&
        parsed.gradingScale[0].minMark === 80;

      const activeScale = isOldScale ? DEFAULT_GRADING_SCALE : (parsed.gradingScale || DEFAULT_GRADING_SCALE);
      const activePassMarks = isOldScale
        ? DEFAULT_RESULT_SETTINGS.passMarks
        : { ...DEFAULT_RESULT_SETTINGS.passMarks, ...(parsed.passMarks || {}) };
      const activeSubjectRules = isOldScale
        ? DEFAULT_SUBJECT_MARK_RULES
        : (Array.isArray(parsed.subjectRules) && parsed.subjectRules.length > 0
          ? parsed.subjectRules
          : DEFAULT_SUBJECT_MARK_RULES);

      return {
        ...DEFAULT_RESULT_SETTINGS,
        ...parsed,
        gradingScale: activeScale,
        subjectRules: activeSubjectRules,
        passMarks: activePassMarks,
        fourthSubject: { ...DEFAULT_RESULT_SETTINGS.fourthSubject, ...(parsed.fourthSubject || {}) },
        examDefaults: { ...DEFAULT_RESULT_SETTINGS.examDefaults, ...(parsed.examDefaults || {}) },
      };
    }
  } catch (e) {
    console.error('Error reading cached result settings:', e);
  }
  return DEFAULT_RESULT_SETTINGS;
};

export const saveResultSettingsToCache = (settings: ResultSettingsConfig) => {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent('result_settings_updated', { detail: settings }));
  } catch (e) {
    console.error('Error saving result settings to cache:', e);
  }
};

export const subscribeToResultSettings = (onData: (settings: ResultSettingsConfig) => void) => {
  const docRef = doc(db, SETTINGS_COLLECTION, RESULT_SETTINGS_DOC);

  return onSnapshot(
    docRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as Partial<ResultSettingsConfig>;
        if (data) {
          const isOldScale =
            Array.isArray(data.gradingScale) &&
            data.gradingScale.length > 0 &&
            data.gradingScale[0].maxMark === 100 &&
            data.gradingScale[0].minMark === 80;

          const activeScale = isOldScale ? DEFAULT_GRADING_SCALE : (data.gradingScale || DEFAULT_GRADING_SCALE);
          const activePassMarks = isOldScale
            ? DEFAULT_RESULT_SETTINGS.passMarks
            : { ...DEFAULT_RESULT_SETTINGS.passMarks, ...(data.passMarks || {}) };
          const activeSubjectRules = isOldScale
            ? DEFAULT_SUBJECT_MARK_RULES
            : (Array.isArray(data.subjectRules) && data.subjectRules.length > 0
              ? data.subjectRules
              : DEFAULT_SUBJECT_MARK_RULES);

          const merged: ResultSettingsConfig = {
            ...DEFAULT_RESULT_SETTINGS,
            ...data,
            gradingScale: activeScale,
            subjectRules: activeSubjectRules,
            passMarks: activePassMarks,
            fourthSubject: { ...DEFAULT_RESULT_SETTINGS.fourthSubject, ...(data.fourthSubject || {}) },
            examDefaults: { ...DEFAULT_RESULT_SETTINGS.examDefaults, ...(data.examDefaults || {}) },
          };
          saveResultSettingsToCache(merged);
          onData(merged);
          return;
        }
      }
      const initialCached = getCachedResultSettings();
      onData(initialCached);
    },
    (err) => {
      const errCode = (err as { code?: string })?.code;
      const errMsg = (err as Error)?.message || '';
      if (errCode !== 'unavailable' && !errMsg.includes('offline')) {
        console.warn('Notice in result settings snapshot:', err);
      }
      onData(getCachedResultSettings());
    }
  );
};

export const saveResultSettings = async (settings: ResultSettingsConfig) => {
  const settingsWithTimestamp: ResultSettingsConfig = {
    ...settings,
    updatedAt: new Date().toISOString(),
  };

  // 1. Immediate local save & event dispatch
  saveResultSettingsToCache(settingsWithTimestamp);

  // 2. Persist to Firestore
  try {
    const docRef = doc(db, SETTINGS_COLLECTION, RESULT_SETTINGS_DOC);
    await setDoc(docRef, settingsWithTimestamp);
  } catch (err) {
    const errCode = (err as { code?: string })?.code;
    const errMsg = (err as Error)?.message || '';
    if (errCode !== 'unavailable' && !errMsg.includes('offline')) {
      console.warn('Failed to save result settings to Firebase (stored in local cache):', err);
    }
  }
};

export const resetResultSettingsToDefault = async (): Promise<ResultSettingsConfig> => {
  await saveResultSettings(DEFAULT_RESULT_SETTINGS);
  return DEFAULT_RESULT_SETTINGS;
};

// =========================================================================
// Unified Result Calculation Engine Based on Result Settings
// =========================================================================

export interface EvaluatedSubjectResult {
  name: string;
  isFourth: boolean;
  cq: string;
  mcq: string;
  pra: string;
  total: string;
  gpa: number;
  grade: string;
  isPass: boolean;
  failReasons: string[];
}

export interface StudentOverallResult {
  totalMarks: number;
  overallGPA: string;
  overallGrade: string;
  status: string;
  isPass: boolean;
  hasF: boolean;
  hasAnyMarks: boolean;
  fourthSubjectBonus: number;
  evaluatedSubjects: EvaluatedSubjectResult[];
}

/**
 * Calculates CQ, MCQ, PRA, Total, Grade, and GPA for a single subject
 * strictly according to the Result Settings rules (pass marks, individual pass, subject rules, grading scale).
 */
export const calculateSubjectGradeAndGPA = (
  subjectName: string,
  cqInput?: string | number,
  mcqInput?: string | number,
  praInput?: string | number,
  totalInput?: string | number,
  customSettings?: ResultSettingsConfig
): {
  cq: string;
  mcq: string;
  pra: string;
  total: string;
  gpa: number;
  grade: string;
  isPass: boolean;
  failReasons: string[];
} => {
  const settings = customSettings || getCachedResultSettings();
  const rule = findSubjectRule(subjectName, settings.subjectRules);

  const cqStr = cqInput !== undefined && cqInput !== null ? String(cqInput).trim() : '';
  const mcqStr = mcqInput !== undefined && mcqInput !== null ? String(mcqInput).trim() : '';
  const praStr = praInput !== undefined && praInput !== null ? String(praInput).trim() : '';
  const totStr = totalInput !== undefined && totalInput !== null ? String(totalInput).trim() : '';

  const c = cqStr !== '' ? parseFloat(cqStr) : NaN;
  const m = mcqStr !== '' ? parseFloat(mcqStr) : NaN;
  const p = praStr !== '' ? parseFloat(praStr) : NaN;

  let totVal: number | undefined;
  if (totStr !== '' && !isNaN(parseFloat(totStr))) {
    totVal = parseFloat(totStr);
  } else if (!isNaN(c) || !isNaN(m) || !isNaN(p)) {
    totVal = (isNaN(c) ? 0 : c) + (isNaN(m) ? 0 : m) + (isNaN(p) ? 0 : p);
  }

  // If no marks entered at all
  if (totVal === undefined || isNaN(totVal)) {
    return {
      cq: cqStr,
      mcq: mcqStr,
      pra: praStr,
      total: totStr,
      gpa: 0,
      grade: '',
      isPass: false,
      failReasons: [],
    };
  }

  // Pass mark requirements
  const useSubRules = settings.passMarks.useSubjectSpecificRules;
  const reqCq = useSubRules && rule ? rule.passMarks.cq : settings.passMarks.cqMinMark;
  const reqMcq = useSubRules && rule ? rule.passMarks.mcq : settings.passMarks.mcqMinMark;
  const reqPra = useSubRules && rule ? rule.passMarks.pra : settings.passMarks.praMinMark;
  const reqTotal = useSubRules && rule ? rule.passMarks.total : settings.passMarks.totalPassMark;

  const failReasons: string[] = [];

  // Individual component checks
  if (settings.passMarks.requireIndividualPass) {
    if (rule && rule.fullMarks.cq > 0 && !isNaN(c) && c < reqCq) {
      failReasons.push(`CQ অনুত্তীর্ণ (প্রাপ্ত: ${c}, পাস: ${reqCq})`);
    }
    if (rule && rule.fullMarks.mcq > 0 && !isNaN(m) && m < reqMcq) {
      failReasons.push(`MCQ অনুত্তীর্ণ (প্রাপ্ত: ${m}, পাস: ${reqMcq})`);
    }
    if (rule && (rule.hasPractical || rule.fullMarks.pra > 0) && !isNaN(p) && p < reqPra) {
      failReasons.push(`ব্যবহারিক অনুত্তীর্ণ (প্রাপ্ত: ${p}, পাস: ${reqPra})`);
    }
  }

  // Total pass check
  if (totVal < reqTotal) {
    failReasons.push(`মোট নম্বরে অনুত্তীর্ণ (প্রাপ্ত: ${totVal}, পাস: ${reqTotal})`);
  }

  const isFailed = failReasons.length > 0;

  if (isFailed) {
    return {
      cq: cqStr,
      mcq: mcqStr,
      pra: praStr,
      total: totVal.toString(),
      gpa: 0.0,
      grade: 'F',
      isPass: false,
      failReasons,
    };
  }

  // Determine scale maximum (50 or 100 based on gradingScale)
  const scaleMax = Math.max(...settings.gradingScale.map((b) => b.maxMark), 50);

  let markForGrading = totVal;
  const effectiveFull = rule && rule.fullMarks.total > 0 ? rule.fullMarks.total : scaleMax;

  if (scaleMax === 50) {
    // If entered mark is out of 100 (e.g. 84, or rule full mark is 100 and totVal > 50)
    if (effectiveFull === 100 || (totVal > 50 && effectiveFull > 50)) {
      markForGrading = (totVal / (effectiveFull || 100)) * 50;
    }
  } else if (scaleMax === 100) {
    if (effectiveFull === 50) {
      markForGrading = (totVal / 50) * 100;
    }
  }

  const roundedMark = Math.round(markForGrading);

  // Lookup in grading scale (sorted by minMark descending)
  const sortedScale = [...settings.gradingScale].sort((a, b) => b.minMark - a.minMark);
  for (const band of sortedScale) {
    if (roundedMark >= band.minMark && (band.maxMark === undefined || roundedMark <= band.maxMark)) {
      return {
        cq: cqStr,
        mcq: mcqStr,
        pra: praStr,
        total: totVal.toString(),
        gpa: band.gpa,
        grade: band.grade,
        isPass: band.gpa > 0 && band.grade !== 'F',
        failReasons: [],
      };
    }
  }

  return {
    cq: cqStr,
    mcq: mcqStr,
    pra: praStr,
    total: totVal.toString(),
    gpa: 0.0,
    grade: 'F',
    isPass: false,
    failReasons: ['গ্রেডিং স্কেলের নিচে'],
  };
};

/**
 * Converts overall GPA to Letter Grade based on grading scale
 */
export const getLetterGradeFromGPA = (
  gpa: number,
  scale: GradeBand[] = DEFAULT_GRADING_SCALE
): string => {
  if (scale && Array.isArray(scale) && scale.length > 0) {
    const sorted = [...scale].sort((a, b) => b.gpa - a.gpa);
    for (const band of sorted) {
      if (gpa >= band.gpa) {
        return band.grade;
      }
    }
  }
  if (gpa >= 5.0) return 'A+';
  if (gpa >= 4.0) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.0) return 'C';
  if (gpa >= 1.0) return 'D';
  return 'F';
};

/**
 * Computes the complete overall student exam result (grand total, overall GPA, 4th subject bonus, final grade, status)
 * adhering strictly to all configuration in Result Settings.
 */
export const calculateStudentOverallResult = (
  subjects: Array<{
    name: string;
    isFourth?: boolean;
    cq?: string;
    mcq?: string;
    pra?: string;
    total?: string;
    gpa?: string;
    grade?: string;
  }>,
  customSettings?: ResultSettingsConfig
): StudentOverallResult => {
  const settings = customSettings || getCachedResultSettings();

  if (!subjects || subjects.length === 0) {
    return {
      totalMarks: 0,
      overallGPA: '-',
      overallGrade: '-',
      status: 'অপেক্ষমাণ',
      isPass: false,
      hasF: false,
      hasAnyMarks: false,
      fourthSubjectBonus: 0,
      evaluatedSubjects: [],
    };
  }

  // Check if any mark actually exists
  const hasAnyMarks = subjects.some((sub) => {
    const t = sub.total;
    const c = sub.cq;
    const m = sub.mcq;
    const p = sub.pra;
    return (
      (t !== undefined && t !== '' && t !== '-') ||
      (c !== undefined && c !== '' && c !== '-') ||
      (m !== undefined && m !== '' && m !== '-') ||
      (p !== undefined && p !== '' && p !== '-')
    );
  });

  if (!hasAnyMarks) {
    const unevaluated = subjects.map((sub) => ({
      name: sub.name,
      isFourth: !!sub.isFourth,
      cq: sub.cq || '',
      mcq: sub.mcq || '',
      pra: sub.pra || '',
      total: sub.total || '',
      gpa: 0,
      grade: '',
      isPass: false,
      failReasons: [],
    }));

    return {
      totalMarks: 0,
      overallGPA: '-',
      overallGrade: '-',
      status: 'অপেক্ষমাণ (নম্বর এন্ট্রি করা হয়নি)',
      isPass: false,
      hasF: false,
      hasAnyMarks: false,
      fourthSubjectBonus: 0,
      evaluatedSubjects: unevaluated,
    };
  }

  let grandTotal = 0;
  let mainSubjectGPASum = 0;
  let mainSubjectCount = 0;
  let fourthSubjectGPASum = 0;
  let fourthSubjectCount = 0;
  let hasMainFail = false;
  let hasFourthFail = false;

  const evaluatedSubjects: EvaluatedSubjectResult[] = [];

  subjects.forEach((sub) => {
    const isFourth = !!sub.isFourth;
    const evaluated = calculateSubjectGradeAndGPA(
      sub.name,
      sub.cq,
      sub.mcq,
      sub.pra,
      sub.total,
      settings
    );

    const totNum = parseFloat(evaluated.total);
    if (!isNaN(totNum)) {
      grandTotal += totNum;
    }

    if (evaluated.grade === 'F' || evaluated.gpa === 0 || !evaluated.isPass) {
      if (isFourth) {
        hasFourthFail = true;
      } else {
        hasMainFail = true;
      }
    }

    if (isFourth) {
      fourthSubjectGPASum += evaluated.gpa;
      fourthSubjectCount++;
    } else {
      mainSubjectGPASum += evaluated.gpa;
      mainSubjectCount++;
    }

    evaluatedSubjects.push({
      ...evaluated,
      name: sub.name,
      isFourth,
    });
  });

  // Calculate 4th subject bonus GPA according to Result Settings
  let fourthBonus = 0;
  if (fourthSubjectCount > 0) {
    const avgFourthGPA = fourthSubjectGPASum / fourthSubjectCount;
    const threshold = settings.fourthSubject.bonusThreshold ?? 2.0;
    const maxBonus = settings.fourthSubject.maxBonusGpa ?? 3.0;
    fourthBonus = Math.max(0, avgFourthGPA - threshold);
    fourthBonus = Math.min(fourthBonus, maxBonus);
  }

  // Determine overall exam failure based on Result Settings
  const failsWholeExamIfFourthFails = settings.fourthSubject.failsWholeExamIfFail ?? false;
  const overallFailed = hasMainFail || (hasFourthFail && failsWholeExamIfFourthFails);

  let finalGPA = 0;
  if (!overallFailed && mainSubjectCount > 0) {
    const rawGPA = (mainSubjectGPASum + fourthBonus) / mainSubjectCount;
    finalGPA = Math.min(5.0, rawGPA);
  }

  const finalGPAStr = overallFailed ? '0.00' : finalGPA.toFixed(2);
  const finalGradeStr = overallFailed ? 'F' : getLetterGradeFromGPA(finalGPA, settings.gradingScale);
  const statusStr =
    overallFailed || finalGPA < 1.0 ? 'অকৃতকার্য (FAILED)' : 'কৃতকার্য (PASSED)';

  return {
    totalMarks: grandTotal,
    overallGPA: finalGPAStr,
    overallGrade: finalGradeStr,
    status: statusStr,
    isPass: !overallFailed && finalGPA >= 1.0,
    hasF: overallFailed,
    hasAnyMarks: true,
    fourthSubjectBonus: fourthBonus,
    evaluatedSubjects,
  };
};

