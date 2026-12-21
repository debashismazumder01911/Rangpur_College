import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { StudentRecord } from '../types';
import { CollegeInfoData } from '../lib/firebase';
import { RoutineRow } from '../lib/routineStore';

export interface ExportPdfOptions {
  students: StudentRecord[];
  collegeInfo: CollegeInfoData;
  examName: string;
  examPaper: string;
  year: string;
  session?: string;
  startDate?: string;
  endDate?: string;
  marginMm?: number; // Equal margin in mm for top, bottom, left, right (default: 8mm)
  getStudentStudiedSubjects: (student: StudentRecord) => string[];
  getStudentAttendanceRoutineRows: (student: StudentRecord) => {
    id: string;
    date: string;
    day: string;
    baseSubject: string;
    paper: string;
    subject: string;
  }[];
  isSubjectInStudiedList: (routineSubject: string, studiedSubjects: string[]) => boolean;
}

// Helper to convert English digits to Bengali numerals
export const toBengaliNumerals = (num: number | string): string => {
  const bnDigits: { [key: string]: string } = {
    '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
    '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
  };
  return String(num ?? '').replace(/\d/g, (d) => bnDigits[d] || d);
};

/**
 * Builds clean, standalone A4-ready HTML for the attendance cards
 * Guaranteed: Each A4 page contains exactly 2 attendance cards,
 * with each card occupying an exact 148.5mm half of the 297mm A4 page.
 * Cutting horizontally across the exact 148.5mm middle line produces two identical, equal cards.
 * Margins on top, bottom, left, and right of the A4 sheet are strictly identical.
 */
