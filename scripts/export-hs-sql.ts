import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';

// === CHỈNH CẤU HÌNH Ở ĐÂY ===
const INPUT_XLSX = 'VN2026_AI checked version 1.xlsx';
const SHEET_NAME = 'Sheet1';
const COUNTRY_CODE = 'VN';
const BATCH_SIZE = 150;
const OUT_DIR = path.resolve('sql_batches');

function cleanVal(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

function sqlStr(s: string): string {
  if (!s) return 'NULL';
  return `'${s.replace(/'/g, "''")}'`;
}

function main() {
  const inputPath = path.resolve(INPUT_XLSX);
  if (!fs.existsSync(inputPath)) {
    console.error(`Không tìm thấy file: ${inputPath}`);
    process.exit(1);
  }

  const workbook = XLSX.readFile(inputPath, { cellDates: false });
  const sheet = workbook.Sheets[SHEET_NAME] || workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) {
    console.error(`Không tìm thấy sheet "${SHEET_NAME}" trong file.`);
    process.exit(1);
  }

  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Lưu ngữ cảnh Phần / Chương để fill-down xuống các dòng mã HS 8 số bên dưới
  let currentSection = '';
  let currentSectionNote = '';
  let currentChapter = '';
  let currentChapterNote = '';

  const rowsSql: string[] = [];

  for (let rIdx = 0; rIdx < aoa.length; rIdx += 1) {
    const row = aoa[rIdx] || [];

    // Row 0 là số thứ tự cột (1..20), Row 1 là tên cột header
    if (rIdx >= 2) {
      const secVal = cleanVal(row[0]);
      const secNoteVal = cleanVal(row[1]);
      const chapVal = cleanVal(row[2]);
      const chapNoteVal = cleanVal(row[3]);

      if (secVal) currentSection = secVal;
      if (secNoteVal) currentSectionNote = secNoteVal;
      if (chapVal) currentChapter = chapVal;
      if (chapNoteVal) currentChapterNote = chapNoteVal;
    }

    if (rIdx < 2) continue;

    const hsCode = cleanVal(row[11]).replace(/\D+/g, '');
    if (!/^\d{8}$/.test(hsCode)) continue;

    const descVi = cleanVal(row[12]) || `Mã HS ${hsCode}`;
    const descEn = cleanVal(row[13]);
    const unit = cleanVal(row[14]) || cleanVal(row[15]);

    const tdata: Record<string, string> = {
      section: currentSection,
      sectionNote: currentSectionNote,
      sectionTitle: [currentSection, currentSectionNote].filter(Boolean).join(' - '),
      chapter: currentChapter,
      chapterNote: currentChapterNote,
      chapterTitle: [currentChapter, currentChapterNote].filter(Boolean).join(' - '),
      hs4: cleanVal(row[4]),
      desc4Vi: cleanVal(row[5]),
      desc4En: cleanVal(row[6]),
      hsRemainder: cleanVal(row[7]),
      descRemainderVi: cleanVal(row[8]),
      descRemainderEn: cleanVal(row[9]),
      vCol: cleanVal(row[10]),
      hsCode,
      descriptionVi: cleanVal(row[12]),
      descriptionEn: descEn,
      unit,
      unitVi: cleanVal(row[14]),
      unitEn: cleanVal(row[15]),
      nkTtRate: cleanVal(row[16]),
      nkTtDoc: cleanVal(row[17]),
      nkTtEffective: cleanVal(row[18]),
      nkMfnRate: cleanVal(row[19]),
      nkMfnDoc: cleanVal(row[20]),
      nkMfnEffective: cleanVal(row[21]),
      vatRate: cleanVal(row[22]),
      vatDoc: cleanVal(row[23]),
      vatEffective: cleanVal(row[24]),
      hsPolicy: cleanVal(row[105]),
      vatReduction: cleanVal(row[106]),
    };

    const totalCols = Math.max(107, row.length);
    for (let cIdx = 0; cIdx < totalCols; cIdx += 1) {
      const val = cleanVal(row[cIdx]);
      if (val !== '') {
        tdata[`col_${cIdx + 1}`] = val;
      }
    }

    const jsonStr = JSON.stringify(tdata);
    const tag = `$tmpl_${hsCode}_${rIdx}$`;

    rowsSql.push(
      `(gen_random_uuid()::text, '${COUNTRY_CODE}', ${sqlStr(hsCode)}, ` +
        `${sqlStr(descVi)}, ${sqlStr(descEn)}, ${sqlStr(unit)}, ` +
        `NOW()::timestamp, NOW()::timestamp, ${tag}${jsonStr}${tag}::jsonb)`
    );
  }

  const totalBatches = Math.max(1, Math.ceil(rowsSql.length / BATCH_SIZE));

  fs.writeFileSync(
    path.join(OUT_DIR, '00_create_staging.sql'),
    `CREATE TABLE IF NOT EXISTS public.stg_hs_codes (
  "id" text,
  "countryCode" text,
  "hsCode" text,
  "descriptionVi" text,
  "descriptionEn" text,
  "unit" text,
  "createdAt" timestamp without time zone,
  "updatedAt" timestamp without time zone,
  "templateData" jsonb
);
TRUNCATE TABLE public.stg_hs_codes;
`,
    'utf8'
  );

  for (let b = 0; b < totalBatches; b += 1) {
    const chunk = rowsSql.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
    const fileName = `${String(b + 1).padStart(2, '0')}_batch.sql`;
    const content =
      'INSERT INTO public.stg_hs_codes ("id", "countryCode", "hsCode", "descriptionVi", ' +
      '"descriptionEn", "unit", "createdAt", "updatedAt", "templateData")\nVALUES\n' +
      chunk.join(',\n') +
      ';\n';
    fs.writeFileSync(path.join(OUT_DIR, fileName), content, 'utf8');
  }

  fs.writeFileSync(
    path.join(OUT_DIR, '99_sync_to_hscode.sql'),
    `BEGIN;

INSERT INTO "HsCode" (
  "id",
  "countryCode",
  "hsCode",
  "descriptionVi",
  "descriptionEn",
  "unit",
  "createdAt",
  "updatedAt",
  "templateData"
)
SELECT DISTINCT ON (s."countryCode", s."hsCode")
  s."id",
  s."countryCode",
  s."hsCode",
  s."descriptionVi",
  s."descriptionEn",
  s."unit",
  s."createdAt",
  s."updatedAt",
  s."templateData"
FROM public.stg_hs_codes s
WHERE s."hsCode" ~ '^\\d{8}$'
ORDER BY s."countryCode", s."hsCode", s."createdAt" DESC
ON CONFLICT ("countryCode", "hsCode") DO UPDATE SET
  "descriptionVi" = EXCLUDED."descriptionVi",
  "descriptionEn" = EXCLUDED."descriptionEn",
  "unit" = EXCLUDED."unit",
  "templateData" = EXCLUDED."templateData",
  "updatedAt" = NOW()::timestamp;

DROP TABLE IF EXISTS public.stg_hs_codes;

COMMIT;

SELECT "countryCode", COUNT(*) AS total_rows
FROM "HsCode"
GROUP BY "countryCode";
`,
    'utf8'
  );

  console.log(`Đã xuất ${totalBatches} file lô trong thư mục "${OUT_DIR}" (tổng ${rowsSql.length} dòng hợp lệ).`);
}

main();