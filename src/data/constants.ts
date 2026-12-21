import { ExamName, Department, FourthSubject } from '../types';

export const COLLEGE_INFO = {
  name: 'রংপুর কলেজ',
  location: 'ডুমুরিয়া, খুলনা।',
  established: '১৯৯৪',
  code: '২০১৫',
  eiin: '117057',
};

export const EXAM_OPTIONS: ExamName[] = [
  'অর্ধবার্ষিক',
  'বার্ষিক',
  'প্রাক-নির্বাচনী',
  'নির্বাচনী',
];

export const SESSION_OPTIONS: string[] = [
  '২০২৫-২০২৬',
  '২০২৪-২০২৫',
  '২০২৩-২০২৪',
  '২০২৬-২০২৭',
];

export const YEAR_OPTIONS: string[] = SESSION_OPTIONS;

export const DEPARTMENT_OPTIONS: Department[] = [
  'বিজ্ঞান',
  'মানবিক',
  'ব্যবসায় শিক্ষা',
];

export const COMPULSORY_SUBJECTS: string[] = [
  'বাংলা',
  'ইংরেজি',
  'তথ্য ও যোগাযোগ প্রযুক্তি',
];

export const SCIENCE_SUBJECTS: string[] = [
  'পদার্থবিজ্ঞান',
  'রসায়ন',
  'জীববিজ্ঞান',
  'গণিত',
  'কৃষিশিক্ষা',
  'সংস্কৃত',
  'ভূগোল',
  'অর্থনীতি',
];

export const HUMANITIES_SUBJECTS: string[] = [
  'ভূগোল',
  'সমাজকর্ম',
  'পৌরনীতি ও সুশাসন',
  'অর্থনীতি',
  'যুক্তিবিদ্যা',
  'ইতিহাস',
  'সংস্কৃতি',
  'কৃষিশিক্ষা',
];

export const BUSINESS_SUBJECTS: string[] = [
  'হিসাববিজ্ঞান',
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা',
  'উৎপাদন ব্যবস্থাপনা ও বিপণন',
  'কৃষিশিক্ষা',
  'সংস্কৃত',
  'ভূগোল',
];

export const FOURTH_SUBJECT_OPTIONS: FourthSubject[] = [
  'জীববিজ্ঞান',
  'গণিত',
  'কৃষিশিক্ষা',
  'সংস্কৃত',
  'ভূগোল',
  'যুক্তিবিদ্যা',
  'অর্থনীতি',
  'সমাজকর্ম',
  'পৌরনীতি ও সুশাসন',
];

export const toEnglishDigits = (str: string): string => {
  if (!str) return '';
  const banglaDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return str.replace(/[০-৯]/g, (w) => banglaDigits.indexOf(w).toString());
};

export const parseDateForSorting = (dateStr: string): number => {
  if (!dateStr || !dateStr.trim()) return Number.MAX_SAFE_INTEGER;
  const eng = toEnglishDigits(dateStr.trim());

  // 1. DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const partsDmy = eng.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/);
  if (partsDmy) {
    const day = parseInt(partsDmy[1], 10);
    const month = parseInt(partsDmy[2], 10);
    const year = parseInt(partsDmy[3], 10);
    return year * 10000 + month * 100 + day;
  }

  // 2. YYYY-MM-DD or YYYY/MM/DD
  const partsYmd = eng.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/);
  if (partsYmd) {
    const year = parseInt(partsYmd[1], 10);
    const month = parseInt(partsYmd[2], 10);
    const day = parseInt(partsYmd[3], 10);
    return year * 10000 + month * 100 + day;
  }

  // 3. Just DD/MM
  const partsDm = eng.match(/^(\d{1,2})[\/\-\.](\d{1,2})$/);
  if (partsDm) {
    const day = parseInt(partsDm[1], 10);
    const month = parseInt(partsDm[2], 10);
    return month * 100 + day;
  }

  return Number.MAX_SAFE_INTEGER;
};

export const isDateInRange = (
  dateStr: string,
  startStr: string,
  endStr: string
): boolean => {
  if (!startStr && !endStr) return true;
  const itemVal = parseDateForSorting(dateStr);
  if (itemVal === Number.MAX_SAFE_INTEGER) {
    return true;
  }
  if (startStr && startStr.trim()) {
    const startVal = parseDateForSorting(startStr);
    if (startVal !== Number.MAX_SAFE_INTEGER && itemVal < startVal) {
      return false;
    }
  }
  if (endStr && endStr.trim()) {
    const endVal = parseDateForSorting(endStr);
    if (endVal !== Number.MAX_SAFE_INTEGER && itemVal > endVal) {
      return false;
    }
  }
  return true;
};