export const buildCleanAttendanceCardsHtml = ({
  students,
  collegeInfo,
  examName,
  examPaper,
  year,
  session,
  marginMm = 8,
  getStudentStudiedSubjects,
  getStudentAttendanceRoutineRows,
  isSubjectInStudiedList,
}: ExportPdfOptions): string => {
  // Pair students in chunks of 2 for A4 portrait
  const pairs: StudentRecord[][] = [];
  for (let i = 0; i < students.length; i += 2) {
    pairs.push(students.slice(i, i + 2));
  }

  // Single card renderer with exquisite academic formatting and robust layout
  const renderCardHtml = (student: StudentRecord): string => {
    const studiedSubjects = getStudentStudiedSubjects(student);
    const routineRows = getStudentAttendanceRoutineRows(student);
    const studiedListStr = studiedSubjects.join(', ') || 'নির্ধারিত নয়';
    const fourthSub = student.fourthSubject || 'নাই';

    const rowsHtml = routineRows
      .map((rItem, rIdx) => {
        const isFourth =
          Boolean(student.fourthSubject) &&
          (student.fourthSubject as string) !== 'নাই' &&
          Boolean(rItem.baseSubject) &&
          isSubjectInStudiedList(rItem.baseSubject, [(student.fourthSubject as string) || '']);

        return `
        <tr style="border-bottom: 1px solid #0f172a; ${
          isFourth ? 'background-color: #f0fdf4;' : ''
        }">
          <td style="padding: 2px 4px; border-right: 1px solid #0f172a; text-align: center; font-family: monospace; font-weight: bold; font-size: 11px; vertical-align: middle;">
            ${rIdx + 1}
          </td>
          <td style="padding: 2px 8px; border-right: 1px solid #0f172a; font-weight: 600; font-size: 10.5px; text-align: left; vertical-align: middle;">
            <span>${rItem.subject}</span>
            ${
              isFourth
                ? `<span style="font-size: 8.5px; color: #166534; font-weight: bold; margin-left: 4px;">(৪র্থ বিষয়)</span>`
                : ''
            }
          </td>
          <td style="padding: 2px 4px; border-right: 1px solid #0f172a; text-align: center; font-family: monospace; font-size: 10.5px; font-weight: bold; vertical-align: middle;">
            ${rItem.date}
          </td>
          <td style="padding: 2px 4px; border-right: 1px solid #0f172a; text-align: center; font-size: 10.5px; font-weight: 500; vertical-align: middle;">
            ${rItem.day}
          </td>
          <td style="padding: 2px 4px; border-right: 1px solid #0f172a; width: 125px; vertical-align: middle;"></td>
          <td style="padding: 2px 4px; width: 135px; vertical-align: middle;"></td>
        </tr>
      `;
      })
      .join('');

    return `
    <div class="attendance-card" style="border: 2px solid #0f172a; border-radius: 4px; padding: 6px 10px; box-sizing: border-box; background: #ffffff; width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: space-between; page-break-inside: avoid; break-inside: avoid;">
      <!-- 1. Header (College Name, Title Badge, Location, Meta Strip) -->
      <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 4px; margin-bottom: 4px;">
        <div style="font-size: 18px; font-weight: 800; font-family: 'SolaimanLipi', 'Noto Sans Bengali', serif; color: #0f172a; line-height: 1.2;">
          ${collegeInfo.name}
        </div>
        <div style="display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 2px;">
          <span style="background: #0f172a; color: #ffffff; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 2px; font-family: monospace; padding: 1.5px 12px; border-radius: 9999px;">
            ATTENDANCE CARD • উপস্থিতি পত্র
          </span>
          <span style="font-size: 10.5px; font-weight: 700; color: #334155;">
            ${collegeInfo.location}
          </span>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #cbd5e1; margin-top: 4px; padding-top: 3px; font-size: 10px; font-weight: 700; color: #000000;">
          <span>পরীক্ষার নাম: <strong style="color: #000000; font-weight: 800;">${examName}</strong></span>
          <span>শিক্ষাবর্ষ: <strong style="color: #000000; font-family: monospace; font-weight: 800;">${student.session || student.year || '২০২৫-২০২৬'}</strong></span>
          <span>সাল: <strong style="color: #000000; font-family: monospace; font-weight: 800;">${year}</strong></span>
          <span>বিভাগ: <strong style="color: #000000; font-weight: 800;">${student.department}</strong></span>
        </div>
      </div>

      <!-- 2. Student Profile Information Box -->
      <div style="background-color: #f8fafc; border: 1.5px solid #0f172a; padding: 4px 8px; border-radius: 4px; margin-bottom: 4px; font-size: 10px;">
        <div style="display: grid; grid-template-columns: 2fr 1.1fr 1.3fr 1.1fr; gap: 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin-bottom: 3px;">
          <div>
            <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শিক্ষার্থীর নাম:</span>
            <strong style="color: #000000; font-size: 11px; font-weight: 800; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block;">${student.studentName}</strong>
          </div>
          <div>
            <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শ্রেণির রোল:</span>
            <strong style="color: #000000; font-size: 11.5px; font-weight: 800; font-family: monospace; display: block;">${student.classRoll}</strong>
          </div>
          <div>
            <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">রেজিস্ট্রেশন নম্বর:</span>
            <strong style="color: #000000; font-size: 10.5px; font-weight: 800; font-family: monospace; display: block;">${student.regNo}</strong>
          </div>
          <div>
            <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শাখা / গ্রুপ:</span>
            <strong style="color: #000000; font-size: 10.5px; font-weight: 800; display: block;">${student.department}</strong>
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 9.5px;">
          <div style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-right: 8px;">
            <span style="color: #000000; font-weight: 800;">পঠিত বিষয়সমূহ: </span>
            <strong style="color: #000000; font-weight: 800;">${studiedListStr}</strong>
          </div>
          <div style="white-space: nowrap; display: flex; align-items: center; gap: 6px;">
            <span><span style="color: #000000; font-weight: 800;">৪র্থ বিষয়: </span><strong style="color: #000000; font-weight: 800;">${fourthSub}</strong></span>
            <span style="background: #e2e8f0; padding: 1px 5px; border-radius: 3px; font-weight: 800; color: #000000; font-size: 9px; border: 1px solid #94a3b8;">
              মোট: ৭টি
            </span>
          </div>
        </div>
      </div>

      <!-- 3. Routine Table Container (৬ কলাম বিশিষ্ট উপস্থিতি তালিকা) -->
      <div style="flex: 1; display: flex; flex-direction: column; min-height: 0; margin-top: 2px;">
        <table style="width: 100%; height: 100%; border-collapse: collapse; border: 1.5px solid #0f172a; font-size: 10px;">
          <thead>
            <tr style="background-color: #f1f5f9; color: #0f172a; font-weight: bold; border-bottom: 1.5px solid #0f172a; text-align: center; height: 21px;">
              <th style="padding: 2px 4px; border-right: 1px solid #0f172a; width: 34px;">ক্রম</th>
              <th style="padding: 2px 8px; border-right: 1px solid #0f172a; text-align: left;">বিষয়ের নাম ও পত্র</th>
              <th style="padding: 2px 4px; border-right: 1px solid #0f172a; width: 80px;">তারিখ</th>
              <th style="padding: 2px 4px; border-right: 1px solid #0f172a; width: 68px;">বার</th>
              <th style="padding: 2px 4px; border-right: 1px solid #0f172a; width: 125px;">শিক্ষার্থীর স্বাক্ষর</th>
              <th style="padding: 2px 4px; width: 135px;">কক্ষ পরিদর্শকের স্বাক্ষর</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      </div>
    </div>
    `;
  };

  const pagesHtml = pairs
    .map((pair, pageIdx) => {
      const topStudent = pair[0];
      const bottomStudent = pair[1];

      return `
      <div class="print-page" style="width: 210mm; height: 297mm; max-height: 297mm; margin: 0 auto 12mm auto; padding: 0; box-sizing: border-box; background: #ffffff; position: relative; overflow: hidden; ${
        pageIdx < pairs.length - 1 ? 'page-break-after: always; break-after: page;' : ''
      }">
        <!-- Top Half Slot (Exact 50% = 148.5mm, strictly equal marginMm on all sides) -->
        <div class="card-slot-top" style="width: 210mm; height: 148.5mm; box-sizing: border-box; padding: ${marginMm}mm; display: flex; flex-direction: column; justify-content: center;">
          ${renderCardHtml(topStudent)}
        </div>

        <!-- Center Cutting Line (Exact 148.5mm from top) -->
        <div class="center-cutting-guide" style="position: absolute; top: 148.5mm; left: 0; width: 100%; transform: translateY(-50%); z-index: 20; pointer-events: none;">
          <div style="width: 100%; border-top: 1.5px dashed #475569; position: relative; text-align: center;">
            <span style="position: absolute; top: -8px; left: 50%; transform: translateX(-50%); background: #ffffff; padding: 0 10px; font-size: 8.5px; color: #334155; font-family: monospace; font-weight: bold; white-space: nowrap;">
              ✂ কেটে পৃথক করুন (A4 পেজের ৫০% অর্ধেক কাটিং লাইন - ২টি সমান কার্ড) ✂
            </span>
          </div>
        </div>

        <!-- Bottom Half Slot (Exact 50% = 148.5mm, strictly equal marginMm on all sides) -->
        <div class="card-slot-bottom" style="width: 210mm; height: 148.5mm; box-sizing: border-box; padding: ${marginMm}mm; display: flex; flex-direction: column; justify-content: center;">
          ${
            bottomStudent
              ? renderCardHtml(bottomStudent)
              : `
              <div style="height: 100%; border: 1.5px dashed #cbd5e1; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #94a3b8; font-size: 11px;">
                (ফাঁকা অংশ - কোনো পরীক্ষার্থী নেই)
              </div>
            `
          }
        </div>
      </div>
    `;
    })
    .join('');

  const sessionTag =
    session &&
    session !== 'সকল শিক্ষাবর্ষ' &&
    session !== 'all'
      ? `_${session.replace(/\s+/g, '_')}`
      : '';
  const docTitle = `Attendance_Cards_রংপুর_কলেজ_${examName}_${students.length}জন${sessionTag}_${year}`;

  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${docTitle}</title>
  <link href="https://fonts.maateen.me/solaiman-lipi/font.css" rel="stylesheet" />
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      color: #0f172a;
      font-family: 'SolaimanLipi', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    @page {
      size: A4 portrait;
      margin: 0;
    }
    .print-page {
      page-break-after: always !important;
      break-after: page !important;
      box-sizing: border-box;
      background: #ffffff;
    }
    .print-page:last-child {
      page-break-after: auto !important;
      break-after: auto !important;
    }
    .attendance-card {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .no-print-toolbar {
      position: sticky;
      top: 0;
      z-index: 999;
      background: #0f172a;
      color: #ffffff;
      padding: 12px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      font-family: system-ui, sans-serif;
    }
    .btn-print {
      background: #059669;
      color: #ffffff;
      border: none;
      padding: 8px 18px;
      border-radius: 8px;
      font-weight: bold;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn-print:hover { background: #10b981; }
    @media print {
      .no-print-toolbar { display: none !important; }
      body { background: #ffffff !important; }
      .print-page { padding: 0 !important; margin: 0 !important; }
    }
  </style>
</head>
<body>
  <div class="no-print-toolbar">
    <div style="display: flex; align-items: center; gap: 10px;">
      <span style="font-weight: bold; font-size: 14px;">📋 ${collegeInfo.name} - অ্যাটেনডেন্স কার্ড</span>
      <span style="font-size: 12px; color: #94a3b8;">(${students.length} জন শিক্ষার্থী • ${pairs.length} টি A4 পাতা)</span>
    </div>
    <div style="display: flex; gap: 10px;">
      <button class="btn-print" onclick="window.print()">
        🖨️ এখনই প্রিন্ট করুন / Save as PDF
      </button>
    </div>
  </div>
  <div id="print-root">
    ${pagesHtml}
  </div>
</body>
</html>`;
};

/**
 * Download as Standalone A4 Printable HTML file
 */
export const downloadStandalonePrintHtml = (options: ExportPdfOptions): void => {
  const html = buildCleanAttendanceCardsHtml(options);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const sessionTag =
    options.session &&
    options.session !== 'সকল শিক্ষাবর্ষ' &&
    options.session !== 'all'
      ? `_${options.session.replace(/\s+/g, '_')}`
      : '';
  const sanitizedExam = (options.examName || 'Exam').replace(/\s+/g, '_');
  link.download = `Attendance_Cards_রংপুর_কলেজ_${sanitizedExam}_${options.students.length}জন${sessionTag}_${options.year}.html`;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1000);
};

/**
 * Trigger print via hidden iframe (bypasses iframe restrictions and popup blockers)
 */
export const printWithHiddenIframe = (options: ExportPdfOptions): Promise<boolean> => {
  return new Promise((resolve) => {
    try {
      const existing = document.getElementById('hidden-print-iframe');
      if (existing) {
        existing.remove();
      }

      const iframe = document.createElement('iframe');
      iframe.id = 'hidden-print-iframe';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden';
      document.body.appendChild(iframe);

      const html = buildCleanAttendanceCardsHtml(options);
      const doc = iframe.contentWindow?.document;
      if (!doc) {
        iframe.remove();
        resolve(false);
        return;
      }

      doc.open();
      doc.write(html);
      doc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          resolve(true);
        } catch (err) {
          console.warn('Iframe print failed:', err);
          resolve(false);
        } finally {
          setTimeout(() => {
            iframe.remove();
          }, 60000);
        }
      }, 500);
    } catch (err) {
      console.error('Error initiating hidden iframe print:', err);
      resolve(false);
    }
  });
};

/**
 * Direct Client-Side PDF Generation using html2canvas and jsPDF.
 * Renders each A4 page (2 cards) individually into an A4 PDF page.
 * This guarantees 100% stability, never runs out of memory on 73+ students,
 * avoids giant canvas crashes, and directly downloads an official .pdf file.
 */
export const exportCardsToDirectPdf = async (
  options: ExportPdfOptions,
  onProgress?: (msg: string) => void
): Promise<boolean> => {
  let tempWrapper: HTMLDivElement | null = null;
  try {
    if (onProgress) onProgress('PDF প্রস্তুত হচ্ছে... পাতা বিন্যাস করা হচ্ছে');

    // Pair students in chunks of 2 for A4 portrait
    const pairs: StudentRecord[][] = [];
    for (let i = 0; i < options.students.length; i += 2) {
      pairs.push(options.students.slice(i, i + 2));
    }

    const totalPages = pairs.length;
    if (totalPages === 0) {
      if (onProgress) onProgress('কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি!');
      return false;
    }

    // Initialize jsPDF document (A4 portrait, mm)
    const doc = new jsPDF({
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait',
      compress: true,
    });

    // Hidden host element to mount and render one page at a time
    tempWrapper = document.createElement('div');
    tempWrapper.id = 'pdf-render-temp-host';
    tempWrapper.style.position = 'fixed';
    tempWrapper.style.left = '-10000px';
    tempWrapper.style.top = '0';
    tempWrapper.style.width = '794px'; // ~210mm at 96 DPI
    tempWrapper.style.backgroundColor = '#ffffff';
    tempWrapper.style.zIndex = '-9999';
    tempWrapper.style.opacity = '1';
    tempWrapper.style.pointerEvents = 'none';
    document.body.appendChild(tempWrapper);

    // Calculate equal margins in pixels for 794px x 1123px A4 canvas
    const marginMm = options.marginMm ?? 8;
    const marginPx = Math.round((marginMm / 210) * 794); // e.g., 30px for 8mm, completely equal on all 4 sides

    // Render page by page
    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const pair = pairs[pageIdx];
      const startRoll = pair[0]?.classRoll;
      const endRoll = pair[pair.length - 1]?.classRoll;
      if (onProgress) {
        onProgress(`PDF তৈরি হচ্ছে... পাতা ${pageIdx + 1}/${totalPages} (রোল: ${startRoll} হতে ${endRoll})`);
      }

      // Build single card HTML for direct canvas rendering
      const renderDirectCard = (student: StudentRecord): string => {
        const studiedSubjects = options.getStudentStudiedSubjects(student);
        const routineRows = options.getStudentAttendanceRoutineRows(student);
        const studiedListStr = studiedSubjects.join(', ') || 'নির্ধারিত নয়';
        const fourthSub = student.fourthSubject || 'নাই';

        const rowsHtml = routineRows
          .map((rItem, rIdx) => {
            const isFourth =
              Boolean(student.fourthSubject) &&
              (student.fourthSubject as string) !== 'নাই' &&
              Boolean(rItem.baseSubject) &&
              options.isSubjectInStudiedList(rItem.baseSubject, [(student.fourthSubject as string) || '']);

            return `
            <tr style="border-bottom: 1.5px solid #0f172a; ${
              isFourth ? 'background-color: #f0fdf4;' : ''
            }">
              <td style="padding: 2px 4px; border-right: 1.5px solid #0f172a; text-align: center; font-family: monospace; font-weight: bold; font-size: 11px; vertical-align: middle;">
                ${rIdx + 1}
              </td>
              <td style="padding: 2px 8px; border-right: 1.5px solid #0f172a; font-weight: bold; font-size: 10.5px; text-align: left; vertical-align: middle;">
                <span>${rItem.subject}</span>
                ${
                  isFourth
                    ? `<span style="font-size: 8.5px; color: #166534; font-weight: bold; margin-left: 4px;">(৪র্থ বিষয়)</span>`
                    : ''
                }
              </td>
              <td style="padding: 2px 4px; border-right: 1.5px solid #0f172a; text-align: center; font-family: monospace; font-weight: bold; font-size: 10.5px; vertical-align: middle;">
                ${rItem.date}
              </td>
              <td style="padding: 2px 4px; border-right: 1.5px solid #0f172a; text-align: center; font-size: 10.5px; font-weight: 500; vertical-align: middle;">
                ${rItem.day}
              </td>
              <td style="padding: 2px 4px; border-right: 1.5px solid #0f172a; width: 125px; vertical-align: middle;"></td>
              <td style="padding: 2px 4px; width: 135px; vertical-align: middle;"></td>
            </tr>
          `;
          })
          .join('');

        return `
        <div style="border: 2px solid #0f172a; border-radius: 4px; padding: 6px 10px; box-sizing: border-box; background: #ffffff; width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: space-between;">
          <!-- 1. Header (College Name, Title Badge, Location, Meta Strip) -->
          <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 4px; margin-bottom: 4px;">
            <div style="font-size: 18px; font-weight: 800; font-family: 'SolaimanLipi', 'Noto Sans Bengali', serif; color: #0f172a; line-height: 1.2;">
              ${options.collegeInfo.name}
            </div>
            <div style="display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 2px;">
              <span style="background: #0f172a; color: #ffffff; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 2px; font-family: monospace; padding: 1.5px 12px; border-radius: 9999px;">
                ATTENDANCE CARD • উপস্থিতি পত্র
              </span>
              <span style="font-size: 10.5px; font-weight: 700; color: #334155;">
                ${options.collegeInfo.location}
              </span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #cbd5e1; margin-top: 4px; padding-top: 3px; font-size: 10px; font-weight: 700; color: #000000;">
              <span>পরীক্ষার নাম: <strong style="color: #000000; font-weight: 800;">${options.examName}</strong></span>
              <span>শিক্ষাবর্ষ: <strong style="color: #000000; font-family: monospace; font-weight: 800;">${student.session || student.year || '২০২৫-২০২৬'}</strong></span>
              <span>সাল: <strong style="color: #000000; font-family: monospace; font-weight: 800;">${options.year}</strong></span>
              <span>বিভাগ: <strong style="color: #000000; font-weight: 800;">${student.department}</strong></span>
            </div>
          </div>

          <!-- 2. Student Profile Information Box -->
          <div style="background-color: #f8fafc; border: 1.5px solid #0f172a; padding: 4px 8px; border-radius: 4px; margin-bottom: 4px; font-size: 10px;">
            <div style="display: grid; grid-template-columns: 2fr 1.1fr 1.3fr 1.1fr; gap: 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin-bottom: 3px;">
              <div>
                <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শিক্ষার্থীর নাম:</span>
                <strong style="color: #000000; font-size: 11px; font-weight: 800; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block;">${student.studentName}</strong>
              </div>
              <div>
                <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শ্রেণির রোল:</span>
                <strong style="color: #000000; font-size: 11.5px; font-weight: 800; font-family: monospace; display: block;">${student.classRoll}</strong>
              </div>
              <div>
                <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">রেজিস্ট্রেশন নম্বর:</span>
                <strong style="color: #000000; font-size: 10.5px; font-weight: 800; font-family: monospace; display: block;">${student.regNo}</strong>
              </div>
              <div>
                <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শাখা / গ্রুপ:</span>
                <strong style="color: #000000; font-size: 10.5px; font-weight: 800; display: block;">${student.department}</strong>
              </div>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 9.5px;">
              <div style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-right: 8px;">
                <span style="color: #000000; font-weight: 800;">পঠিত বিষয়সমূহ: </span>
                <strong style="color: #000000; font-weight: 800;">${studiedListStr}</strong>
              </div>
              <div style="white-space: nowrap; display: flex; align-items: center; gap: 6px;">
                <span><span style="color: #000000; font-weight: 800;">৪র্থ বিষয়: </span><strong style="color: #000000; font-weight: 800;">${fourthSub}</strong></span>
                <span style="background: #e2e8f0; padding: 1px 5px; border-radius: 3px; font-weight: 800; color: #000000; font-size: 9px; border: 1px solid #94a3b8;">
                  মোট: ৭টি
                </span>
              </div>
            </div>
          </div>

          <!-- 3. Routine Table Container (৬ কলাম বিশিষ্ট উপস্থিতি তালিকা) -->
          <div style="flex: 1; display: flex; flex-direction: column; min-height: 0; margin-top: 2px;">
            <table style="width: 100%; height: 100%; border-collapse: collapse; border: 1.5px solid #0f172a; font-size: 10px;">
              <thead>
                <tr style="background-color: #f1f5f9; color: #0f172a; font-weight: bold; border-bottom: 1.5px solid #0f172a; text-align: center; height: 21px;">
                  <th style="padding: 2px 4px; border-right: 1.5px solid #0f172a; width: 34px;">ক্রম</th>
                  <th style="padding: 2px 8px; border-right: 1.5px solid #0f172a; text-align: left;">বিষয়ের নাম ও পত্র</th>
                  <th style="padding: 2px 4px; border-right: 1.5px solid #0f172a; width: 80px;">তারিখ</th>
                  <th style="padding: 2px 4px; border-right: 1.5px solid #0f172a; width: 68px;">বার</th>
                  <th style="padding: 2px 4px; border-right: 1.5px solid #0f172a; width: 125px;">শিক্ষার্থীর স্বাক্ষর</th>
                  <th style="padding: 2px 4px; width: 135px;">কক্ষ পরিদর্শকের স্বাক্ষর</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        </div>
        `;
      };

      const topStudent = pair[0];
      const bottomStudent = pair[1];

      // Mount into exact A4 dimension container (794px x 1123px at 96 DPI = 210mm x 297mm)
      // Top half = exactly 561.5px (148.5mm), Bottom half = exactly 561.5px (148.5mm)
      // Margins: Exactly equal marginPx on Top, Bottom, Left, and Right of the page
      // and between the cards and the center cutting line.
      tempWrapper.innerHTML = `
        <div style="width: 794px; height: 1123px; max-height: 1123px; box-sizing: border-box; background: #ffffff; color: #000000; font-family: 'SolaimanLipi', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif; position: relative; overflow: hidden;">
          
          <!-- Top Card Slot (Exact 50% = 561.5px, equal margins on all 4 sides) -->
          <div style="width: 794px; height: 561.5px; box-sizing: border-box; padding: ${marginPx}px; display: flex; flex-direction: column; justify-content: center;">
            ${renderDirectCard(topStudent)}
          </div>

          <!-- Center Cutting Guide Line (At exactly 561.5px / 148.5mm) -->
          <div style="position: absolute; top: 561.5px; left: 0; width: 100%; transform: translateY(-50%); z-index: 20; pointer-events: none;">
            <div style="width: 100%; border-top: 1.5px dashed #475569; position: relative; text-align: center;">
              <span style="position: absolute; top: -8px; left: 50%; transform: translateX(-50%); background: #ffffff; padding: 0 12px; font-size: 8.5px; color: #334155; font-family: monospace; font-weight: bold; white-space: nowrap;">
                ✂ কেটে পৃথক করুন (A4 পেজের ৫০% অর্ধেক কাটিং লাইন - ২টি সমান কার্ড) ✂
              </span>
            </div>
          </div>

          <!-- Bottom Card Slot (Exact 50% = 561.5px, equal margins on all 4 sides) -->
          <div style="width: 794px; height: 561.5px; box-sizing: border-box; padding: ${marginPx}px; display: flex; flex-direction: column; justify-content: center;">
            ${
              bottomStudent
                ? renderDirectCard(bottomStudent)
                : `
                <div style="height: 100%; border: 1.5px dashed #cbd5e1; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #94a3b8; font-size: 11px;">
                  (ফাঁকা অংশ - কোনো পরীক্ষার্থী নেই)
                </div>
              `
            }
          </div>

        </div>
      `;

      // Allow DOM to settle and styles to apply
      await new Promise((r) => setTimeout(r, 60));

      const canvas = await html2canvas(tempWrapper, {
        scale: 1.7, // Sharp resolution without overwhelming memory
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 794,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);

      if (pageIdx > 0) {
        doc.addPage('a4', 'portrait');
      }

      // Add full A4 image (210mm x 297mm)
      doc.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    if (onProgress) onProgress('PDF প্রস্তুত সম্পন্ন! ফাইল ডাউনলোড হচ্ছে...');

    const sessionTag =
      options.session &&
      options.session !== 'সকল শিক্ষাবর্ষ' &&
      options.session !== 'all'
        ? `_${options.session.replace(/\s+/g, '_')}`
        : '';
    const sanitizedExam = (options.examName || 'Exam').replace(/\s+/g, '_');
    const pdfFilename = `Attendance_Cards_রংপুর_কলেজ_${sanitizedExam}_${options.students.length}জন${sessionTag}_${options.year}.pdf`;

    doc.save(pdfFilename);

    if (onProgress) onProgress('PDF সফলভাবে ডাউনলোড হয়েছে!');
    return true;
  } catch (err) {
    console.error('Direct PDF export error:', err);
    if (onProgress) onProgress('সরাসরি PDF রেন্ডারিংয়ে ত্রুটি হয়েছে, অফলাইন ফাইলে ডাউনলোড করুন।');
    return false;
  } finally {
    if (tempWrapper && tempWrapper.parentNode) {
      tempWrapper.parentNode.removeChild(tempWrapper);
    }
  }
};

/* =========================================================================
 * ADMIT CARD EXPORT HELPERS (Direct PDF, Offline HTML, and Hidden Iframe)
 * ========================================================================= */

export interface ExportAdmitPdfOptions {
  students: StudentRecord[];
  collegeInfo: CollegeInfoData;
  examName: string;
  examPaper: string;
  year: string;
  session?: string;
  startDate?: string;
  endDate?: string;
  marginMm?: number;
  getStudentStudiedSubjects: (student: StudentRecord) => string[];
  getStudentAdmitRoutineRows: (student: StudentRecord) => RoutineRow[];
  isSubjectInStudiedList: (routineSubject: string, studiedSubjects: string[]) => boolean;
}

/**
 * Builds clean, standalone A4-ready HTML for the Admit cards
 * Formatted with exactly 2 cards per A4 page, split 50/50 horizontally (148.5mm each)
 * so cutting across the middle yields two identical, beautifully arranged admit cards.
 */
export const buildCleanAdmitCardsHtml = ({
  students,
  collegeInfo,
  examName,
  examPaper,
  year,
  session,
  startDate,
  endDate,
  marginMm = 7,
  getStudentStudiedSubjects,
  getStudentAdmitRoutineRows,
  isSubjectInStudiedList,
}: ExportAdmitPdfOptions): string => {
  // Pair students in chunks of 2 for A4 portrait
  const pairs: StudentRecord[][] = [];
  for (let i = 0; i < students.length; i += 2) {
    pairs.push(students.slice(i, i + 2));
  }

  const renderSingleAdmitCard = (student: StudentRecord): string => {
    const studiedSubjects = getStudentStudiedSubjects(student);
    const routineRows = getStudentAdmitRoutineRows(student);
    const studiedListStr = studiedSubjects.join(', ') || 'নির্ধারিত নয়';
    const fourthSub = student.fourthSubject || 'নাই';

    const rowsHtml = routineRows.length === 0
      ? `
        <tr style="height: 26px; border-bottom: 1px solid #000000;">
          <td colspan="4" style="text-align: center; color: #000000; font-weight: bold; font-style: italic; padding: 6px;">
            কোনো পরীক্ষার বিষয় তালিকাভুক্ত নেই
          </td>
        </tr>
      `
      : routineRows.map((rItem, rIdx) => {
          const isFourth =
            Boolean(student.fourthSubject) &&
            (student.fourthSubject as string) !== 'নাই' &&
            Boolean(rItem.subject) &&
            isSubjectInStudiedList(rItem.subject, [(student.fourthSubject as string) || '']);

          return `
            <tr style="height: 20px; border-bottom: 1px solid #000000; ${
              isFourth ? 'background-color: #f0fdf4;' : ''
            }">
              <td style="padding: 2px 4px; border-right: 1px solid #000000; text-align: center; font-family: monospace; font-weight: bold; font-size: 10.5px; vertical-align: middle; color: #000000;">
                ${rIdx + 1}
              </td>
              <td style="padding: 2px 8px; border-right: 1px solid #000000; font-weight: 800; font-size: 10.5px; text-align: left; vertical-align: middle; color: #000000;">
                <span>${rItem.subject}</span>
                ${
                  isFourth && !rItem.subject.includes('৪র্থ')
                    ? `<span style="font-size: 8.5px; color: #166534; font-weight: bold; margin-left: 4px;">(৪র্থ বিষয়)</span>`
                    : ''
                }
              </td>
              <td style="padding: 2px 4px; border-right: 1px solid #000000; text-align: center; font-family: monospace; font-size: 10.5px; font-weight: bold; vertical-align: middle; color: #000000;">
                ${rItem.date}
              </td>
              <td style="padding: 2px 4px; text-align: center; font-size: 10px; font-weight: 700; vertical-align: middle; color: #000000;">
                ${rItem.day}
              </td>
            </tr>
          `;
        }).join('');

    return `
      <div class="admit-card" style="border: 2px solid #000000; border-radius: 4px; padding: 6px 10px; box-sizing: border-box; background: #ffffff; width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: space-between; page-break-inside: avoid; break-inside: avoid;">
        <!-- 1. Header Section -->
        <div style="text-align: center; border-bottom: 2px solid #000000; padding-bottom: 3px; margin-bottom: 3px;">
          <div style="font-size: 17.5px; font-weight: 800; font-family: 'SolaimanLipi', 'Noto Sans Bengali', serif; color: #000000; line-height: 1.2;">
            ${collegeInfo.name}
          </div>
          <div style="display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 2px;">
            <span style="background: #000000; color: #ffffff; font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 2px; font-family: monospace; padding: 1px 12px; border-radius: 9999px;">
              ADMIT CARD • প্রবেশপত্র
            </span>
            <span style="font-size: 10px; font-weight: 700; color: #000000;">
              ${collegeInfo.location}
            </span>
          </div>
          <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #94a3b8; margin-top: 3px; padding-top: 3px; font-size: 9.5px; font-weight: 700; color: #000000;">
            <span>পরীক্ষার নাম: <strong style="color: #000000; font-weight: 800;">${examName}</strong></span>
            <span>শিক্ষাবর্ষ: <strong style="color: #000000; font-family: monospace; font-weight: 800;">${student.session || student.year || '২০২৫-২০২৬'}</strong></span>
            <span>সাল: <strong style="color: #000000; font-family: monospace; font-weight: 800;">${year}</strong></span>
            <span>শাখা / গ্রুপ: <strong style="color: #000000; font-weight: 800;">${student.department}</strong></span>
          </div>
        </div>

        <!-- 2. Student Info Box -->
        <div style="background-color: #f8fafc; border: 1.5px solid #000000; padding: 4px 8px; border-radius: 4px; margin-bottom: 3px; font-size: 9.5px; color: #000000;">
          <div style="display: grid; grid-template-columns: 2fr 1.1fr 1.3fr 1.1fr; gap: 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin-bottom: 3px;">
            <div>
              <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শিক্ষার্থীর নাম:</span>
              <strong style="color: #000000; font-size: 11px; font-weight: 800; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block;">${student.studentName}</strong>
            </div>
            <div>
              <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শ্রেণির রোল:</span>
              <strong style="color: #000000; font-size: 11.5px; font-weight: 800; font-family: monospace; display: block;">${student.classRoll}</strong>
            </div>
            <div>
              <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">রেজিস্ট্রেশন নম্বর:</span>
              <strong style="color: #000000; font-size: 10.5px; font-weight: 800; font-family: monospace; display: block;">${student.regNo}</strong>
            </div>
            <div>
              <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শাখা / গ্রুপ:</span>
              <strong style="color: #000000; font-size: 10.5px; font-weight: 800; display: block;">${student.department}</strong>
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; font-size: 9px;">
            <div style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-right: 8px;">
              <span style="color: #000000; font-weight: 800;">পঠিত বিষয়সমূহ: </span>
              <strong style="color: #000000; font-weight: 800;">${studiedListStr}</strong>
            </div>
            <div style="white-space: nowrap; display: flex; align-items: center; gap: 6px;">
              <span><span style="color: #000000; font-weight: 800;">৪র্থ বিষয়: </span><strong style="color: #000000; font-weight: 800;">${fourthSub}</strong></span>
              <span style="background: #e2e8f0; padding: 1px 5px; border-radius: 3px; font-weight: 800; color: #000000; font-size: 8.5px; border: 1px solid #94a3b8;">
                মোট: ${routineRows.length}টি
              </span>
            </div>
          </div>
        </div>

        <!-- 3. Routine Table -->
        <div style="display: flex; flex-direction: column; min-height: 0; margin-top: 1px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px; font-size: 9px; font-weight: 800; color: #000000;">
            <span>রুটিন ও পরীক্ষার বিষয়সূচি (তারিখ, বার ও বিষয়)</span>
            <span style="font-size: 8.5px; color: #000000; font-weight: 700;">মোট বিষয়: ${routineRows.length} টি</span>
          </div>

          <table style="width: 100%; border-collapse: collapse; border: 1.5px solid #000000; font-size: 9.5px;">
            <thead>
              <tr style="background-color: #f1f5f9; color: #000000; font-weight: bold; border-bottom: 1.5px solid #000000; text-align: center; height: 20px;">
                <th style="padding: 2px 4px; border-right: 1px solid #000000; width: 34px; color: #000000;">ক্রম</th>
                <th style="padding: 2px 8px; border-right: 1px solid #000000; text-align: left; color: #000000;">বিষয়ের নাম ও পত্র</th>
                <th style="padding: 2px 4px; border-right: 1px solid #000000; width: 90px; color: #000000;">তারিখ</th>
                <th style="padding: 2px 4px; width: 80px; color: #000000;">বার</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>
        </div>

        <!-- নিয়মাবলী (Rules / Instructions) -->
        <div style="margin-top: 3px; margin-bottom: 2px; border: 1px solid #000000; border-radius: 3px; padding: 4px 8px; background-color: #f8fafc; font-size: 9.5px; color: #000000; line-height: 1.4;">
          <div style="font-weight: 800; text-decoration: underline; margin-bottom: 3px; font-size: 10.5px; color: #000000;">নিয়মাবলী</div>
          <div style="display: flex; flex-direction: column; gap: 2px; font-weight: 700; color: #000000; font-size: 9.5px;">
            <div>(১) পরীক্ষা শুরুর ৩০ মিনিট পূর্বে পরীক্ষা কেন্দ্রে পৌছাবে।</div>
            <div>(২) পরীক্ষার ফিস বকেয়া থাকলে পরীক্ষা শুরুর পূর্বে জমা দিবে।</div>
            <div>(৩) পরীক্ষার হলে শিক্ষার্থীর নির্ধারিত কক্ষের নির্ধারিত আসন গ্রহন করবে।</div>
            <div>(৪) পরীক্ষা শুরুর পূর্বে প্রয়োজনীয় উপকরণ (কলম, পেন্সিল, রুলার,ক্যালকুলেটর) সাথে রাখবে।</div>
          </div>
        </div>

        <!-- নিয়মাবলী ও স্বাক্ষরের মধ্যবর্তী পর্যাপ্ত ফাঁকা স্থান (Large gap for signatures) -->
        <div style="flex: 1; min-height: 20px;"></div>

        <!-- 4. Signatures Section -->
        <div style="display: flex; justify-content: space-between; align-items: flex-end; padding-top: 6px; font-size: 9.5px; font-weight: 800; color: #000000;">
          <div style="text-align: center;">
            <div style="width: 145px; border-bottom: 1.5px dashed #000000; margin-bottom: 4px;"></div>
            <span>শ্রেণি শিক্ষকের স্বাক্ষর</span>
          </div>
          <div style="text-align: center;">
            <div style="width: 145px; border-bottom: 1.5px dashed #000000; margin-bottom: 4px;"></div>
            <span>পরীক্ষা আহবায়কের স্বাক্ষর</span>
          </div>
        </div>
      </div>
    `;
  };

  const pagesHtml = pairs
    .map((pair, pageIdx) => {
      const topStudent = pair[0];
      const bottomStudent = pair[1];

      return `
      <div class="print-page" style="width: 210mm; height: 297mm; max-height: 297mm; margin: 0 auto 12mm auto; padding: 0; box-sizing: border-box; background: #ffffff; position: relative; overflow: hidden; ${
        pageIdx < pairs.length - 1 ? 'page-break-after: always; break-after: page;' : ''
      }">
        <!-- Top Half Slot (Exact 50% = 148.5mm, strictly equal margin on all sides) -->
        <div class="card-slot-top" style="width: 210mm; height: 148.5mm; box-sizing: border-box; padding: ${marginMm}mm; display: flex; flex-direction: column; justify-content: center; overflow: hidden;">
          ${renderSingleAdmitCard(topStudent)}
        </div>

        <!-- Center Cutting Line (Exact 148.5mm from top - 50% midpoint of A4) -->
        <div class="center-cutting-guide" style="position: absolute; top: 148.5mm; left: 0; width: 100%; transform: translateY(-50%); z-index: 20; pointer-events: none;">
          <div style="width: 100%; border-top: 1.5px dashed #475569; position: relative; text-align: center;">
            <span style="position: absolute; top: -8px; left: 50%; transform: translateX(-50%); background: #ffffff; padding: 0 12px; font-size: 8.5px; color: #334155; font-family: monospace; font-weight: bold; white-space: nowrap;">
              ✂ কেটে পৃথক করুন (A4 পেজের ৫০% অর্ধেক কাটিং লাইন - ২টি সমান কার্ড) ✂
            </span>
          </div>
        </div>

        <!-- Bottom Half Slot (Exact 50% = 148.5mm, strictly equal margin on all sides) -->
        <div class="card-slot-bottom" style="width: 210mm; height: 148.5mm; box-sizing: border-box; padding: ${marginMm}mm; display: flex; flex-direction: column; justify-content: center; overflow: hidden;">
          ${
            bottomStudent
              ? renderSingleAdmitCard(bottomStudent)
              : `
              <div style="height: 100%; border: 1.5px dashed #cbd5e1; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #94a3b8; font-size: 11px;">
                (ফাঁকা অংশ - কোনো পরীক্ষার্থী নেই)
              </div>
            `
          }
        </div>
      </div>
    `;
    })
    .join('');

  const sessionTag = session && session !== 'সকল শিক্ষাবর্ষ' && session !== 'all'
    ? `_${session.replace(/\s+/g, '_')}`
    : '';
  const docTitle = `Admit_Cards_${collegeInfo.name}_${examName}${sessionTag}_${year}`;

  return `<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${docTitle}</title>
  <link href="https://fonts.maateen.me/solaiman-lipi/font.css" rel="stylesheet" />
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Bengali:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      color: #000000;
      font-family: 'SolaimanLipi', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    @page {
      size: A4 portrait;
      margin: 0;
    }
    .print-page {
      page-break-after: always !important;
      break-after: page !important;
      box-sizing: border-box;
      background: #ffffff;
      width: 210mm;
      height: 297mm;
      max-height: 297mm;
      overflow: hidden;
      position: relative;
    }
    .print-page:last-child {
      page-break-after: auto !important;
      break-after: auto !important;
    }
    .admit-card {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }
    .no-print-toolbar {
      position: sticky;
      top: 0;
      z-index: 999;
      background: #0f172a;
      color: #ffffff;
      padding: 12px 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      font-family: system-ui, sans-serif;
    }
    .btn-print {
      background: #059669;
      color: #ffffff;
      border: none;
      padding: 8px 18px;
      border-radius: 8px;
      font-weight: bold;
      font-size: 13px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .btn-print:hover { background: #10b981; }
    @media print {
      .no-print-toolbar { display: none !important; }
      body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
      }
      .print-page {
        margin: 0 !important;
        width: 210mm !important;
        height: 297mm !important;
        max-height: 297mm !important;
        page-break-after: always !important;
        break-after: page !important;
      }
      .print-page:last-child {
        page-break-after: auto !important;
        break-after: auto !important;
      }
    }
  </style>
</head>
<body>
  <div class="no-print-toolbar">
    <div style="display: flex; align-items: center; gap: 10px;">
      <span style="font-weight: bold; font-size: 14px;">🎓 ${collegeInfo.name} - অ্যাডমিট কার্ড (Admit Card)</span>
      <span style="font-size: 12px; color: #94a3b8;">(${students.length} জন শিক্ষার্থী • ${pairs.length} টি A4 পাতা • প্রতি পাতায় ২টি সমান কার্ড)</span>
    </div>
    <div style="display: flex; gap: 10px;">
      <button class="btn-print" onclick="window.print()">
        🖨️ এখনই প্রিন্ট করুন / Save as PDF
      </button>
    </div>
  </div>
  <div id="print-root">
    ${pagesHtml}
  </div>
</body>
</html>`;
};

/**
 * Download as Standalone A4 Printable HTML file for Admit Cards
 */
export const downloadStandaloneAdmitPrintHtml = (options: ExportAdmitPdfOptions): void => {
  const html = buildCleanAdmitCardsHtml(options);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const sanitizedExam = (options.examName || 'Exam').replace(/\s+/g, '_');
  const sessionTag = options.session && options.session !== 'সকল শিক্ষাবর্ষ' && options.session !== 'all'
    ? `_${options.session.replace(/\s+/g, '_')}`
    : '';
  link.download = `Admit_Cards_রংপুর_কলেজ_${sanitizedExam}${sessionTag}_${options.students.length}জন_${options.year}.html`;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1000);
};

/**
 * Trigger print via hidden iframe for Admit Cards
 */
export const printAdmitWithHiddenIframe = (options: ExportAdmitPdfOptions): Promise<boolean> => {
  return new Promise((resolve) => {
    try {
      const existing = document.getElementById('hidden-admit-print-iframe');
      if (existing) {
        existing.remove();
      }

      const iframe = document.createElement('iframe');
      iframe.id = 'hidden-admit-print-iframe';
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden';
      document.body.appendChild(iframe);

      const html = buildCleanAdmitCardsHtml(options);
      const doc = iframe.contentWindow?.document;
      if (!doc) {
        iframe.remove();
        resolve(false);
        return;
      }

      doc.open();
      doc.write(html);
      doc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
          resolve(true);
        } catch (err) {
          console.warn('Admit iframe print failed:', err);
          resolve(false);
        } finally {
          setTimeout(() => {
            iframe.remove();
          }, 60000);
        }
      }, 500);
    } catch (err) {
      console.error('Print iframe creation error:', err);
      resolve(false);
    }
  });
};

/**
 * Direct Client-Side PDF Generation for Admit Cards using html2canvas and jsPDF.
 * Renders each A4 page (2 admit cards) individually into an A4 PDF page.
 * Completely immune to canvas memory limits, smoothly handles 73+ students,
 * and saves an official .pdf file.
 */
export const exportAdmitCardsToDirectPdf = async (
  options: ExportAdmitPdfOptions,
  onProgress?: (statusMsg: string) => void
): Promise<boolean> => {
  let tempWrapper: HTMLDivElement | null = null;
  try {
    if (onProgress) onProgress('PDF প্রস্তুত হচ্ছে... পাতা বিন্যাস করা হচ্ছে');

    // Pair students in chunks of 2 for A4 portrait
    const pairs: StudentRecord[][] = [];
    for (let i = 0; i < options.students.length; i += 2) {
      pairs.push(options.students.slice(i, i + 2));
    }

    const totalPages = pairs.length;
    if (totalPages === 0) {
      if (onProgress) onProgress('কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি!');
      return false;
    }

    // Initialize jsPDF document (A4 portrait, mm)
    const doc = new jsPDF({
      unit: 'mm',
      format: 'a4',
      orientation: 'portrait',
      compress: true,
    });

    // Hidden host element to mount and render one page at a time
    tempWrapper = document.createElement('div');
    tempWrapper.id = 'admit-pdf-render-temp-host';
    tempWrapper.style.position = 'fixed';
    tempWrapper.style.left = '-10000px';
    tempWrapper.style.top = '0';
    tempWrapper.style.width = '794px'; // ~210mm at 96 DPI
    tempWrapper.style.backgroundColor = '#ffffff';
    tempWrapper.style.zIndex = '-9999';
    tempWrapper.style.opacity = '1';
    tempWrapper.style.pointerEvents = 'none';
    document.body.appendChild(tempWrapper);

    const marginMm = options.marginMm ?? 7;
    const marginPx = Math.round((marginMm / 210) * 794);

    const renderDirectCard = (student: StudentRecord): string => {
      const studiedSubjects = options.getStudentStudiedSubjects(student);
      const routineRows = options.getStudentAdmitRoutineRows(student);
      const studiedListStr = studiedSubjects.join(', ') || 'নির্ধারিত নয়';
      const fourthSub = student.fourthSubject || 'নাই';

      const rowsHtml = routineRows.length === 0
        ? `
          <tr style="height: 26px; border-bottom: 1px solid #000000;">
            <td colspan="4" style="text-align: center; color: #000000; font-weight: bold; font-style: italic; padding: 6px;">
              কোনো পরীক্ষার বিষয় তালিকাভুক্ত নেই
            </td>
          </tr>
        `
        : routineRows.map((rItem, rIdx) => {
            const isFourth =
              Boolean(student.fourthSubject) &&
              (student.fourthSubject as string) !== 'নাই' &&
              Boolean(rItem.subject) &&
              options.isSubjectInStudiedList(rItem.subject, [(student.fourthSubject as string) || '']);

            return `
              <tr style="height: 20px; border-bottom: 1px solid #000000; ${
                isFourth ? 'background-color: #f0fdf4;' : ''
              }">
                <td style="padding: 2px 4px; border-right: 1px solid #000000; text-align: center; font-family: monospace; font-weight: bold; font-size: 10.5px; vertical-align: middle; color: #000000;">
                  ${rIdx + 1}
                </td>
                <td style="padding: 2px 8px; border-right: 1px solid #000000; font-weight: 800; font-size: 10.5px; text-align: left; vertical-align: middle; color: #000000;">
                  <span>${rItem.subject}</span>
                  ${
                    isFourth && !rItem.subject.includes('৪র্থ')
                      ? `<span style="font-size: 8.5px; color: #166534; font-weight: bold; margin-left: 4px;">(৪র্থ বিষয়)</span>`
                      : ''
                  }
                </td>
                <td style="padding: 2px 4px; border-right: 1px solid #000000; text-align: center; font-family: monospace; font-size: 10.5px; font-weight: bold; vertical-align: middle; color: #000000;">
                  ${rItem.date}
                </td>
                <td style="padding: 2px 4px; text-align: center; font-size: 10px; font-weight: 700; vertical-align: middle; color: #000000;">
                  ${rItem.day}
                </td>
              </tr>
            `;
          }).join('');

      return `
        <div style="border: 2px solid #000000; border-radius: 4px; padding: 6px 10px; box-sizing: border-box; background: #ffffff; width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: space-between;">
          <!-- 1. Header -->
          <div style="text-align: center; border-bottom: 2px solid #000000; padding-bottom: 3px; margin-bottom: 3px;">
            <div style="font-size: 17.5px; font-weight: 800; font-family: 'SolaimanLipi', 'Noto Sans Bengali', serif; color: #000000; line-height: 1.2;">
              ${options.collegeInfo.name}
            </div>
            <div style="display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 2px;">
              <span style="background: #000000; color: #ffffff; font-size: 9.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 2px; font-family: monospace; padding: 1px 12px; border-radius: 9999px;">
                ADMIT CARD • প্রবেশপত্র
              </span>
              <span style="font-size: 10px; font-weight: 700; color: #000000;">
                ${options.collegeInfo.location}
              </span>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #94a3b8; margin-top: 3px; padding-top: 3px; font-size: 9.5px; font-weight: 700; color: #000000;">
              <span>পরীক্ষার নাম: <strong style="color: #000000; font-weight: 800;">${options.examName}</strong></span>
              <span>শিক্ষাবর্ষ: <strong style="color: #000000; font-family: monospace; font-weight: 800;">${student.session || student.year || '২০২৫-২০২৬'}</strong></span>
              <span>সাল: <strong style="color: #000000; font-family: monospace; font-weight: 800;">${options.year}</strong></span>
              <span>শাখা / গ্রুপ: <strong style="color: #000000; font-weight: 800;">${student.department}</strong></span>
            </div>
          </div>

          <!-- 2. Student Info Box -->
          <div style="background-color: #f8fafc; border: 1.5px solid #000000; padding: 4px 8px; border-radius: 4px; margin-bottom: 3px; font-size: 9.5px; color: #000000;">
            <div style="display: grid; grid-template-columns: 2fr 1.1fr 1.3fr 1.1fr; gap: 6px; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; margin-bottom: 3px;">
              <div>
                <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শিক্ষার্থীর নাম:</span>
                <strong style="color: #000000; font-size: 11px; font-weight: 800; text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block;">${student.studentName}</strong>
              </div>
              <div>
                <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শ্রেণির রোল:</span>
                <strong style="color: #000000; font-size: 11.5px; font-weight: 800; font-family: monospace; display: block;">${student.classRoll}</strong>
              </div>
              <div>
                <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">রেজিস্ট্রেশন নম্বর:</span>
                <strong style="color: #000000; font-size: 10.5px; font-weight: 800; font-family: monospace; display: block;">${student.regNo}</strong>
              </div>
              <div>
                <span style="color: #000000; font-size: 9px; display: block; font-weight: 800;">শাখা / গ্রুপ:</span>
                <strong style="color: #000000; font-size: 10.5px; font-weight: 800; display: block;">${student.department}</strong>
              </div>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 9px;">
              <div style="flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-right: 8px;">
                <span style="color: #000000; font-weight: 800;">পঠিত বিষয়সমূহ: </span>
                <strong style="color: #000000; font-weight: 800;">${studiedListStr}</strong>
              </div>
              <div style="white-space: nowrap; display: flex; align-items: center; gap: 6px;">
                <span><span style="color: #000000; font-weight: 800;">৪র্থ বিষয়: </span><strong style="color: #000000; font-weight: 800;">${fourthSub}</strong></span>
                <span style="background: #e2e8f0; padding: 1px 5px; border-radius: 3px; font-weight: 800; color: #000000; font-size: 8.5px; border: 1px solid #94a3b8;">
                  মোট: ${routineRows.length}টি
                </span>
              </div>
            </div>
          </div>

          <!-- 3. Routine Table -->
          <div style="display: flex; flex-direction: column; min-height: 0; margin-top: 1px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px; font-size: 9px; font-weight: 800; color: #000000;">
              <span>রুটিন ও পরীক্ষার বিষয়সূচি (তারিখ, বার ও বিষয়)</span>
              <span style="font-size: 8.5px; color: #000000; font-weight: 700;">মোট বিষয়: ${routineRows.length} টি</span>
            </div>

            <table style="width: 100%; border-collapse: collapse; border: 1.5px solid #000000; font-size: 9.5px;">
              <thead>
                <tr style="background-color: #f1f5f9; color: #000000; font-weight: bold; border-bottom: 1.5px solid #000000; text-align: center; height: 20px;">
                  <th style="padding: 2px 4px; border-right: 1px solid #000000; width: 34px; color: #000000;">ক্রম</th>
                  <th style="padding: 2px 8px; border-right: 1px solid #000000; text-align: left; color: #000000;">বিষয়ের নাম ও পত্র</th>
                  <th style="padding: 2px 4px; border-right: 1px solid #000000; width: 90px; color: #000000;">তারিখ</th>
                  <th style="padding: 2px 4px; width: 80px; color: #000000;">বার</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>

          <!-- নিয়মাবলী (Rules / Instructions) -->
          <div style="margin-top: 3px; margin-bottom: 2px; border: 1px solid #000000; border-radius: 3px; padding: 4px 8px; background-color: #f8fafc; font-size: 9.5px; color: #000000; line-height: 1.4;">
            <div style="font-weight: 800; text-decoration: underline; margin-bottom: 3px; font-size: 10.5px; color: #000000;">নিয়মাবলী</div>
            <div style="display: flex; flex-direction: column; gap: 2px; font-weight: 700; color: #000000; font-size: 9.5px;">
              <div>(১) পরীক্ষা শুরুর ৩০ মিনিট পূর্বে পরীক্ষা কেন্দ্রে পৌছাবে।</div>
              <div>(২) পরীক্ষার ফিস বকেয়া থাকলে পরীক্ষা শুরুর পূর্বে জমা দিবে।</div>
              <div>(৩) পরীক্ষার হলে শিক্ষার্থীর নির্ধারিত কক্ষের নির্ধারিত আসন গ্রহন করবে।</div>
              <div>(৪) পরীক্ষা শুরুর পূর্বে প্রয়োজনীয় উপকরণ (কলম, পেন্সিল, রুলার,ক্যালকুলেটর) সাথে রাখবে।</div>
            </div>
          </div>

          <!-- নিয়মাবলী ও স্বাক্ষরের মধ্যবর্তী পর্যাপ্ত ফাঁকা স্থান (Large gap for signatures) -->
          <div style="flex: 1; min-height: 20px;"></div>

          <!-- 4. Signatures Section -->
          <div style="display: flex; justify-content: space-between; align-items: flex-end; padding-top: 6px; font-size: 9.5px; font-weight: 800; color: #000000;">
            <div style="text-align: center;">
              <div style="width: 145px; border-bottom: 1.5px dashed #000000; margin-bottom: 4px;"></div>
              <span>শ্রেণি শিক্ষকের স্বাক্ষর</span>
            </div>
            <div style="text-align: center;">
              <div style="width: 145px; border-bottom: 1.5px dashed #000000; margin-bottom: 4px;"></div>
              <span>পরীক্ষা আহবায়কের স্বাক্ষর</span>
            </div>
          </div>
        </div>
      `;
    };

    // Render page by page
    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const pair = pairs[pageIdx];
      const topStudent = pair[0];
      const bottomStudent = pair[1];
      const startRoll = topStudent?.classRoll;
      const endRoll = (bottomStudent || topStudent)?.classRoll;

      if (onProgress) {
        onProgress(`অ্যাডমিট কার্ড PDF তৈরি হচ্ছে... পাতা ${pageIdx + 1}/${totalPages} (রোল: ${startRoll} হতে ${endRoll})`);
      }

      // Mount into container: exactly 794px x 1123px (A4 at 96 DPI)
      // Cut line at exactly 561.5px (50% midpoint of 1123px = 148.5mm)
      tempWrapper.innerHTML = `
        <div style="width: 794px; height: 1123px; max-height: 1123px; box-sizing: border-box; background: #ffffff; color: #000000; font-family: 'SolaimanLipi', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif; position: relative; overflow: hidden;">
          <!-- Top Card Slot (Exact 50% = 561.5px, equal margins on all 4 sides) -->
          <div style="width: 794px; height: 561.5px; box-sizing: border-box; padding: ${marginPx}px; display: flex; flex-direction: column; justify-content: center; overflow: hidden;">
            ${renderDirectCard(topStudent)}
          </div>

          <!-- Center Cutting Guide Line (At exactly 561.5px / 148.5mm) -->
          <div style="position: absolute; top: 561.5px; left: 0; width: 100%; transform: translateY(-50%); z-index: 20; pointer-events: none;">
            <div style="width: 100%; border-top: 1.5px dashed #475569; position: relative; text-align: center;">
              <span style="position: absolute; top: -8px; left: 50%; transform: translateX(-50%); background: #ffffff; padding: 0 12px; font-size: 8.5px; color: #334155; font-family: monospace; font-weight: bold; white-space: nowrap;">
                ✂ কেটে পৃথক করুন (A4 পেজের ৫০% অর্ধেক কাটিং লাইন - ২টি সমান কার্ড) ✂
              </span>
            </div>
          </div>

          <!-- Bottom Card Slot (Exact 50% = 561.5px, equal margins on all 4 sides) -->
          <div style="width: 794px; height: 561.5px; box-sizing: border-box; padding: ${marginPx}px; display: flex; flex-direction: column; justify-content: center; overflow: hidden;">
            ${
              bottomStudent
                ? renderDirectCard(bottomStudent)
                : `
                <div style="height: 100%; border: 1.5px dashed #cbd5e1; border-radius: 4px; display: flex; align-items: center; justify-content: center; color: #94a3b8; font-size: 11px;">
                  (ফাঁকা অংশ - কোনো পরীক্ষার্থী নেই)
                </div>
              `
            }
          </div>
        </div>
      `;

      // Allow DOM to settle and styles to apply
      await new Promise((r) => setTimeout(r, 60));

      const canvas = await html2canvas(tempWrapper, {
        scale: 1.8,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 794,
        windowHeight: 1123,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);

      if (pageIdx > 0) {
        doc.addPage('a4', 'portrait');
      }

      // Add full A4 image (210mm x 297mm)
      doc.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    if (onProgress) onProgress('অ্যাডমিট কার্ড PDF প্রস্তুত সম্পন্ন! ফাইল ডাউনলোড হচ্ছে...');

    const sanitizedExam = (options.examName || 'Exam').replace(/\s+/g, '_');
    const sessionTag = options.session && options.session !== 'সকল শিক্ষাবর্ষ' && options.session !== 'all'
      ? `_${options.session.replace(/\s+/g, '_')}`
      : '';
    const pdfFilename = `Admit_Cards_রংপুর_কলেজ_${sanitizedExam}${sessionTag}_${options.students.length}জন_${options.year}.pdf`;

    doc.save(pdfFilename);

    if (onProgress) onProgress('অ্যাডমিট কার্ড PDF সফলভাবে ডাউনলোড হয়েছে!');
    return true;
  } catch (err) {
    console.error('Direct Admit Card PDF export error:', err);
    if (onProgress) onProgress('সরাসরি PDF রেন্ডারিংয়ে ত্রুটি হয়েছে, অফলাইন ফাইলে ডাউনলোড করুন।');
    return false;
  } finally {
    if (tempWrapper && tempWrapper.parentNode) {
      tempWrapper.parentNode.removeChild(tempWrapper);
    }
  }
};

/* ==========================================================================
   SEAT PLAN PDF & PRINT EXPORT HELPERS (Supports 69+ students, dynamic rows)
   ========================================================================== */

export interface ExportSeatPlanOptions {
  students: StudentRecord[];
  collegeInfo: CollegeInfoData;
  subjects: string[];
  roomNo: string;
  examDate: string;
  examDay: string;
  session?: string;
  sessions?: string[];
  zigzagType: 'column' | 'cross' | 'snake' | 'diagonal';
  rowsPerColumn: number; // e.g. 17 or 18
  rowsOption?: string; // e.g. 'auto', '17', '18', '16'
  getPageRows?: (pageIdx: number) => number;
}

/**
 * Calculates bench rows per column for a given page index:
 * নিয়ম:
 * প্রথম পেজে ১৭টি বেঞ্চ থাকবে এবং মোট ৬৮ জন শিক্ষার্থীর সিট প্ল্যান হবে (১৭ x ৪ = ৬৮),
 * দ্বিতীয় পেজে ৯টি বেঞ্চ থাকবে এবং মোট ৩৬ জন শিক্ষার্থীর সিট প্ল্যান হবে (৯ x ৪ = ৩৬)।
 */
export const getSeatPlanPageRows = (pageIdx: number, rowsOption?: string | number): number => {
  if (rowsOption === '18' || rowsOption === 18) return 18;
  if (rowsOption === '16' || rowsOption === 16) return 16;
  if (rowsOption === '15' || rowsOption === 15) return 15;
  if (rowsOption === '20' || rowsOption === 20) return 20;
  if (rowsOption === '17_fixed') return 17;
  // Default (auto / 17): ১ম পেজে ১৭টি বেঞ্চ (৬৮ জন), ২য় পেজে ৯টি বেঞ্চ (৩৬ জন)
  return pageIdx % 2 === 0 ? 17 : 9;
};

/**
 * Chunks students into pages dynamically matching each page's specific row capacity.
 */
export const chunkStudentsIntoSeatPages = (
  students: StudentRecord[],
  getPageRowsFn: (pageIdx: number) => number
): { pageStudents: StudentRecord[]; rows: number }[] => {
  if (students.length === 0) {
    return [{ pageStudents: [], rows: getPageRowsFn(0) }];
  }

  const result: { pageStudents: StudentRecord[]; rows: number }[] = [];
  let currentIdx = 0;
  let pageIdx = 0;

  while (currentIdx < students.length) {
    const rows = getPageRowsFn(pageIdx);
    const capacity = rows * 4;
    const pageStudents = students.slice(currentIdx, currentIdx + capacity);
    result.push({ pageStudents, rows });
    currentIdx += capacity;
    pageIdx++;
  }

  return result;
};

/**
 * Dynamically computes a 2-column seat grid for any number of rows (e.g. 17, 18, 20)
 * supporting column, cross, snake, and diagonal zig-zag arrangements.
 *
 * CRITICAL RULE:
 * পরীক্ষার সিট প্ল্যানে রোল নম্বর সমূহ সর্বদা কলাম - ১ (বেঞ্চ ১ হতে R) এবং
 * কলাম - ২ (বেঞ্চ ১ হতে R) তে সমান সংখ্যক রোল থাকবে।
 */
export const createSeatGridHelper = (
  pageStudents: StudentRecord[],
  rowsPerColumn: number,
  zigzagType: 'column' | 'cross' | 'snake' | 'diagonal'
): (StudentRecord | null)[][][] => {
  const R = rowsPerColumn;
  const pageCapacity = R * 4;

  const grid: (StudentRecord | null)[][][] = [
    Array.from({ length: R }, () => [null, null]),
    Array.from({ length: R }, () => [null, null]),
  ];

  const total = Math.min(pageStudents.length, pageCapacity);
  // কলাম - ১ এবং কলাম - ২ তে রোল সংখ্যা সর্বদা সমান বণ্টন নিশ্চিত করা
  const countCol1 = Math.ceil(total / 2);
  const countCol2 = Math.floor(total / 2);
  const col1Students = pageStudents.slice(0, countCol1);
  const col2Students = pageStudents.slice(countCol1, total);

  if (zigzagType === 'column') {
    // কলাম ভিত্তিক (ডিফল্ট): কলাম-১ এ প্রথম অর্ধেক রোল এবং কলাম-২ এ সমান সংখ্যক পরবর্তী রোল
    col1Students.forEach((student, i) => {
      const row = Math.floor(i / 2);
      const seat = i % 2;
      if (row < R) {
        grid[0][row][seat] = student;
      }
    });

    col2Students.forEach((student, i) => {
      const row = Math.floor(i / 2);
      const seat = i % 2;
      if (row < R) {
        grid[1][row][seat] = student;
      }
    });
  } else if (zigzagType === 'cross') {
    // ক্রস-কলাম: সারি অনুযায়ী কলাম-১ ও কলাম-২ তে রোল পর্যায়ক্রমে সমানভাবে বসবে
    pageStudents.slice(0, pageCapacity).forEach((student, idx) => {
      const row = Math.floor(idx / 4);
      if (row >= R) return;
      const mod = idx % 4;
      let col = 0;
      let seat = 0;
      if (mod === 0) { col = 0; seat = 0; }
      else if (mod === 1) { col = 1; seat = 0; }
      else if (mod === 2) { col = 0; seat = 1; }
      else if (mod === 3) { col = 1; seat = 1; }
      grid[col][row][seat] = student;
    });
  } else if (zigzagType === 'snake') {
    // স্নেক জিক-জ্যাক: কলাম-১ ও কলাম-২ উভয়টিতে সমান সংখ্যক রোল
    col1Students.forEach((student, i) => {
      if (i < R) {
        grid[0][i][0] = student;
      } else if (i < R * 2) {
        grid[0][(R - 1) - (i - R)][1] = student;
      }
    });

    col2Students.forEach((student, i) => {
      if (i < R) {
        grid[1][i][0] = student;
      } else if (i < R * 2) {
        grid[1][(R - 1) - (i - R)][1] = student;
      }
    });
  } else if (zigzagType === 'diagonal') {
    // কোণাকুণি: কলাম-১ ও কলাম-২ উভয়টিতে সমান সংখ্যক রোল
    col1Students.forEach((student, i) => {
      if (i < R) {
        grid[0][i][i % 2] = student;
      } else if (i < R * 2) {
        grid[0][i - R][(i - R + 1) % 2] = student;
      }
    });

    col2Students.forEach((student, i) => {
      if (i < R) {
        grid[1][i][i % 2] = student;
      } else if (i < R * 2) {
        grid[1][i - R][(i - R + 1) % 2] = student;
      }
    });
  }

  return grid;
};

/**
 * Builds standalone, crisp HTML document for Seat Plan with print styling
 */
export const buildCleanSeatPlanHtml = ({
  students,
  collegeInfo,
  subjects,
  roomNo,
  examDate,
  examDay,
  session,
  sessions,
  zigzagType,
  rowsPerColumn,
  rowsOption,
  getPageRows,
}: ExportSeatPlanOptions): string => {
  const sessionDisplay =
    sessions && sessions.length > 0
      ? sessions.join(', ')
      : session || '';
  const sessionTag =
    sessions && sessions.length > 0
      ? `_${sessions.join('_').replace(/\s+/g, '')}`
      : session && session !== 'সকল শিক্ষাবর্ষ' && session !== 'all'
      ? `_${session.replace(/\s+/g, '_')}`
      : '';
  const hasMultiSession = Boolean(sessions && sessions.length > 1);

  const getRowsFn =
    getPageRows ||
    ((idx: number) => getSeatPlanPageRows(idx, rowsOption || rowsPerColumn));
  const pagesInfo = chunkStudentsIntoSeatPages(students, getRowsFn);

  const pagesHtml = pagesInfo
    .map(({ pageStudents, rows: R }, pageIdx) => {
      const grid = createSeatGridHelper(pageStudents, R, zigzagType);

      const renderColumnTable = (colIdx: number, colTitle: string) => {
        const rowsHtml = grid[colIdx]
          .map((seats, rowIdx) => {
            const seat1 = seats[0];
            const seat2 = seats[1];
            return `
              <tr style="height: 23px; border-bottom: 1px solid #1e293b;">
                <td style="padding: 1px 3px; text-align: center; font-weight: bold; font-family: monospace; border-right: 1px solid #1e293b; background-color: #f8fafc; font-size: 11px;">
                  ${rowIdx + 1}
                </td>
                <td style="padding: 1px 4px; text-align: center; border-right: 1px solid #1e293b; width: 45%;">
                  ${
                    seat1
                      ? `
                    <div style="line-height: 1.15;">
                      <span style="font-family: monospace; font-weight: 900; font-size: 12.5px; color: #020617; display: block;">${seat1.classRoll}</span>
                      <span style="font-size: 9px; color: #475569; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 120px; margin: 0 auto;">${seat1.studentName}</span>
                      ${hasMultiSession && (seat1.session || seat1.year) ? `<span style="font-size: 8px; color: #64748b; font-family: monospace; display: block;">${seat1.session || seat1.year}</span>` : ''}
                    </div>
                  `
                      : `<span style="color: #cbd5e1; font-family: monospace; font-size: 10px;">---</span>`
                  }
                </td>
                <td style="padding: 1px 4px; text-align: center; width: 45%;">
                  ${
                    seat2
                      ? `
                    <div style="line-height: 1.15;">
                      <span style="font-family: monospace; font-weight: 900; font-size: 12.5px; color: #020617; display: block;">${seat2.classRoll}</span>
                      <span style="font-size: 9px; color: #475569; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 120px; margin: 0 auto;">${seat2.studentName}</span>
                      ${hasMultiSession && (seat2.session || seat2.year) ? `<span style="font-size: 8px; color: #64748b; font-family: monospace; display: block;">${seat2.session || seat2.year}</span>` : ''}
                    </div>
                  `
                      : `<span style="color: #cbd5e1; font-family: monospace; font-size: 10px;">---</span>`
                  }
                </td>
              </tr>
            `;
          })
          .join('');

        return `
          <div style="flex: 1; border: 1.5px solid #0f172a; border-radius: 6px; overflow: hidden; box-sizing: border-box;">
            <div style="background-color: #0f172a; color: #ffffff; text-align: center; font-size: 11px; font-weight: bold; padding: 2px 6px;">
              ${colTitle}
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
              <thead>
                <tr style="background-color: #f1f5f9; border-bottom: 1.5px solid #0f172a; font-size: 10.5px;">
                  <th style="padding: 2px 3px; border-right: 1px solid #0f172a; width: 30px; text-align: center;">সারি</th>
                  <th style="padding: 2px 4px; border-right: 1px solid #0f172a; text-align: center;">আসন - ১ (রোল)</th>
                  <th style="padding: 2px 4px; text-align: center;">আসন - ২ (রোল)</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        `;
      };

      return `
        <div class="seat-plan-page" style="width: 100%; max-width: 794px; min-height: 1110px; margin: 0 auto 12px auto; padding: 14px 20px; box-sizing: border-box; background: #ffffff; color: #020617; border: 2px solid #0f172a; border-radius: 8px; font-family: 'SolaimanLipi', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif; display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <!-- Header -->
            <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 5px; margin-bottom: 6px;">
              <h1 style="font-size: 19px; font-weight: 900; margin: 0; color: #020617; font-family: 'SolaimanLipi', 'Noto Sans Bengali', serif; line-height: 1.2;">
                ${collegeInfo.name}
              </h1>
              <p style="font-size: 11px; font-weight: 600; margin: 2px 0 0 0; color: #334155;">
                ${collegeInfo.location}
              </p>
              <div style="display: inline-block; background-color: #0f172a; color: #ffffff; font-weight: bold; font-size: 11px; padding: 2px 14px; border-radius: 9999px; margin-top: 3px;">
                পরীক্ষার সিট প্ল্যান (Seat Plan)
              </div>

              <!-- Metadata Row -->
              <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; border-top: 1px solid #cbd5e1; margin-top: 5px; padding-top: 4px; font-size: 11px; font-weight: bold; color: #0f172a;">
                <span>বিষয়: <strong style="color: #020617;">${subjects.join(', ')}</strong></span>
                ${sessionDisplay ? `<span>শিক্ষাবর্ষ: <strong style="color: #020617;">${sessionDisplay}</strong></span>` : ''}
                <span>কক্ষ নম্বর: <strong style="color: #020617;">${roomNo || '১০১'}</strong></span>
                <span>তারিখ ও বার: <strong style="color: #020617;">${examDate} (${examDay})</strong></span>
                <span style="font-family: monospace;">মোট পরীক্ষার্থী: ${pageStudents.length} জন</span>
              </div>
            </div>

            <!-- 2 Columns Grid -->
            <div style="display: flex; gap: 8px; justify-content: space-between; align-items: stretch;">
              ${renderColumnTable(0, `কলাম - ১ (বেঞ্চ ১ হতে ${R}) — ${toBengaliNumerals(grid[0].flat().filter(Boolean).length)} জন`)}
              ${renderColumnTable(1, `কলাম - ২ (বেঞ্চ ১ হতে ${R}) — ${toBengaliNumerals(grid[1].flat().filter(Boolean).length)} জন`)}
            </div>
          </div>

          <!-- Footer Page Number -->
          <div style="border-top: 1px solid #cbd5e1; padding-top: 3px; margin-top: 6px; display: flex; justify-content: space-between; align-items: center; font-size: 9px; color: #475569; font-family: monospace;">
            <span>সিট প্ল্যান লেআউট (A4 - ২ কলাম, ${R} সারি, জিক-জ্যাক বিন্যাস)</span>
            <span>পৃষ্ঠা: ${pageIdx + 1} / ${pagesInfo.length}</span>
          </div>
        </div>
      `;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Seat_Plan_${collegeInfo.name.replace(/\s+/g, '_')}_Room_${roomNo || '101'}${sessionTag}_${students.length}students</title>
  <link rel="stylesheet" href="https://fonts.maateen.me/solaiman-lipi/font.css" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 10px;
      background-color: #f1f5f9;
      font-family: 'SolaimanLipi', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    @media print {
      body {
        background-color: #ffffff !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      .seat-plan-page {
        border: none !important;
        border-radius: 0 !important;
        margin: 0 !important;
        padding: 4mm 6mm !important;
        width: 100% !important;
        max-width: 100% !important;
        min-height: 285mm !important;
        height: auto !important;
        page-break-after: always !important;
        break-after: page !important;
        box-shadow: none !important;
      }
      .seat-plan-page:last-child {
        page-break-after: auto !important;
        break-after: auto !important;
      }
      @page {
        size: A4 portrait;
        margin: 0;
      }
    }
  </style>
</head>
<body>
  ${pagesHtml}
</body>
</html>`;
};

/**
 * Downloads standalone offline HTML for Seat Plan
 */
export const downloadStandaloneSeatPlanHtml = (options: ExportSeatPlanOptions): void => {
  const htmlContent = buildCleanSeatPlanHtml(options);
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const sanitizedCollege = (options.collegeInfo.name || 'College').replace(/\s+/g, '_');
  const sessionTag =
    options.sessions && options.sessions.length > 0
      ? `_${options.sessions.join('_').replace(/\s+/g, '')}`
      : options.session && options.session !== 'সকল শিক্ষাবর্ষ' && options.session !== 'all'
      ? `_${options.session.replace(/\s+/g, '_')}`
      : '';
  a.download = `Seat_Plan_${sanitizedCollege}_Room_${options.roomNo || '101'}${sessionTag}_${options.students.length}students.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Prints the Seat Plan using an isolated hidden iframe
 */
export const printSeatPlanWithHiddenIframe = async (
  options: ExportSeatPlanOptions
): Promise<void> => {
  return new Promise((resolve) => {
    const htmlContent = buildCleanSeatPlanHtml(options);

    const existingIframe = document.getElementById('seat-plan-hidden-print-iframe');
    if (existingIframe && existingIframe.parentNode) {
      existingIframe.parentNode.removeChild(existingIframe);
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'seat-plan-hidden-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';

    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!doc) {
      window.print();
      resolve();
      return;
    }

    doc.open();
    doc.write(htmlContent);
    doc.close();

    iframe.onload = () => {
      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (e) {
          console.warn('Iframe print error, falling back to window.print():', e);
          window.print();
        } finally {
          setTimeout(() => {
            if (iframe.parentNode) {
              iframe.parentNode.removeChild(iframe);
            }
            resolve();
          }, 1500);
        }
      }, 350);
    };
  });
};

/**
 * Generates and downloads a direct .PDF file for Seat Plan page-by-page
 */
export const exportSeatPlanToDirectPdf = async (
  options: ExportSeatPlanOptions,
  onProgress?: (status: string) => void
): Promise<boolean> => {
  let tempWrapper: HTMLDivElement | null = null;
  try {
    if (onProgress) onProgress('PDF ইঞ্জিন প্রস্তুত হচ্ছে...');

    const getRowsFn =
      options.getPageRows ||
      ((idx: number) => getSeatPlanPageRows(idx, options.rowsOption || options.rowsPerColumn));
    const pagesInfo = chunkStudentsIntoSeatPages(options.students, getRowsFn);

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    tempWrapper = document.createElement('div');
    tempWrapper.style.position = 'fixed';
    tempWrapper.style.left = '-99999px';
    tempWrapper.style.top = '0';
    tempWrapper.style.width = '794px';
    tempWrapper.style.backgroundColor = '#ffffff';
    tempWrapper.style.zIndex = '-9999';
    document.body.appendChild(tempWrapper);

    const sessionDisplay =
      options.sessions && options.sessions.length > 0
        ? options.sessions.join(', ')
        : options.session || '';
    const hasMultiSession = Boolean(options.sessions && options.sessions.length > 1);

    for (let pageIdx = 0; pageIdx < pagesInfo.length; pageIdx++) {
      const { pageStudents, rows: R } = pagesInfo[pageIdx];
      if (onProgress) {
        onProgress(`সিট প্ল্যান পাতা ${pageIdx + 1} / ${pagesInfo.length} রেন্ডার হচ্ছে...`);
      }

      const grid = createSeatGridHelper(pageStudents, R, options.zigzagType);

      const renderColumnTable = (colIdx: number, colTitle: string) => {
        const rowsHtml = grid[colIdx]
          .map((seats, rowIdx) => {
            const seat1 = seats[0];
            const seat2 = seats[1];
            return `
              <tr style="height: 23px; border-bottom: 1px solid #1e293b;">
                <td style="padding: 1px 3px; text-align: center; font-weight: bold; font-family: monospace; border-right: 1px solid #1e293b; background-color: #f8fafc; font-size: 11px;">
                  ${rowIdx + 1}
                </td>
                <td style="padding: 1px 4px; text-align: center; border-right: 1px solid #1e293b; width: 45%;">
                  ${
                    seat1
                      ? `
                    <div style="line-height: 1.15;">
                      <span style="font-family: monospace; font-weight: 900; font-size: 12.5px; color: #020617; display: block;">${seat1.classRoll}</span>
                      <span style="font-size: 9px; color: #475569; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 120px; margin: 0 auto;">${seat1.studentName}</span>
                      ${hasMultiSession && (seat1.session || seat1.year) ? `<span style="font-size: 8px; color: #64748b; font-family: monospace; display: block;">${seat1.session || seat1.year}</span>` : ''}
                    </div>
                  `
                      : `<span style="color: #cbd5e1; font-family: monospace; font-size: 10px;">---</span>`
                  }
                </td>
                <td style="padding: 1px 4px; text-align: center; width: 45%;">
                  ${
                    seat2
                      ? `
                    <div style="line-height: 1.15;">
                      <span style="font-family: monospace; font-weight: 900; font-size: 12.5px; color: #020617; display: block;">${seat2.classRoll}</span>
                      <span style="font-size: 9px; color: #475569; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 120px; margin: 0 auto;">${seat2.studentName}</span>
                      ${hasMultiSession && (seat2.session || seat2.year) ? `<span style="font-size: 8px; color: #64748b; font-family: monospace; display: block;">${seat2.session || seat2.year}</span>` : ''}
                    </div>
                  `
                      : `<span style="color: #cbd5e1; font-family: monospace; font-size: 10px;">---</span>`
                  }
                </td>
              </tr>
            `;
          })
          .join('');

        return `
          <div style="flex: 1; border: 1.5px solid #0f172a; border-radius: 6px; overflow: hidden; box-sizing: border-box;">
            <div style="background-color: #0f172a; color: #ffffff; text-align: center; font-size: 11px; font-weight: bold; padding: 2px 6px;">
              ${colTitle}
            </div>
            <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
              <thead>
                <tr style="background-color: #f1f5f9; border-bottom: 1.5px solid #0f172a; font-size: 10.5px;">
                  <th style="padding: 2px 3px; border-right: 1px solid #0f172a; width: 30px; text-align: center;">সারি</th>
                  <th style="padding: 2px 4px; border-right: 1px solid #0f172a; text-align: center;">আসন - ১ (রোল)</th>
                  <th style="padding: 2px 4px; text-align: center;">আসন - ২ (রোল)</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        `;
      };

      tempWrapper.innerHTML = `
        <div style="width: 794px; min-height: 1120px; padding: 16px 22px; box-sizing: border-box; background: #ffffff; color: #020617; font-family: 'SolaimanLipi', 'Noto Sans Bengali', system-ui, -apple-system, sans-serif; display: flex; flex-direction: column; justify-content: space-between;">
          <div>
            <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 5px; margin-bottom: 6px;">
              <h1 style="font-size: 19px; font-weight: 900; margin: 0; color: #020617; font-family: 'SolaimanLipi', 'Noto Sans Bengali', serif; line-height: 1.2;">
                ${options.collegeInfo.name}
              </h1>
              <p style="font-size: 11px; font-weight: 600; margin: 2px 0 0 0; color: #334155;">
                ${options.collegeInfo.location}
              </p>
              <div style="display: inline-block; background-color: #0f172a; color: #ffffff; font-weight: bold; font-size: 11px; padding: 2px 14px; border-radius: 9999px; margin-top: 3px;">
                পরীক্ষার সিট প্ল্যান (Seat Plan)
              </div>
              <div style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; border-top: 1px solid #cbd5e1; margin-top: 5px; padding-top: 4px; font-size: 11px; font-weight: bold; color: #0f172a;">
                <span>বিষয়: <strong style="color: #020617;">${options.subjects.join(', ')}</strong></span>
                ${sessionDisplay ? `<span>শিক্ষাবর্ষ: <strong style="color: #020617;">${sessionDisplay}</strong></span>` : ''}
                <span>কক্ষ নম্বর: <strong style="color: #020617;">${options.roomNo || '১০১'}</strong></span>
                <span>তারিখ ও বার: <strong style="color: #020617;">${options.examDate} (${options.examDay})</strong></span>
                <span style="font-family: monospace;">মোট পরীক্ষার্থী: ${pageStudents.length} জন</span>
              </div>
            </div>

            <div style="display: flex; gap: 8px; justify-content: space-between; align-items: stretch;">
              ${renderColumnTable(0, `কলাম - ১ (বেঞ্চ ১ হতে ${R}) — ${toBengaliNumerals(grid[0].flat().filter(Boolean).length)} জন`)}
              ${renderColumnTable(1, `কলাম - ২ (বেঞ্চ ১ হতে ${R}) — ${toBengaliNumerals(grid[1].flat().filter(Boolean).length)} জন`)}
            </div>
          </div>

          <div style="border-top: 1px solid #cbd5e1; padding-top: 3px; margin-top: 6px; display: flex; justify-content: space-between; align-items: center; font-size: 9px; color: #475569; font-family: monospace;">
            <span>সিট প্ল্যান লেআউট (A4 - ২ কলাম, ${R} সারি, জিক-জ্যাক বিন্যাস)</span>
            <span>পৃষ্ঠা: ${pageIdx + 1} / ${pagesInfo.length}</span>
          </div>
        </div>
      `;

      await new Promise((r) => setTimeout(r, 60));

      const canvas = await html2canvas(tempWrapper, {
        scale: 1.7,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 794,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      if (pageIdx > 0) {
        doc.addPage('a4', 'portrait');
      }
      doc.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    if (onProgress) onProgress('সিট প্ল্যান PDF প্রস্তুত সম্পন্ন! ফাইল ডাউনলোড হচ্ছে...');
    const sanitizedCollege = (options.collegeInfo.name || 'College').replace(/\s+/g, '_');
    const sessionTag =
      options.sessions && options.sessions.length > 0
        ? `_${options.sessions.join('_').replace(/\s+/g, '')}`
        : options.session && options.session !== 'সকল শিক্ষাবর্ষ' && options.session !== 'all'
        ? `_${options.session.replace(/\s+/g, '_')}`
        : '';
    const pdfFilename = `Seat_Plan_${sanitizedCollege}_Room_${options.roomNo || '101'}${sessionTag}_${options.students.length}students.pdf`;
    doc.save(pdfFilename);

    if (onProgress) onProgress('সিট প্ল্যান PDF সফলভাবে ডাউনলোড হয়েছে!');
    return true;
  } catch (err) {
    console.error('Direct Seat Plan PDF export error:', err);
    if (onProgress) onProgress('সরাসরি PDF রেন্ডারিংয়ে ত্রুটি হয়েছে, অফলাইন ফাইলে ডাউনলোড করুন।');
    return false;
  } finally {
    if (tempWrapper && tempWrapper.parentNode) {
      tempWrapper.parentNode.removeChild(tempWrapper);
    }
  }
};

export interface ExportRoomReportOptions {
  collegeInfo: {
    name: string;
    location: string;
    established: string;
  };
  examName: string;
  subjects: string[];
  roomNo: string;
  examDate: string;
  examDay: string;
  rooms: {
    roomNo: string;
    totalStudents: number | '';
    presentStudents: number | '';
    absentStudents: number | '';
    remarks?: string;
  }[];
  displayRowCount?: number;
}

/**
 * Builds standalone, crisp HTML document for Room Report (কক্ষ প্রতিবেদন) with A4 Landscape print styling
 */
export const buildCleanRoomReportHtml = ({
  collegeInfo,
  examName,
  subjects,
  roomNo,
  examDate,
  examDay,
  rooms,
  displayRowCount,
}: ExportRoomReportOptions): string => {
  const displayExamName = examName.includes('পরীক্ষা') ? examName : `${examName} পরীক্ষা`;
  const subjectsDisplay = subjects.length > 0 ? subjects.join(', ') : '—';
  const effectiveRowCount = Math.max(4, subjects.length, displayRowCount || 4);

  const grandTotalStudents = rooms.reduce((acc, r) => acc + (Number(r.totalStudents) || 0), 0);
  const grandTotalPresent = rooms.reduce((acc, r) => acc + (r.presentStudents !== '' ? Number(r.presentStudents) : 0), 0);
  const grandTotalAbsent = rooms.reduce((acc, r) => acc + (r.absentStudents !== '' ? Number(r.absentStudents) : 0), 0);

  const rowsHtml = Array.from({ length: effectiveRowCount }).map((_, idx) => {
    const showDate = idx < (subjects.length > 1 ? subjects.length : 1);
    const subjectName = subjects.length > 1
      ? (idx < subjects.length ? subjects[idx] : '')
      : (idx === 0 ? (subjects[0] || '') : '');
    const room = rooms[idx] || { roomNo: '', totalStudents: '', presentStudents: '', absentStudents: '', remarks: '' };

    return `
      <tr style="height: 38px; border-bottom: 1px solid #000; font-size: 13px;">
        <td style="padding: 4px; border-right: 1px solid #000; text-align: center; font-family: monospace; font-weight: bold;">
          ${showDate ? examDate : ''}
        </td>
        <td style="padding: 4px; border-right: 1px solid #000; text-align: center; font-weight: bold;">
          ${showDate ? examDay : ''}
        </td>
        <td style="padding: 4px 8px; border-right: 1px solid #000; font-weight: bold;">
          ${subjectName}
        </td>
        <td style="padding: 4px; border-right: 1px solid #000; text-align: center; font-family: monospace; font-weight: 900; font-size: 14px;">
          ${room.totalStudents !== '' ? room.totalStudents : ''}
        </td>
        <td style="padding: 4px; border-right: 1px solid #000; text-align: center; font-family: monospace; font-weight: 900; font-size: 14px; color: #047857;">
          ${room.presentStudents !== '' ? room.presentStudents : ''}
        </td>
        <td style="padding: 4px; border-right: 1px solid #000; text-align: center; font-family: monospace; font-weight: 900; font-size: 14px; color: #b91c1c;">
          ${room.absentStudents !== '' ? room.absentStudents : ''}
        </td>
        <td style="padding: 4px 8px; text-align: center; font-size: 12px; color: #334155;">
          ${room.remarks || ''}
        </td>
      </tr>
    `;
  }).join('');

  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>কক্ষ প্রতিবেদন - ${subjectsDisplay} - ${roomNo || ''}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap');
    
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      font-family: 'Hind Siliguri', 'SolaimanLipi', -apple-system, BlinkMacSystemFont, Arial, sans-serif;
      color: #0f172a;
    }

    @page {
      size: A4 landscape;
      margin: 8mm;
    }

    @media print {
      body {
        background-color: #ffffff !important;
        margin: 0 !important;
        padding: 0 !important;
      }
      .no-print {
        display: none !important;
      }
      .page-sheet {
        margin: 0 auto !important;
        padding: 0 !important;
        box-shadow: none !important;
        border: none !important;
        width: 100% !important;
        max-width: 100% !important;
      }
    }

    .no-print-bar {
      position: sticky;
      top: 0;
      z-index: 9999;
      background-color: #0f172a;
      color: #ffffff;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #10b981;
      box-shadow: 0 4px 10px rgba(0,0,0,0.25);
    }

    .page-sheet {
      width: 100%;
      max-width: 1050px;
      margin: 20px auto;
      background-color: #ffffff;
      padding: 24px 32px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.06);
    }

    table {
      width: 100%;
      border-collapse: collapse;
      border: 2px solid #000000;
    }

    th, td {
      border: 1px solid #000000;
    }

    .btn {
      font-family: inherit;
      border: none;
      cursor: pointer;
      font-weight: bold;
      border-radius: 6px;
      padding: 7px 16px;
      font-size: 13px;
      transition: all 0.2s;
    }
    .btn-print {
      background-color: #10b981;
      color: #022c22;
    }
    .btn-print:hover {
      background-color: #34d399;
    }
    .btn-close {
      background-color: #334155;
      color: #f8fafc;
    }
    .btn-close:hover {
      background-color: #475569;
    }
  </style>
</head>
<body>
  <!-- Action Bar on Top for Browser viewing -->
  <div class="no-print no-print-bar">
    <div style="display: flex; align-items: center; gap: 12px;">
      <span style="font-weight: 700; font-size: 15px; color: #34d399;">কক্ষ প্রতিবেদন (A4 Landscape)</span>
      <span style="font-size: 13px; color: #cbd5e1;">${collegeInfo.name} • ${roomNo || ''}</span>
    </div>
    <div style="display: flex; align-items: center; gap: 10px;">
      <button class="btn btn-print" onclick="window.print()">
        🖨️ প্রিন্ট করুন / Save as PDF
      </button>
      <button class="btn btn-close" onclick="window.close()">
        বন্ধ করুন
      </button>
    </div>
  </div>

  <div class="page-sheet">
    <!-- Header -->
    <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 12px; margin-bottom: 12px;">
      <h1 style="font-size: 24px; font-weight: 900; margin: 0; color: #000; text-transform: uppercase; letter-spacing: 0.5px;">
        ${collegeInfo.name}
      </h1>
      <div style="font-size: 13px; font-weight: 600; color: #334155; margin-top: 4px;">
        ${collegeInfo.location} | স্থাপিত: ${collegeInfo.established}
      </div>

      <!-- Title Badge -->
      <div style="margin-top: 10px; display: inline-block; text-align: center;">
        <span style="display: inline-block; background-color: #000; color: #fff; font-weight: 900; font-size: 20px; padding: 4px 28px; border-radius: 4px; letter-spacing: 1px;">
          কক্ষ প্রতিবেদন
        </span>
        ${roomNo ? `<div style="font-weight: 900; font-size: 16px; color: #000; margin-top: 4px;">${roomNo}</div>` : ''}
      </div>

      <!-- Metadata Subheader -->
      <div style="display: flex; justify-content: space-around; align-items: center; flex-wrap: wrap; margin-top: 12px; padding-top: 8px; border-top: 1px dashed #64748b; font-size: 13px; font-weight: bold; color: #0f172a;">
        <div><span>পরীক্ষার নাম: </span><span style="font-weight: 900;">${displayExamName}</span></div>
        <div><span>বিষয়ের নাম: </span><span style="font-weight: 900; background-color: #ecfdf5; padding: 2px 8px; border-radius: 4px; border: 1px solid #a7f3d0;">${subjectsDisplay}</span></div>
        <div><span>তারিখ: </span><span style="font-weight: 900; font-family: monospace;">${examDate}</span></div>
        <div><span>বার: </span><span style="font-weight: 900;">${examDay}</span></div>
      </div>
    </div>

    <!-- 7-Column Table -->
    <table style="width: 100%; border-collapse: collapse; border: 2px solid #000; font-size: 13px; text-align: left; margin: 12px 0;">
      <thead>
        <tr style="background-color: #e2e8f0; color: #000; font-weight: 900; text-align: center; border-bottom: 2px solid #000;">
          <th style="padding: 8px 4px; border-right: 1px solid #000; width: 12%;">তারিখ</th>
          <th style="padding: 8px 4px; border-right: 1px solid #000; width: 12%;">বার</th>
          <th style="padding: 8px 6px; border-right: 1px solid #000; width: 24%;">বিষয়ের নাম</th>
          <th style="padding: 8px 4px; border-right: 1px solid #000; width: 13%;">মোট শিক্ষার্থী</th>
          <th style="padding: 8px 4px; border-right: 1px solid #000; width: 13%;">উপস্থিত শিক্ষার্থী</th>
          <th style="padding: 8px 4px; border-right: 1px solid #000; width: 13%;">অনুপস্থিত শিক্ষার্থী</th>
          <th style="padding: 8px 4px; width: 13%;">মন্তব্য</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        <!-- Grand Total Row -->
        <tr style="height: 38px; background-color: #f1f5f9; color: #000; font-weight: 900; border-top: 2px solid #000;">
          <td colspan="3" style="padding: 6px; border-right: 1px solid #000; text-align: center; font-size: 14px;">সর্বমোট</td>
          <td style="padding: 6px; border-right: 1px solid #000; text-align: center; font-family: monospace; font-size: 15px; font-weight: 900;">${grandTotalStudents > 0 ? grandTotalStudents : ''}</td>
          <td style="padding: 6px; border-right: 1px solid #000; text-align: center; font-family: monospace; font-size: 15px; font-weight: 900; color: #047857;">${grandTotalPresent > 0 ? grandTotalPresent : ''}</td>
          <td style="padding: 6px; border-right: 1px solid #000; text-align: center; font-family: monospace; font-size: 15px; font-weight: 900; color: #b91c1c;">${grandTotalAbsent > 0 ? grandTotalAbsent : ''}</td>
          <td style="padding: 6px; text-align: center;"></td>
        </tr>
      </tbody>
    </table>

    <!-- Signatures -->
    <div style="margin-top: 45px; padding-top: 10px; border-top: 1px solid #cbd5e1; display: flex; justify-content: space-between; align-items: flex-end; font-size: 12px; font-weight: bold; color: #000;">
      <div style="text-align: center;">
        <div style="width: 160px; border-bottom: 1px dashed #000; margin: 0 auto 6px auto;"></div>
        <span>কক্ষ পরিদর্শকের স্বাক্ষর ও তারিখ</span>
      </div>
      <div style="text-align: center;">
        <div style="width: 160px; border-bottom: 1px dashed #000; margin: 0 auto 6px auto;"></div>
        <span>পরীক্ষা আহবায়কের স্বাক্ষর ও তারিখ</span>
      </div>
      <div style="text-align: center;">
        <div style="width: 160px; border-bottom: 1px dashed #000; margin: 0 auto 6px auto;"></div>
        <span>অধ্যক্ষের স্বাক্ষর ও তারিখ</span>
      </div>
    </div>
  </div>
</body>
</html>`;
};

/**
 * Downloads standalone offline HTML for Room Report
 */
export const downloadStandaloneRoomReportHtml = (options: ExportRoomReportOptions): void => {
  const htmlContent = buildCleanRoomReportHtml(options);
  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const cleanSub = options.subjects.length > 0
    ? options.subjects.map((s) => s.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '_')).slice(0, 3).join('_')
    : 'All_Subjects';
  a.download = `Room_Report_${cleanSub}_${options.roomNo || '101'}.html`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1000);
};

