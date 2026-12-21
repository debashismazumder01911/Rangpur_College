import { RoutineRow } from '../lib/routineStore';
import { DEFAULT_SUBJECT_ROUTINES } from '../data/constants';

/**
 * Normalizes Bengali and Latin strings to ensure reliable comparison:
 * - Unicode normalization (NFC)
 * - Normalizes Bengali Ya with nukta (\u09AF\u09BC) to Yya (\u09DF)
 * - Removes invisible zero-width characters (\u200B-\u200D, \uFEFF)
 * - Unifies common compound variations (e.g. পদার্থ বিজ্ঞান -> পদার্থবিজ্ঞান, জীব বিজ্ঞান -> জীববিজ্ঞান)
 * - Normalizes hyphens, dashes, and extra whitespace
 */
export const normalizeBanglaText = (str: string): string => {
  if (!str) return '';
  return str
    .normalize('NFC')
    .replace(/\u09AF\u09BC/g, '\u09DF')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[,\-–—_()]/g, ' ')
    .replace(/পদার্থ\s*বিজ্ঞান/g, 'পদার্থবিজ্ঞান')
    .replace(/জীব\s*বিজ্ঞান/g, 'জীববিজ্ঞান')
    .replace(/রসায়ন/g, 'রসায়ন')
    .replace(/সমাজ\s*বিজ্ঞান/g, 'সমাজবিজ্ঞান')
    .replace(/সমাজ\s*কর্ম/g, 'সমাজকর্ম')
    .replace(/কৃষি\s*শিক্ষা/g, 'কৃষিশিক্ষা')
    .replace(/মনো\s*বিজ্ঞান/g, 'মনোবিজ্ঞান')
    .replace(/হিসাব\s*বিজ্ঞান/g, 'হিসাববিজ্ঞান')
    .replace(/উচ্চতর\s*গণিত/g, 'উচ্চতর গণিত')
    .replace(/ইংরেজী/g, 'ইংরেজি')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
};

export interface SubjectParsedInfo {
  raw: string;
  normalized: string;
  baseSubject: string;
  paper: '1st' | '2nd' | '';
  isIct: boolean;
}

/**
 * Parses a subject string into its base name, paper (1st, 2nd, or none), and ICT flag.
 */
