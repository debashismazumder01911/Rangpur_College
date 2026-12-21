import JSZip from 'jszip';
import { StudentRecord } from '../types';
import { ResultMarkEntry, getAllResultEntries } from '../lib/resultStore';

// Convert student records to CSV
export function convertStudentsToCSV(students: StudentRecord[]): string {
  const headers = [
    'ID',
    'Student Name',
    'Roll',
    'Reg No',
    'Department',
    'Session',
    'Year',
    'Compulsory Subjects',
    'Group Subjects',
    '4th Subject',
    'Created At',
  ];

  const rows = students.map((s) => [
    `"${s.id || ''}"`,
    `"${(s.studentName || '').replace(/"/g, '""')}"`,
    `"${s.classRoll || ''}"`,
    `"${s.regNo || ''}"`,
    `"${s.department || ''}"`,
    `"${s.session || ''}"`,
    `"${s.year || ''}"`,
    `"${(s.compulsorySubjects || []).join(', ')}"`,
    `"${(s.groupSubjects || []).join(', ')}"`,
    `"${s.fourthSubject || ''}"`,
    `"${s.createdAt || ''}"`,
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

// Convert result mark entries to CSV
export function convertResultsToCSV(results: ResultMarkEntry[]): string {
  const headers = [
    'Roll',
    'Session',
    'Exam',
    'Class Year',
    'Subject',
    'CQ',
    'MCQ',
    'Practical',
    'Total',
    'GPA',
    'Grade',
    'Updated At',
  ];

  const rows = results.map((r) => [
    `"${r.roll || ''}"`,
    `"${r.session || ''}"`,
    `"${r.exam || ''}"`,
    `"${r.classYear || ''}"`,
    `"${(r.subject || '').replace(/"/g, '""')}"`,
    `"${r.cq || '0'}"`,
    `"${r.mcq || '0'}"`,
    `"${r.pra || '0'}"`,
    `"${r.total || '0'}"`,
    `"${r.gpa || '0.00'}"`,
    `"${r.grade || 'F'}"`,
    `"${r.updatedAt || ''}"`,
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}

// Generate standalone HTML offline application bundle
export function generateOfflineAppHTML(
  students: StudentRecord[],
  results: ResultMarkEntry[]
): string {
  const jsonStudents = JSON.stringify(students, null, 2);
  const jsonResults = JSON.stringify(results, null, 2);

  return `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>রংপুর সরকারি কলেজ - অফলাইন একাডেমি পোর্টাল ও ডাটাবেজ</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; }
    body { background-color: #0f172a; color: #f8fafc; padding: 16px; font-size: 14px; }
    .header { background: linear-gradient(135deg, #064e3b, #022c22); padding: 20px; border-radius: 16px; border: 1px solid #059669; text-align: center; margin-bottom: 20px; shadow: 0 10px 25px rgba(0,0,0,0.5); }
    .header h1 { font-size: 22px; color: #34d399; margin-bottom: 6px; }
    .header p { font-size: 13px; color: #a7f3d0; }
    .badge { display: inline-block; background: #059669; color: #fff; padding: 4px 10px; border-radius: 20px; font-size: 11px; margin-top: 8px; font-weight: bold; }
    .tabs { display: flex; gap: 8px; overflow-x: auto; margin-bottom: 16px; border-bottom: 1px solid #334155; padding-bottom: 8px; }
    .tab-btn { background: #1e293b; color: #94a3b8; border: 1px solid #334155; padding: 10px 16px; border-radius: 10px; cursor: pointer; font-size: 13px; font-weight: 600; transition: all 0.2s; white-space: nowrap; }
    .tab-btn.active { background: #10b981; color: #022c22; border-color: #34d399; }
    .tab-btn:hover:not(.active) { background: #334155; color: #fff; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 16px; margin-bottom: 16px; }
    .card h2 { font-size: 16px; color: #38bdf8; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; }
    .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 16px; }
    .stat-box { background: #0f172a; border: 1px solid #334155; padding: 12px; border-radius: 10px; text-align: center; }
    .stat-box .num { font-size: 20px; font-weight: bold; color: #10b981; }
    .stat-box .lbl { font-size: 11px; color: #94a3b8; margin-top: 4px; }
    input[type="text"] { width: 100%; padding: 10px 14px; background: #0f172a; border: 1px solid #334155; border-radius: 8px; color: #fff; font-size: 13px; margin-bottom: 12px; outline: none; }
    input[type="text"]:focus { border-color: #10b981; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #334155; }
    th { background: #0f172a; color: #a7f3d0; font-weight: 600; }
    tr:hover { background: rgba(51, 65, 85, 0.4); }
    .btn { background: #10b981; color: #022c22; border: none; padding: 8px 14px; border-radius: 8px; font-size: 12px; font-weight: bold; cursor: pointer; text-decoration: none; display: inline-block; }
    .btn:hover { background: #34d399; }
    .hidden { display: none; }
    .footer { text-align: center; font-size: 11px; color: #64748b; margin-top: 30px; padding-top: 10px; border-top: 1px solid #1e293b; }
  </style>
</head>
<body>

  <div class="header">
    <h1>🏛️ রংপুর সরকারি কলেজ, রংপুর</h1>
    <p>অফলাইন একাডেমি পোর্টাল, শিক্ষার্থী ডাটাবেজ ও ফলাফল ব্যাকআপ প্যাকেজ</p>
    <div class="badge">✓ অফলাইন রেডি — ইন্টারনেট ছাড়াই যেকোনো ডিভাইসে চলবে</div>
  </div>

  <div class="stats-grid">
    <div class="stat-box">
      <div class="num" id="total-students-count">0</div>
      <div class="lbl">মোট শিক্ষার্থী রেকর্ড</div>
    </div>
    <div class="stat-box">
      <div class="num" id="total-results-count">0</div>
      <div class="lbl">মোট নম্বর এন্ট্রি</div>
    </div>
    <div class="stat-box">
      <div class="num">২০২৫-২০২৬</div>
      <div class="lbl">চলতি শিক্ষাবর্ষ</div>
    </div>
    <div class="stat-box">
      <div class="num">অফলাইন</div>
      <div class="lbl">কানেকশন স্ট্যাটাস</div>
    </div>
  </div>

  <div class="tabs">
    <button className="tab-btn active" class="tab-btn active" onclick="switchTab('students')">👥 শিক্ষার্থী ডাটাবেজ</button>
    <button className="tab-btn" class="tab-btn" onclick="switchTab('results')">📊 ফলাফল ডাটাবেজ</button>
    <button className="tab-btn" class="tab-btn" onclick="switchTab('search')">🔍 দ্রুত রোল সার্চ</button>
    <button className="tab-btn" class="tab-btn" onclick="switchTab('backup')">💾 ব্যাকআপ ও রিস্টোর</button>
  </div>

  <!-- Tab 1: Students -->
  <div id="tab-students" class="card">
    <h2>
      <span>শিক্ষার্থী তালিকা</span>
      <button class="btn" onclick="exportStudentsJSON()">JSON ডাউনলোড</button>
    </h2>
    <input type="text" id="student-search" placeholder="নাম, রোল, রেজিস্ট্রেশন নম্বর বা বিভাগ দিয়ে খুঁজুন..." oninput="renderStudents()" />
    <div style="overflow-x: auto;">
      <table>
        <thead>
          <tr>
            <th>রোল</th>
            <th>নাম</th>
            <th>বিভাগ</th>
            <th>রেজিস্ট্রেশন</th>
            <th>সেশন</th>
            <th>আবশ্যিক বিষয়</th>
            <th>গ্রুপ বিষয়</th>
            <th>৪র্থ বিষয়</th>
          </tr>
        </thead>
        <tbody id="student-table-body"></tbody>
      </table>
    </div>
  </div>

  <!-- Tab 2: Results -->
  <div id="tab-results" class="card hidden">
    <h2>
      <span>পরীক্ষার নম্বর ও ফলাফল</span>
      <button class="btn" onclick="exportResultsJSON()">JSON ডাউনলোড</button>
    </h2>
    <input type="text" id="result-search" placeholder="রোল বা সাবজেক্ট দিয়ে খুঁজুন..." oninput="renderResults()" />
    <div style="overflow-x: auto;">
      <table>
        <thead>
          <tr>
            <th>রোল</th>
            <th>পরীক্ষা</th>
            <th>বিষয়</th>
            <th>সৃজনশীল (CQ)</th>
            <th>এমসিকিউ (MCQ)</th>
            <th>ব্যবহারিক</th>
            <th>মোট নম্বর</th>
            <th>জিডি/GPA</th>
          </tr>
        </thead>
        <tbody id="result-table-body"></tbody>
      </table>
    </div>
  </div>

  <!-- Tab 3: Search Roll -->
  <div id="tab-search" class="card hidden">
    <h2>🔍 শিক্ষার্থী ও ফলাফল অনুসন্ধান</h2>
    <input type="text" id="quick-roll" placeholder="শ্রেণি রোল লিখুন (যেমন: 101)..." oninput="quickSearchRoll()" />
    <div id="search-result-container"></div>
  </div>

  <!-- Tab 4: Backup -->
  <div id="tab-backup" class="card hidden">
    <h2>💾 ডাটাবেজ রিস্টোর ও রফতানি</h2>
    <p style="color: #94a3b8; font-size: 13px; margin-bottom: 12px;">
      এই অ্যাপটিতে আপনার কলেজের সমস্ত শিক্ষার্থীর ডাটাবেজ সুরক্ষিত অবস্থায় এমবেড করা আছে। আপনি যেকোনো সময় ডাটা ডাউনলোড বা নতুন JSON ব্যাকআপ ফাইল আপলোড করে সিঙ্ক করতে পারেন।
    </p>
    <div style="display: flex; gap: 10px; flex-wrap: wrap;">
      <button class="btn" onclick="exportFullSystemJSON()">সম্পূর্ণ সিস্টেম JSON ব্যাকআপ</button>
    </div>
  </div>

  <div class="footer">
    রংপুর সরকারি কলেজ একাডেমি পোর্টাল অফলাইন প্যাকেজ &bull; জেনারেটেড: ${new Date().toLocaleString('bn-BD')}
  </div>

  <script>
    const dbStudents = ${jsonStudents};
    const dbResults = ${jsonResults};

    document.getElementById('total-students-count').innerText = dbStudents.length;
    document.getElementById('total-results-count').innerText = dbResults.length;

    function switchTab(tab) {
      ['students', 'results', 'search', 'backup'].forEach(t => {
        document.getElementById('tab-' + t).classList.add('hidden');
      });
      document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
      
      document.getElementById('tab-' + tab).classList.remove('hidden');
      event.target.classList.add('active');

      if (tab === 'students') renderStudents();
      if (tab === 'results') renderResults();
    }

    function renderStudents() {
      const q = (document.getElementById('student-search').value || '').toLowerCase().trim();
      const tbody = document.getElementById('student-table-body');
      tbody.innerHTML = '';

      const filtered = dbStudents.filter(s => 
        !q || 
        (s.classRoll && s.classRoll.toLowerCase().includes(q)) ||
        (s.studentName && s.studentName.toLowerCase().includes(q)) ||
        (s.regNo && s.regNo.toLowerCase().includes(q)) ||
        (s.department && s.department.toLowerCase().includes(q))
      );

      if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:#64748b;">কোনো শিক্ষার্থী রেকর্ড পাওয়া যায়নি।</td></tr>';
        return;
      }

      filtered.forEach(s => {
        const tr = document.createElement('tr');
        tr.innerHTML = \`
          <td><strong style="color:#34d399;">\${s.classRoll || '-'}</strong></td>
          <td>\${s.studentName || '-'}</td>
          <td>\${s.department || '-'}</td>
          <td>\${s.regNo || '-'}</td>
          <td>\${s.session || '-'}</td>
          <td>\${(s.compulsorySubjects || []).join(', ')}</td>
          <td>\${(s.groupSubjects || []).join(', ')}</td>
          <td>\${s.fourthSubject || '-'}</td>
        \`;
        tbody.appendChild(tr);
      });
    }

    function renderResults() {
      const q = (document.getElementById('result-search').value || '').toLowerCase().trim();
      const tbody = document.getElementById('result-table-body');
      tbody.innerHTML = '';

      const filtered = dbResults.filter(r => 
        !q || 
        (r.roll && r.roll.toLowerCase().includes(q)) ||
        (r.subject && r.subject.toLowerCase().includes(q)) ||
        (r.exam && r.exam.toLowerCase().includes(q))
      );

      if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:#64748b;">কোনো ফলাফল এন্ট্রি পাওয়া যায়নি।</td></tr>';
        return;
      }

      filtered.forEach(r => {
        const tr = document.createElement('tr');
        tr.innerHTML = \`
          <td><strong style="color:#38bdf8;">\${r.roll || '-'}</strong></td>
          <td>\${r.exam || '-'}</td>
          <td>\${r.subject || '-'}</td>
          <td>\${r.cq || '0'}</td>
          <td>\${r.mcq || '0'}</td>
          <td>\${r.pra || '0'}</td>
          <td><strong style="color:#f59e0b;">\${r.total || '0'}</strong></td>
          <td><span style="background:#059669; color:#fff; padding:2px 6px; border-radius:4px;">\${r.grade || 'F'} (\${r.gpa || '0.00'})</span></td>
        \`;
        tbody.appendChild(tr);
      });
    }

    function quickSearchRoll() {
      const roll = (document.getElementById('quick-roll').value || '').trim();
      const container = document.getElementById('search-result-container');
      container.innerHTML = '';

      if (!roll) {
        container.innerHTML = '<p style="color:#64748b; font-size:12px;">অনুগ্রহ করে রোল নম্বর লিখুন।</p>';
        return;
      }

      const student = dbStudents.find(s => s.classRoll === roll);
      const studentResults = dbResults.filter(r => r.roll === roll);

      let html = '';
      if (student) {
        html += \`
          <div style="background:#0f172a; padding:12px; border-radius:8px; border:1px solid #10b981; margin-bottom:12px;">
            <h3 style="color:#34d399; font-size:14px; margin-bottom:6px;">\${student.studentName} (রোল: \${student.classRoll})</h3>
            <p style="font-size:12px; color:#cbd5e1;">বিভাগ: \${student.department} | সেশন: \${student.session} | রেজি: \${student.regNo || 'নাই'}</p>
          </div>
        \`;
      } else {
        html += '<p style="color:#ef4444; font-size:12px; margin-bottom:12px;">এই রোলের কোনো শিক্ষার্থী প্রোফাইল পাওয়া যায়নি।</p>';
      }

      if (studentResults.length > 0) {
        html += '<h4 style="color:#38bdf8; font-size:13px; margin-bottom:6px;">পরীক্ষার ফলাফল নম্বর:</h4><table><thead><tr><th>বিষয়</th><th>পরীক্ষা</th><th>CQ</th><th>MCQ</th><th>ব্যবহারিক</th><th>মোট</th><th>গ্রেড</th></tr></thead><tbody>';
        studentResults.forEach(r => {
          html += \`<tr><td>\${r.subject}</td><td>\${r.exam}</td><td>\${r.cq}</td><td>\${r.mcq}</td><td>\${r.pra}</td><td>\${r.total}</td><td>\${r.grade} (\${r.gpa})</td></tr>\`;
        });
        html += '</tbody></table>';
      } else {
        html += '<p style="color:#64748b; font-size:12px;">কোনো ফলাফল নম্বর রেকর্ড পাওয়া যায়নি।</p>';
      }

      container.innerHTML = html;
    }

    function downloadFile(content, filename, type) {
      const blob = new Blob([content], { type });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    }

    function exportStudentsJSON() {
      downloadFile(JSON.stringify(dbStudents, null, 2), 'student_database.json', 'application/json');
    }

    function exportResultsJSON() {
      downloadFile(JSON.stringify(dbResults, null, 2), 'results_database.json', 'application/json');
    }

    function exportFullSystemJSON() {
      const system = {
        collegeName: 'রংপুর সরকারি কলেজ, রংপুর',
        exportDate: new Date().toISOString(),
        studentCount: dbStudents.length,
        resultCount: dbResults.length,
        students: dbStudents,
        results: dbResults
      };
      downloadFile(JSON.stringify(system, null, 2), 'rangpur_college_full_system_backup.json', 'application/json');
    }

    // Initial render
    renderStudents();
  </script>
</body>
</html>`;
}

// Generate complete ZIP package
export async function generateFullAppZipPackage(
  students: StudentRecord[],
  results: ResultMarkEntry[]
): Promise<Blob> {
  const zip = new JSZip();

  // 1. Standalone Single-File HTML App Launcher
  const offlineAppHtml = generateOfflineAppHTML(students, results);
  zip.file('index.html', offlineAppHtml);
  zip.file('OFFLINE_APP_LAUNCHER.html', offlineAppHtml);

  // 2. Student Database JSON
  zip.file('database_students.json', JSON.stringify(students, null, 2));

  // 3. Result Marks Database JSON
  zip.file('database_results.json', JSON.stringify(results, null, 2));

  // 4. Combined System Backup JSON
  const combinedBackup = {
    collegeName: 'রংপুর সরকারি কলেজ, রংপুর',
    exportTimestamp: new Date().toISOString(),
    totalStudents: students.length,
    totalResultEntries: results.length,
    students,
    results,
  };
  zip.file('full_system_backup.json', JSON.stringify(combinedBackup, null, 2));

  // 5. CSV Exports
  zip.file('student_database.csv', convertStudentsToCSV(students));
  zip.file('result_marks_database.csv', convertResultsToCSV(results));

  // 6. Installation & Usage Instruction Guide in Bengali
  const instructions = `===================================================================
🏛️ রংপুর সরকারি কলেজ, রংপুর - পূর্ণাঙ্গ অ্যাপ ও ডাটাবেজ ব্যাকআপ প্যাকেজ
===================================================================

অভিনন্দন! আপনি সমগ্র একাডেমি পোর্টাল অ্যাপ ও ডাটাবেজের সর্বাধুনিক ব্যাকআপ ডাউনলোড করেছেন।

📁 এই প্যাকেজে অন্তর্ভুক্ত ফাইলসমূহ:
-------------------------------------------------------------------
1. index.html / OFFLINE_APP_LAUNCHER.html:
   - অফলাইন সিঙ্গল-ফাইল ওয়েব অ্যাপ্লিকেশন।
   - ইন্টারনেট ছাড়াই যেকোনো মোবাইল বা কম্পিউটারের ব্রাউজারে ডাবল ক্লিক করলেই রান হবে।

2. database_students.json:
   - বর্তমানের সংরক্ষিত সকল শিক্ষার্থীর প্রোফাইল তথ্য (JSON ফরম্যাটে)।

3. database_results.json:
   - বর্তমানের সমস্ত বিষয়ভিত্তিক পরীক্ষার নম্বর ও ফলাফল রেকর্ড।

4. full_system_backup.json:
   - শিক্ষার্থী ও ফলাফলসহ সম্পূর্ণ সিস্টেমের সমন্বিত ব্যাকআপ।

5. student_database.csv & result_marks_database.csv:
   - এক্সেল (Microsoft Excel) বা Google Sheets এ সরাসরি খোলার উপযোগী টেবিল ফাইল।

-------------------------------------------------------------------
📱 মোবাইলে ব্যবহারের নিয়ম (Android / iPhone):
-------------------------------------------------------------------
১. জিপ (ZIP) ফাইলটি আনজিপ করুন।
২. 'index.html' অথবা 'OFFLINE_APP_LAUNCHER.html' ফাইলটিতে টাচ করে যেকোনো ব্রাউজারে (Chrome / Safari) ওপেন করুন।
৩. Chrome ব্রাউজারের ৩ ডট মেনু থেকে "Add to Home screen" চাপুন।
৪. আপনার ফোনের হোমস্কিনে সরাসরি অ্যাপের মতো শর্টকাট তৈরি হয়ে যাবে।

-------------------------------------------------------------------
💻 পিসিতে ব্যবহারের নিয়ম (Windows / Mac / Linux):
-------------------------------------------------------------------
১. জিপ ফাইলটি আনজিপ/এক্সট্র্যাক্ট করুন।
২. 'index.html' ফাইলে ডাবল ক্লিক করুন।
৩. আপনার কম্পিউটার স্ক্রিনে সম্পূর্ণ অফলাইন ডাটাবেজ সহ পোর্টাল চালু হবে।

-------------------------------------------------------------------
জেনারেট সময়: ${new Date().toLocaleString('bn-BD')}
===================================================================
`;

  zip.file('INSTRUCTIONS_নির্দেশনা.txt', instructions);

  // Generate ZIP blob
  return await zip.generateAsync({ type: 'blob' });
}