/**
 * Prints Room Report using an isolated hidden iframe
 */
export const printRoomReportWithHiddenIframe = async (
  options: ExportRoomReportOptions
): Promise<void> => {
  return new Promise((resolve) => {
    const htmlContent = buildCleanRoomReportHtml(options);

    const existingIframe = document.getElementById('room-report-hidden-print-iframe');
    if (existingIframe && existingIframe.parentNode) {
      existingIframe.parentNode.removeChild(existingIframe);
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'room-report-hidden-print-iframe';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';

    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document || iframe.contentDocument;
    if (!doc) {
      window.print();
      resolve();
      return;
    }

    doc.open();
    doc.write(htmlContent);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (e) {
        console.error('Room report hidden iframe print failed, falling back to window.print()', e);
        window.print();
      }
      setTimeout(() => {
        if (iframe && iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
        resolve();
      }, 1000);
    }, 400);
  });
};

/**
 * Directly exports crisp Room Report to PDF file (A4 Landscape)
 */
export const exportRoomReportToDirectPdf = async (
  options: ExportRoomReportOptions,
  onProgress?: (msg: string) => void
): Promise<boolean> => {
  let tempWrapper: HTMLDivElement | null = null;
  try {
    if (onProgress) onProgress('কক্ষ প্রতিবেদনের লেআউট তৈরি হচ্ছে...');

    tempWrapper = document.createElement('div');
    tempWrapper.style.position = 'fixed';
    tempWrapper.style.left = '-9999px';
    tempWrapper.style.top = '0';
    tempWrapper.style.width = '1122px'; // Standard A4 landscape 96 DPI pixel width
    tempWrapper.style.backgroundColor = '#ffffff';
    tempWrapper.style.zIndex = '-9999';
    document.body.appendChild(tempWrapper);

    const fullHtml = buildCleanRoomReportHtml(options);
    const parser = new DOMParser();
    const doc = parser.parseFromString(fullHtml, 'text/html');
    const pageSheet = doc.querySelector('.page-sheet');
    if (!pageSheet) {
      throw new Error('Page sheet not found');
    }

    tempWrapper.innerHTML = `
      <div style="width: 1122px; padding: 24px; box-sizing: border-box; background: #ffffff;">
        ${pageSheet.outerHTML}
      </div>
    `;

    if (onProgress) onProgress('ক্যানভাস রেন্ডার করা হচ্ছে...');
    await new Promise((r) => setTimeout(r, 80));

    const canvas = await html2canvas(tempWrapper, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: '#ffffff',
      windowWidth: 1122,
    });

    if (onProgress) onProgress('PDF ফাইলে সংরক্ষণ করা হচ্ছে...');
    const imgData = canvas.toDataURL('image/jpeg', 0.98);
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    const pdfWidth = 297;
    const pdfHeight = 210;
    const imgProps = pdf.getImageProperties(imgData);
    const imgHeight = (imgProps.height * pdfWidth) / imgProps.width;

    if (imgHeight <= pdfHeight) {
      const yOffset = (pdfHeight - imgHeight) / 2;
      pdf.addImage(imgData, 'JPEG', 0, Math.max(0, yOffset), pdfWidth, imgHeight, undefined, 'FAST');
    } else {
      const margin = 6;
      const availWidth = pdfWidth - margin * 2;
      const availHeight = pdfHeight - margin * 2;
      const scale = Math.min(availWidth / imgProps.width, availHeight / imgProps.height);
      const w = imgProps.width * scale;
      const h = imgProps.height * scale;
      const x = (pdfWidth - w) / 2;
      const y = (pdfHeight - h) / 2;
      pdf.addImage(imgData, 'JPEG', x, y, w, h, undefined, 'FAST');
    }

    const cleanSub = options.subjects.length > 0
      ? options.subjects.map((s) => s.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '_')).slice(0, 3).join('_')
      : 'All_Subjects';
    const pdfFilename = `Room_Report_${cleanSub}_${options.roomNo || '101'}.pdf`;
    pdf.save(pdfFilename);

    if (onProgress) onProgress('সফলভাবে PDF ডাউনলোড সম্পন্ন হয়েছে!');
    return true;
  } catch (err) {
    console.error('Direct Room Report PDF export error:', err);
    if (onProgress) onProgress('সরাসরি PDF রেন্ডারিংয়ে ত্রুটি হয়েছে।');
    return false;
  } finally {
    if (tempWrapper && tempWrapper.parentNode) {
      tempWrapper.parentNode.removeChild(tempWrapper);
    }
  }
};