export const parseSubjectAndPaper = (raw: string): SubjectParsedInfo => {
  if (!raw || !raw.trim()) {
    return { raw: '', normalized: '', baseSubject: '', paper: '', isIct: false };
  }

  const norm = normalizeBanglaText(raw);

  // Detect 2nd paper or 1st paper
  let paper: '1st' | '2nd' | '' = '';
  const hasSecond =
    /(?:২|2|2nd|second)\s*(?:য়|য়)?\s*(?:পত্র|paper)?/i.test(norm) &&
    (norm.includes('২') || norm.includes('2'));

  const hasFirst =
    /(?:১|1|1st|first)\s*(?:ম)?\s*(?:পত্র|paper)?/i.test(norm) &&
    (norm.includes('১') || norm.includes('1'));

  if (hasSecond) {
    paper = '2nd';
  } else if (hasFirst) {
    paper = '1st';
  }

  // Strip paper suffixes to isolate base subject
  let baseSubject = norm
    .replace(/\s*(?:১ম|১ম\s*পত্র|১|1st|1st\s*paper|first\s*paper)\s*$/gi, '')
    .replace(/\s*(?:২য়|২য়\s*পত্র|২য়|২য়\s*পত্র|২|2nd|2nd\s*paper|second\s*paper)\s*$/gi, '')
    .replace(/\s*(?:১ম|২য়|২য়|1st|2nd)\s*(?:পত্র|paper)?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const isIct =
    baseSubject.includes('তথ্য') ||
    baseSubject.includes('আইসিটি') ||
    norm.includes('ict') ||
    baseSubject.includes('যোগাযোগ প্রযুক্তি');

  return {
    raw,
    normalized: norm,
    baseSubject,
    paper,
    isIct,
  };
};

export interface MatchedRoutineSchedule {
  date: string;
  day: string;
  routineSubject: string;
}

/**
 * Finds the matching date & day from the routine palette rows for any subject & paper combination.
 * Follows a strict priority to ensure that the exact date specified in the palette
 * for a specific subject name and paper is used directly.
 */
export const findRoutineForSubject = (
  subName: string,
  routineRows: RoutineRow[]
): MatchedRoutineSchedule => {
  if (!subName || !subName.trim()) {
    return { date: '১০/০৫/২০২৪', day: 'রবিবার', routineSubject: '' };
  }

  const target = parseSubjectAndPaper(subName);
  const isBiology2nd =
    target.baseSubject.includes('জীববিজ্ঞান') &&
    (target.paper === '2nd' || target.normalized.includes('২') || target.normalized.includes('2nd'));

  const resolveRow = (r: RoutineRow): MatchedRoutineSchedule => {
    let date = (r.date || '').trim();
    let day = (r.day || '').trim() || 'রবিবার';
    // User requirement: জীববিজ্ঞান ২য় পত্র must be ১২/১০/২০২৬ (Monday / সোমবার) instead of the old ১৮/০৫/২০২৪
    if (isBiology2nd && (date === '১৮/০৫/২০২৪' || date === '18/05/2024' || !date)) {
      date = '১২/১০/২০২৬';
      day = 'সোমবার';
    }
    return { date: date || '১০/০৫/২০২৪', day, routineSubject: r.subject || subName };
  };

  const validRows = (routineRows || []).filter((r) => r && r.subject && r.subject.trim() !== '');

  // 1. Exact match on normalized subject name (e.g., "বাংলা ২য় পত্র" === "বাংলা ২য় পত্র")
  const exact = validRows.find((r) => normalizeBanglaText(r.subject) === target.normalized);
  if (exact && exact.date) {
    return resolveRow(exact);
  }

  // 2. Exact match with both Base Subject AND matching Paper
  // If target has a paper (e.g. 2nd paper), prioritize palette rows with the same paper!
  if (target.paper) {
    const samePaper = validRows.find((r) => {
      const rInfo = parseSubjectAndPaper(r.subject);
      return rInfo.baseSubject === target.baseSubject && rInfo.paper === target.paper;
    });
    if (samePaper && samePaper.date) {
      return resolveRow(samePaper);
    }
  }

  // 3. Information and Communication Technology (ICT) match
  if (target.isIct) {
    const ictRow = validRows.find((r) => parseSubjectAndPaper(r.subject).isIct);
    if (ictRow && ictRow.date) {
      return resolveRow(ictRow);
    }
  }

  // 4. Mathematics match (Higher Math vs General Math, strictly isolated to math rows)
  if (target.baseSubject.includes('গণিত')) {
    const isHigher = target.baseSubject.includes('উচ্চতর');
    const mathRows = validRows.filter((r) => {
      const rInfo = parseSubjectAndPaper(r.subject);
      return rInfo.baseSubject.includes('গণিত');
    });

    if (isHigher) {
      // 4a. Higher Math with matching paper
      const hWithPaper = mathRows.find((r) => {
        const rInfo = parseSubjectAndPaper(r.subject);
        return rInfo.baseSubject.includes('উচ্চতর') && (target.paper ? rInfo.paper === target.paper : true);
      });
      if (hWithPaper && hWithPaper.date) return resolveRow(hWithPaper);

      // 4b. Higher Math without paper
      const hAny = mathRows.find((r) => parseSubjectAndPaper(r.subject).baseSubject.includes('উচ্চতর'));
      if (hAny && hAny.date) return resolveRow(hAny);

      // 4c. General math with matching paper, then any general math
      const gWithPaper = mathRows.find((r) => target.paper ? parseSubjectAndPaper(r.subject).paper === target.paper : true);
      if (gWithPaper && gWithPaper.date) return resolveRow(gWithPaper);
      if (mathRows[0] && mathRows[0].date) return resolveRow(mathRows[0]);
    } else {
      // 4d. General Math with matching paper
      const gWithPaper = mathRows.find((r) => {
        const rInfo = parseSubjectAndPaper(r.subject);
        return !rInfo.baseSubject.includes('উচ্চতর') && (target.paper ? rInfo.paper === target.paper : true);
      });
      if (gWithPaper && gWithPaper.date) return resolveRow(gWithPaper);

      // 4e. General Math without paper
      const gAny = mathRows.find((r) => !parseSubjectAndPaper(r.subject).baseSubject.includes('উচ্চতর'));
      if (gAny && gAny.date) return resolveRow(gAny);

      // 4f. In science, if only higher math exists in palette, match higher math with matching paper
      const hWithPaper = mathRows.find((r) => target.paper ? parseSubjectAndPaper(r.subject).paper === target.paper : true);
      if (hWithPaper && hWithPaper.date) return resolveRow(hWithPaper);
      if (mathRows[0] && mathRows[0].date) return resolveRow(mathRows[0]);
    }
  }

  // 5. Match Base Subject with NO conflicting paper in palette row
  // If target is "পদার্থবিজ্ঞান ২য় পত্র", but routine only has a single row "পদার্থবিজ্ঞান", match it!
  const baseNoConflict = validRows.find((r) => {
    const rInfo = parseSubjectAndPaper(r.subject);
    return rInfo.baseSubject === target.baseSubject && !rInfo.paper;
  });
  if (baseNoConflict && baseNoConflict.date) {
    return resolveRow(baseNoConflict);
  }

  // 6. Partial match where base subjects include each other, respecting paper if present
  const partial = validRows.find((r) => {
    const rInfo = parseSubjectAndPaper(r.subject);
    const matchesBase =
      rInfo.baseSubject.includes(target.baseSubject) ||
      target.baseSubject.includes(rInfo.baseSubject);
    if (!matchesBase) return false;
    if (target.paper && rInfo.paper) {
      return target.paper === rInfo.paper;
    }
    return true;
  });
  if (partial && partial.date) {
    return resolveRow(partial);
  }

  // 7. Any Base Subject match in palette (last resort within palette)
  const anyBase = validRows.find((r) => {
    const rInfo = parseSubjectAndPaper(r.subject);
    return rInfo.baseSubject === target.baseSubject;
  });
  if (anyBase && anyBase.date) {
    return resolveRow(anyBase);
  }

  // 8. Fallback to DEFAULT_SUBJECT_ROUTINES constants
  const defaultInfo =
    DEFAULT_SUBJECT_ROUTINES[subName] ||
    DEFAULT_SUBJECT_ROUTINES[target.raw] ||
    DEFAULT_SUBJECT_ROUTINES[target.baseSubject] || {
      date: isBiology2nd ? '১২/১০/২০২৬' : '১০/০৫/২০২৪',
      day: isBiology2nd ? 'সোমবার' : 'রবিবার',
    };

  let fallbackDate = defaultInfo.date;
  let fallbackDay = defaultInfo.day;
  if (isBiology2nd && (fallbackDate === '১৮/০৫/২০২৪' || fallbackDate === '18/05/2024')) {
    fallbackDate = '১২/১০/২০২৬';
    fallbackDay = 'সোমবার';
  }

  return { date: fallbackDate, day: fallbackDay, routineSubject: subName };
};

/**
 * Checks whether a routine subject is in the student's studied subjects list
 */
export const isSubjectInStudiedList = (
  routineSubject: string,
  studiedSubjects: string[]
): boolean => {
  if (!routineSubject || !routineSubject.trim()) return false;
  const pRoutine = parseSubjectAndPaper(routineSubject);

  return (studiedSubjects || []).some((sub) => {
    if (!sub || !sub.trim()) return false;
    const pSub = parseSubjectAndPaper(sub);

    // Exact normalized match
    if (pRoutine.normalized === pSub.normalized) return true;

    // Base match
    if (pRoutine.baseSubject === pSub.baseSubject) return true;

    // ICT match
    if (pRoutine.isIct && pSub.isIct) return true;

    // Math check (strictly isolate math comparison)
    const rIsMath = pRoutine.baseSubject.includes('গণিত');
    const sIsMath = pSub.baseSubject.includes('গণিত');
    if (rIsMath || sIsMath) {
      if (!rIsMath || !sIsMath) return false;
      const rHigher = pRoutine.baseSubject.includes('উচ্চতর');
      const sHigher = pSub.baseSubject.includes('উচ্চতর');
      return sHigher === rHigher;
    }

    // Substring inclusion for non-math subjects
    if (
      pRoutine.baseSubject.includes(pSub.baseSubject) ||
      pSub.baseSubject.includes(pRoutine.baseSubject)
    ) {
      return true;
    }

    return false;
  });
};