export const getUniqueDatesFromRoutine = (
  routineList: { date: string }[]
): string[] => {
  const dateSet = new Set<string>();
  routineList.forEach((r) => {
    if (r && r.date && r.date.trim()) {
      dateSet.add(r.date.trim());
    }
  });
  return Array.from(dateSet).sort((a, b) => {
    return parseDateForSorting(a) - parseDateForSorting(b);
  });
};

export const DAYS_OF_WEEK = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

export const DEFAULT_SUBJECT_ROUTINES: Record<string, { date: string; day: string }> = {
  'বাংলা': { date: '১০/০৫/২০২৪', day: 'রবিবার' },
  'বাংলা ১ম পত্র': { date: '১০/০৫/২০২৪', day: 'রবিবার' },
  'বাংলা ২য় পত্র': { date: '১১/০৫/২০২৪', day: 'সোমবার' },
  'ইংরেজি': { date: '১২/০৫/২০২৪', day: 'মঙ্গলবার' },
  'ইংরেজি ১ম পত্র': { date: '১২/০৫/২০২৪', day: 'মঙ্গলবার' },
  'ইংরেজি ২য় পত্র': { date: '১৩/০৫/২০২৪', day: 'বুধবার' },
  'তথ্য ও যোগাযোগ প্রযুক্তি': { date: '১৪/০৫/২০২৪', day: 'বৃহস্পতিবার' },
  'পদার্থবিজ্ঞান': { date: '১৬/০৫/২০২৪', day: 'শনিবার' },
  'পদার্থবিজ্ঞান ১ম পত্র': { date: '১৬/০৫/২০২৪', day: 'শনিবার' },
  'পদার্থবিজ্ঞান ২য় পত্র': { date: '১৬/০৫/২০২৪', day: 'শনিবার' },
  'রসায়ন': { date: '১৭/০৫/২০২৪', day: 'রবিবার' },
  'রসায়ন ১ম পত্র': { date: '১৭/০৫/২০২৪', day: 'রবিবার' },
  'রসায়ন ২য় পত্র': { date: '১৭/০৫/২০২৪', day: 'রবিবার' },
  'জীববিজ্ঞান': { date: '১২/১০/২০২৬', day: 'সোমবার' },
  'জীববিজ্ঞান ১ম পত্র': { date: '১৮/০৫/২০২৪', day: 'সোমবার' },
  'জীববিজ্ঞান ২য় পত্র': { date: '১২/১০/২০২৬', day: 'সোমবার' },
  'গণিত': { date: '১৯/০৫/২০২৪', day: 'মঙ্গলবার' },
  'গণিত ১ম পত্র': { date: '১৯/০৫/২০২৪', day: 'মঙ্গলবার' },
  'গণিত ২য় পত্র': { date: '১৯/০৫/২০২৪', day: 'মঙ্গলবার' },
  'উচ্চতর গণিত': { date: '১৯/০৫/২০২৪', day: 'মঙ্গলবার' },
  'উচ্চতর গণিত ১ম পত্র': { date: '১৯/০৫/২০২৪', day: 'মঙ্গলবার' },
  'উচ্চতর গণিত ২য় পত্র': { date: '১৯/০৫/২০২৪', day: 'মঙ্গলবার' },
  'পৌরনীতি ও সুশাসন': { date: '১৬/০৫/২০২৪', day: 'শনিবার' },
  'অর্থনীতি': { date: '১৭/০৫/২০২৪', day: 'রবিবার' },
  'যুক্তিবিদ্যা': { date: '১৮/০৫/২০২৪', day: 'সোমবার' },
  'ইতিহাস': { date: '১৯/০৫/২০২৪', day: 'মঙ্গলবার' },
  'সংস্কৃতি': { date: '২০/০৫/২০২৪', day: 'বুধবার' },
  'সমাজকর্ম': { date: '২১/০৫/২০২৪', day: 'বৃহস্পতিবার' },
  'হিসাববিজ্ঞান': { date: '১৬/০৫/২০২৪', day: 'শনিবার' },
  'ব্যবসায় সংগঠন ও ব্যবস্থাপনা': { date: '১৭/০৫/২০২৪', day: 'রবিবার' },
  'উৎপাদন ব্যবস্থাপনা ও বিপণন': { date: '১৮/০৫/২০২৪', day: 'সোমবার' },
  'কৃষিশিক্ষা': { date: '২০/০৫/২০২৪', day: 'বুধবার' },
  'সংস্কৃত': { date: '২১/০৫/২০২৪', day: 'বৃহস্পতিবার' },
  'ভূগোল': { date: '২২/০৫/২০২৪', day: 'শুক্রবার' },
  'সমাজবিজ্ঞান': { date: '২৩/০৫/২০২৪', day: 'শনিবার' },
  'ফিন্যান্স, ব্যাংকিং ও বীমা': { date: '২৪/০৫/২০২৪', day: 'রবিবার' },
  'পরিসংখ্যান': { date: '২৫/০৫/২০২৪', day: 'সোমবার' },
};