// ==========================================
// MARK LIST (নম্বর ফর্দ) EXPORT INFRASTRUCTURE
// ==========================================

export interface ExportMarkListOptions {
  collegeInfo: CollegeInfoData;
  selectedSubject: string;
  subjectCode?: string;
  selectedExam: string;
  selectedClass: string;
  selectedSession: string;
  selectedSessions?: string[];
  examYear: string;
  fullMarks: string;
  students: StudentRecord[];
}

/**
 * Builds clean, vector-crisp Mark List HTML pages (A4 Landscape, 34 students per page)
 */
export const buildCleanMarkListHtml = (
  options: ExportMarkListOptions,
  forStandalone: boolean = false
): string => {
  const students = options.students || [];
  const pageSize = 34; // 17 rows per column x 2 columns
  const totalPages = Math.max(1, Math.ceil(students.length / pageSize));
  const hasMultiSession = Boolean(options.selectedSessions && options.selectedSessions.length > 1);

  let pagesHtml = '';

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    const pageStart = pageIdx * pageSize;
    const pageEnd = Math.min(students.length, pageStart + pageSize);

    // Left Column: 17 rows
    let leftRowsHtml = '';
    for (let r = 0; r < 17; r++) {
      const studentIdx = pageStart + r;
      const student = students[studentIdx];
      const sn = studentIdx + 1;
      const roll = student ? String(student.classRoll || (student as any).roll || '').trim() : '';
      const sess = student ? (student.session || student.year || '').trim() : '';

      leftRowsHtml += `
        <tr style="height: 25px; border-bottom: 1px solid #0f172a;">
          <td style="border-right: 1px solid #0f172a; text-align: center; font-family: monospace; font-weight: 700; font-size: 11px; background: #f8fafc; color: #0f172a;">
            ${sn}
          </td>
          <td style="border-right: 1px solid #0f172a; text-align: center; font-family: monospace; font-weight: 900; font-size: 12px; color: #000000; letter-spacing: 0.5px; line-height: 1.1;">
            ${roll}
            ${hasMultiSession && sess ? `<div style="font-size: 8px; font-weight: 600; color: #475569; font-family: monospace; line-height: 1;">${sess}</div>` : ''}
          </td>
          <td style="border-right: 1px solid #0f172a;"></td>
          <td style="border-right: 1px solid #0f172a;"></td>
          <td style="border-right: 1px solid #0f172a;"></td>
          <td style="border-right: 1px solid #0f172a;"></td>
          <td style="border-right: 1px solid #0f172a;"></td>
          <td></td>
        </tr>
      `;
    }

    // Right Column: 17 rows
    let rightRowsHtml = '';
    for (let r = 0; r < 17; r++) {
      const studentIdx = pageStart + 17 + r;
      const student = students[studentIdx];
      const sn = studentIdx + 1;
      const roll = student ? String(student.classRoll || (student as any).roll || '').trim() : '';
      const sess = student ? (student.session || student.year || '').trim() : '';

      rightRowsHtml += `
        <tr style="height: 25px; border-bottom: 1px solid #0f172a;">
          <td style="border-right: 1px solid #0f172a; text-align: center; font-family: monospace; font-weight: 700; font-size: 11px; background: #f8fafc; color: #0f172a;">
            ${sn}
          </td>
          <td style="border-right: 1px solid #0f172a; text-align: center; font-family: monospace; font-weight: 900; font-size: 12px; color: #000000; letter-spacing: 0.5px; line-height: 1.1;">
            ${roll}
            ${hasMultiSession && sess ? `<div style="font-size: 8px; font-weight: 600; color: #475569; font-family: monospace; line-height: 1;">${sess}</div>` : ''}
          </td>
          <td style="border-right: 1px solid #0f172a;"></td>
          <td style="border-right: 1px solid #0f172a;"></td>
          <td style="border-right: 1px solid #0f172a;"></td>
          <td style="border-right: 1px solid #0f172a;"></td>
          <td style="border-right: 1px solid #0f172a;"></td>
          <td></td>
        </tr>
      `;
    }

    const sessionDisplay =
      options.selectedSessions && options.selectedSessions.length > 0
        ? options.selectedSessions.join(', ')
        : !options.selectedSession || options.selectedSession === 'all' || options.selectedSession === 'সকল শিক্ষাবর্ষ'
        ? 'সকল শিক্ষাবর্ষ'
        : options.selectedSession;

    pagesHtml += `
      <div class="mark-list-page" style="width: 100%; box-sizing: border-box; background: #ffffff; color: #000000; display: flex; flex-direction: column; justify-content: space-between; min-height: 190mm; ${pageIdx < totalPages - 1 ? 'page-break-after: always; break-after: page; margin-bottom: 25px;' : ''}">
        <div>
          <!-- Header Section -->
          <div style="text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 6px; margin-bottom: 4px;">
            <h1 style="margin: 0; font-size: 21px; font-weight: 900; color: #0f172a; letter-spacing: -0.3px;">
              ${options.collegeInfo.name}
            </h1>
            <p style="margin: 2px 0 0 0; font-size: 11px; font-weight: 600; color: #334155;">
              ${options.collegeInfo.location} | স্থাপিত: ${toBengaliNumerals(options.collegeInfo.established)}
            </p>

            <div style="margin-top: 6px; display: flex; flex-direction: column; align-items: center;">
              <span style="display: inline-block; padding: 2px 28px; background: #0f172a; color: #ffffff; font-weight: 900; font-size: 15px; border-radius: 4px; letter-spacing: 1.5px;">
                নম্বর ফর্দ
              </span>
              <span style="font-size: 12px; font-weight: 800; color: #0f172a; margin-top: 2px;">
                ${options.selectedExam} পরীক্ষা - ${toBengaliNumerals(options.examYear)}
              </span>
            </div>
          </div>

          <!-- Metadata Header Sub-bar -->
          <div style="display: grid; grid-template-columns: 2.2fr 1fr 1.2fr 2fr; gap: 8px; background: #f8fafc; border: 1px solid #0f172a; border-radius: 4px; padding: 4px 8px; margin: 6px 0; font-size: 11px; font-weight: 700; color: #0f172a; align-items: center;">
            <div>
              <span style="color: #64748b;">বিষয়: </span>
              <strong style="color: #000000; font-weight: 900;">${options.selectedSubject}</strong>
              ${options.subjectCode ? `<span style="font-family: monospace; margin-left: 4px; color: #334155;">(${options.subjectCode})</span>` : ''}
            </div>
            <div>
              <span style="color: #64748b;">শ্রেণি: </span>
              <span>${options.selectedClass}</span>
            </div>
            <div>
              <span style="color: #64748b;">শিক্ষাবর্ষ: </span>
              <span style="font-family: monospace;">${sessionDisplay}</span>
            </div>
            <div style="text-align: right; display: flex; align-items: center; justify-content: flex-end; gap: 8px;">
              <span><span style="color: #64748b;">পূর্ণমান:</span> <strong style="font-family: monospace;">${toBengaliNumerals(options.fullMarks)}</strong></span>
              <span><span style="color: #64748b;">মোট পরীক্ষার্থী:</span> <strong style="font-family: monospace;">${toBengaliNumerals(students.length)} জন</strong></span>
              <span style="background: #0f172a; color: #ffffff; padding: 1px 7px; border-radius: 3px; font-size: 10px; font-weight: 800;">পৃষ্ঠা ${toBengaliNumerals(pageIdx + 1)} / ${toBengaliNumerals(totalPages)}</span>
            </div>
          </div>

          <!-- Table Container: 2 Columns Side-by-Side -->
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 4px;">
            <!-- Left Column Table -->
            <div style="border: 1px solid #0f172a;">
              <table style="width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 11px;">
                <thead>
                  <tr style="background: #e2e8f0; border-bottom: 1px solid #0f172a; height: 26px; text-align: center; font-weight: 900; color: #0f172a;">
                    <th style="width: 8%; border-right: 1px solid #0f172a; padding: 1px;">SN</th>
                    <th style="width: 14%; border-right: 1px solid #0f172a; padding: 1px;">Roll</th>
                    <th style="width: 13%; border-right: 1px solid #0f172a; padding: 1px;">CQ</th>
                    <th style="width: 13%; border-right: 1px solid #0f172a; padding: 1px;">MCQ</th>
                    <th style="width: 13%; border-right: 1px solid #0f172a; padding: 1px;">PRA</th>
                    <th style="width: 13%; border-right: 1px solid #0f172a; padding: 1px;">TOTAL</th>
                    <th style="width: 12%; border-right: 1px solid #0f172a; padding: 1px;">GPA</th>
                    <th style="width: 14%; padding: 1px;">GRADE</th>
                  </tr>
                </thead>
                <tbody>
                  ${leftRowsHtml}
                </tbody>
              </table>
            </div>

            <!-- Right Column Table -->
            <div style="border: 1px solid #0f172a;">
              <table style="width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 11px;">
                <thead>
                  <tr style="background: #e2e8f0; border-bottom: 1px solid #0f172a; height: 26px; text-align: center; font-weight: 900; color: #0f172a;">
                    <th style="width: 8%; border-right: 1px solid #0f172a; padding: 1px;">SN</th>
                    <th style="width: 14%; border-right: 1px solid #0f172a; padding: 1px;">Roll</th>
                    <th style="width: 13%; border-right: 1px solid #0f172a; padding: 1px;">CQ</th>
                    <th style="width: 13%; border-right: 1px solid #0f172a; padding: 1px;">MCQ</th>
                    <th style="width: 13%; border-right: 1px solid #0f172a; padding: 1px;">PRA</th>
                    <th style="width: 13%; border-right: 1px solid #0f172a; padding: 1px;">TOTAL</th>
                    <th style="width: 12%; border-right: 1px solid #0f172a; padding: 1px;">GPA</th>
                    <th style="width: 14%; padding: 1px;">GRADE</th>
                  </tr>
                </thead>
                <tbody>
                  ${rightRowsHtml}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- Footer Signatures Section -->
        <div style="margin-top: 20px; padding-top: 10px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 11px; font-weight: 800; color: #0f172a;">
          <div style="text-align: center; width: 160px;">
            <div style="border-bottom: 1px dashed #0f172a; margin-bottom: 4px;"></div>
            <span>পরীক্ষকের স্বাক্ষর ও তারিখ</span>
          </div>
          <div style="text-align: center; width: 160px;">
            <div style="border-bottom: 1px dashed #0f172a; margin-bottom: 4px;"></div>
            <span>নিরীক্ষকের স্বাক্ষর ও তারিখ</span>
          </div>
          <div style="text-align: center; width: 160px;">
            <div style="border-bottom: 1px dashed #0f172a; margin-bottom: 4px;"></div>
            <span>পরীক্ষা কমিটির স্বাক্ষর</span>
          </div>
          <div style="text-align: center; width: 160px;">
            <div style="border-bottom: 1px dashed #0f172a; margin-bottom: 4px;"></div>
            <span>অধ্যক্ষের স্বাক্ষর ও তারিখ</span>
          </div>
        </div>
      </div>
    `;
  }

  if (forStandalone) {
    const subjectClean = options.selectedSubject.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '_');
    const sessionDisplay =
      options.selectedSessions && options.selectedSessions.length > 0
        ? options.selectedSessions.join(', ')
        : !options.selectedSession || options.selectedSession === 'all' || options.selectedSession === 'সকল শিক্ষাবর্ষ'
        ? 'সকল শিক্ষাবর্ষ'
        : options.selectedSession;
    return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>নম্বর ফর্দ - ${options.selectedSubject} (${sessionDisplay}) - ${options.collegeInfo.name}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700;800&display=swap');
    @page {
      size: A4 landscape;
      margin: 6mm 8mm;
    }
    *, *::before, *::after {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 10px;
      font-family: 'Hind Siliguri', 'SolaimanLipi', 'Noto Sans Bengali', Arial, sans-serif;
      background: #f1f5f9;
      color: #0f172a;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .print-actions {
      position: sticky;
      top: 0;
      z-index: 100;
      background: #0f172a;
      color: #ffffff;
      padding: 10px 16px;
      margin-bottom: 16px;
      border-radius: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.2);
    }
    .print-btn {
      background: #10b981;
      color: #000000;
      font-weight: 800;
      font-size: 13px;
      padding: 8px 18px;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .print-btn:hover {
      background: #34d399;
    }
    .close-btn {
      background: #475569;
      color: #ffffff;
      font-weight: 700;
      font-size: 12px;
      padding: 6px 12px;
      border: none;
      border-radius: 6px;
      cursor: pointer;
    }
    .mark-list-page {
      max-width: 1080px;
      margin: 0 auto 20px auto;
      padding: 16px 20px;
      background: #ffffff;
      box-shadow: 0 4px 12px rgba(0,0,0,0.08);
      border-radius: 4px;
    }
    @media print {
      body {
        background: #ffffff !important;
        padding: 0 !important;
      }
      .no-print, .print-actions {
        display: none !important;
      }
      .mark-list-page {
        box-shadow: none !important;
        border-radius: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
      }
    }
  </style>
</head>
<body>
  <div class="print-actions no-print">
    <div style="font-weight: 800; font-size: 14px;">
      📄 নম্বর ফর্দ (${options.selectedSubject}) - মোট পরীক্ষার্থী: ${toBengaliNumerals(students.length)} জন | পৃষ্ঠা: ${toBengaliNumerals(totalPages)} টি
    </div>
    <div style="display: flex; gap: 8px;">
      <button class="print-btn" onclick="window.print()">
        🖨️ প্রিন্ট করুন / Save as PDF
      </button>
      <button class="close-btn" onclick="window.close()">
        বন্ধ করুন
      </button>
    </div>
  </div>

  ${pagesHtml}
</body>
</html>`;
  }

  return pagesHtml;
};

/**
 * Downloads standalone offline HTML file for Mark List
 */
export const downloadStandaloneMarkListHtml = (options: ExportMarkListOptions): void => {
  const fullHtml = buildCleanMarkListHtml(options, true);
  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const cleanSub = options.selectedSubject.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '_');
  const sessionTag =
    options.selectedSessions && options.selectedSessions.length > 0
      ? `_${options.selectedSessions.join('_').replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '')}`
      : options.selectedSession && options.selectedSession !== 'সকল শিক্ষাবর্ষ' && options.selectedSession !== 'all'
      ? `_${options.selectedSession.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '_')}`
      : '';
  a.download = `Mark_List_${cleanSub}${sessionTag}_${options.examYear}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Prints Mark List using hidden iframe for clean, vector-crisp output
 */
export const printMarkListWithHiddenIframe = async (options: ExportMarkListOptions): Promise<void> => {
  const cleanHtml = buildCleanMarkListHtml(options, true);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    window.print();
    return;
  }

  doc.open();
  doc.write(cleanHtml);
  doc.close();

  await new Promise((res) => setTimeout(res, 350));
  try {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
  } catch (e) {
    window.print();
  } finally {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 2000);
  }
};

/**
 * Directly exports Mark List to PDF using offscreen rendering + jsPDF (Multi-page A4 Landscape)
 */
export const exportMarkListToDirectPdf = async (
  options: ExportMarkListOptions,
  onProgress?: (status: string) => void
): Promise<boolean> => {
  let tempWrapper: HTMLDivElement | null = null;
  try {
    if (onProgress) onProgress('নম্বর ফর্দ PDF রেন্ডারিং শুরু হচ্ছে...');

    const cleanPagesInnerHtml = buildCleanMarkListHtml(options, false);

    tempWrapper = document.createElement('div');
    tempWrapper.style.position = 'fixed';
    tempWrapper.style.top = '-99999px';
    tempWrapper.style.left = '-99999px';
    tempWrapper.style.width = '1122px'; // A4 landscape 96 DPI
    tempWrapper.style.background = '#ffffff';
    tempWrapper.style.fontFamily = "'Hind Siliguri', 'SolaimanLipi', sans-serif";
    tempWrapper.innerHTML = cleanPagesInnerHtml;
    document.body.appendChild(tempWrapper);

    await new Promise((res) => setTimeout(res, 250));

    const pageElements = tempWrapper.querySelectorAll('.mark-list-page');
    if (pageElements.length === 0) {
      if (onProgress) onProgress('কোনো পৃষ্ঠা পাওয়া যায়নি!');
      return false;
    }

    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4',
    });

    const pdfWidth = 297;
    const pdfHeight = 210;

    for (let i = 0; i < pageElements.length; i++) {
      if (i > 0) pdf.addPage('a4', 'landscape');
      if (onProgress) onProgress(`পৃষ্ঠা ${toBengaliNumerals(i + 1)} / ${toBengaliNumerals(pageElements.length)} প্রস্তুত করা হচ্ছে...`);

      const el = pageElements[i] as HTMLElement;
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        windowWidth: 1122,
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const imgProps = pdf.getImageProperties(imgData);
      const imgHeight = (imgProps.height * pdfWidth) / imgProps.width;

      if (imgHeight <= pdfHeight) {
        const yOffset = (pdfHeight - imgHeight) / 2;
        pdf.addImage(imgData, 'JPEG', 0, Math.max(0, yOffset), pdfWidth, imgHeight, undefined, 'FAST');
      } else {
        const margin = 5;
        const availWidth = pdfWidth - margin * 2;
        const availHeight = pdfHeight - margin * 2;
        const scale = Math.min(availWidth / imgProps.width, availHeight / imgProps.height);
        const w = imgProps.width * scale;
        const h = imgProps.height * scale;
        const x = (pdfWidth - w) / 2;
        const y = (pdfHeight - h) / 2;
        pdf.addImage(imgData, 'JPEG', x, y, w, h, undefined, 'FAST');
      }
    }

    if (onProgress) onProgress('PDF ফাইলে সংরক্ষণ করা হচ্ছে...');
    const cleanSub = options.selectedSubject.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '_');
    const sessionTag =
      options.selectedSessions && options.selectedSessions.length > 0
        ? `_${options.selectedSessions.join('_').replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '')}`
        : options.selectedSession && options.selectedSession !== 'সকল শিক্ষাবর্ষ' && options.selectedSession !== 'all'
        ? `_${options.selectedSession.replace(/[^a-zA-Z0-9\u0980-\u09FF]/g, '_')}`
        : '';
    const pdfFilename = `Mark_List_${cleanSub}${sessionTag}_${options.examYear}.pdf`;
    pdf.save(pdfFilename);

    if (onProgress) onProgress('সফলভাবে PDF ডাউনলোড সম্পন্ন হয়েছে!');
    return true;
  } catch (err) {
    console.error('Direct Mark List PDF export error:', err);
    if (onProgress) onProgress('সরাসরি PDF রেন্ডারিংয়ে সমস্যা হয়েছে।');
    return false;
  } finally {
    if (tempWrapper && tempWrapper.parentNode) {
      tempWrapper.parentNode.removeChild(tempWrapper);
    }
  }
};


