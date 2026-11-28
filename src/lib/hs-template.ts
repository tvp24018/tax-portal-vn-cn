import * as XLSX from 'xlsx';

export interface TemplateColumnDef {
  colIndex: number; // 1..107 (Dòng 1)
  header: string;   // Tiêu đề (Dòng 2)
  key: string;      // Khóa lưu trong templateData
  group:
    | 'classification'
    | 'unit'
    | 'import_tax'
    | 'vat'
    | 'fta'
    | 'special_tax'
    | 'export_tax'
    | 'env_tax'
    | 'policy';
}

export const HS_TEMPLATE_COLUMNS: TemplateColumnDef[] = [
  { colIndex: 1, header: 'Phần', key: 'section', group: 'classification' },
  { colIndex: 2, header: 'Chú giải phần', key: 'sectionNote', group: 'classification' },
  { colIndex: 3, header: 'Chương', key: 'chapter', group: 'classification' },
  { colIndex: 4, header: 'Chú giải chương', key: 'chapterNote', group: 'classification' },
  { colIndex: 5, header: 'Mã 4 số', key: 'hs4', group: 'classification' },
  { colIndex: 6, header: 'Miểu tả - 4 số', key: 'desc4Vi', group: 'classification' },
  { colIndex: 7, header: 'Miêu tả tiếng anh - 4 số', key: 'desc4En', group: 'classification' },
  { colIndex: 8, header: 'Mã Phần Còn Lại', key: 'hsRemainder', group: 'classification' },
  { colIndex: 9, header: 'Miểu tả - Phần còn lại', key: 'descRemainderVi', group: 'classification' },
  { colIndex: 10, header: 'Miêu tả tiếng anh - Phần còn lại', key: 'descRemainderEn', group: 'classification' },
  { colIndex: 11, header: 'V', key: 'vFlag', group: 'classification' },
  { colIndex: 12, header: 'Mã hàng', key: 'hsCode', group: 'classification' },
  { colIndex: 13, header: 'Mô tả hàng hoá - Tiếng Việt', key: 'descriptionVi', group: 'classification' },
  { colIndex: 14, header: 'Mô tả hàng hoá - Tiếng Anh', key: 'descriptionEn', group: 'classification' },
  { colIndex: 15, header: 'Đơn vị tính', key: 'unitVi', group: 'unit' },
  { colIndex: 16, header: 'Unit of quantity', key: 'unitEn', group: 'unit' },

  { colIndex: 17, header: 'NK TT', key: 'nkTtRate', group: 'import_tax' },
  { colIndex: 18, header: 'Văn bản (NK TT)', key: 'nkTtDoc', group: 'import_tax' },
  { colIndex: 19, header: 'Ngày hiệu lực (NK TT)', key: 'nkTtEffective', group: 'import_tax' },

  { colIndex: 20, header: 'NK ưu đãi', key: 'nkMfnRate', group: 'import_tax' },
  { colIndex: 21, header: 'Văn bản (NK ưu đãi)', key: 'nkMfnDoc', group: 'import_tax' },
  { colIndex: 22, header: 'Ngày hiệu lực (NK ưu đãi)', key: 'nkMfnEffective', group: 'import_tax' },

  { colIndex: 23, header: 'VAT', key: 'vatRate', group: 'vat' },
  { colIndex: 24, header: 'Văn bản (VAT)', key: 'vatDoc', group: 'vat' },
  { colIndex: 25, header: 'Ngày hiệu lực (VAT)', key: 'vatEffective', group: 'vat' },

  { colIndex: 26, header: 'ACFTA', key: 'fta_ACFTA', group: 'fta' },
  { colIndex: 27, header: 'Văn bản (ACFTA)', key: 'ftaDoc_ACFTA', group: 'fta' },
  { colIndex: 28, header: 'Ngày hiệu lực (ACFTA)', key: 'ftaEff_ACFTA', group: 'fta' },

  { colIndex: 29, header: 'ATIGA', key: 'fta_ATIGA', group: 'fta' },
  { colIndex: 30, header: 'Văn bản (ATIGA)', key: 'ftaDoc_ATIGA', group: 'fta' },
  { colIndex: 31, header: 'Ngày hiệu lực (ATIGA)', key: 'ftaEff_ATIGA', group: 'fta' },

  { colIndex: 32, header: 'AJCEP', key: 'fta_AJCEP', group: 'fta' },
  { colIndex: 33, header: 'Văn bản (AJCEP)', key: 'ftaDoc_AJCEP', group: 'fta' },
  { colIndex: 34, header: 'Ngày hiệu lực (AJCEP)', key: 'ftaEff_AJCEP', group: 'fta' },

  { colIndex: 35, header: 'VJEPA', key: 'fta_VJEPA', group: 'fta' },
  { colIndex: 36, header: 'Văn bản (VJEPA)', key: 'ftaDoc_VJEPA', group: 'fta' },
  { colIndex: 37, header: 'Ngày hiệu lực (VJEPA)', key: 'ftaEff_VJEPA', group: 'fta' },

  { colIndex: 38, header: 'AKFTA', key: 'fta_AKFTA', group: 'fta' },
  { colIndex: 39, header: 'Văn bản (AKFTA)', key: 'ftaDoc_AKFTA', group: 'fta' },
  { colIndex: 40, header: 'Ngày hiệu lực (AKFTA)', key: 'ftaEff_AKFTA', group: 'fta' },

  { colIndex: 41, header: 'AANZFTA', key: 'fta_AANZFTA', group: 'fta' },
  { colIndex: 42, header: 'Văn bản (AANZFTA)', key: 'ftaDoc_AANZFTA', group: 'fta' },
  { colIndex: 43, header: 'Ngày hiệu lực (AANZFTA)', key: 'ftaEff_AANZFTA', group: 'fta' },

  { colIndex: 44, header: 'AIFTA', key: 'fta_AIFTA', group: 'fta' },
  { colIndex: 45, header: 'Văn bản (AIFTA)', key: 'ftaDoc_AIFTA', group: 'fta' },
  { colIndex: 46, header: 'Ngày hiệu lực (AIFTA)', key: 'ftaEff_AIFTA', group: 'fta' },

  { colIndex: 47, header: 'VKFTA', key: 'fta_VKFTA', group: 'fta' },
  { colIndex: 48, header: 'Văn bản (VKFTA)', key: 'ftaDoc_VKFTA', group: 'fta' },
  { colIndex: 49, header: 'Ngày hiệu lực (VKFTA)', key: 'ftaEff_VKFTA', group: 'fta' },

  { colIndex: 50, header: 'VCFTA', key: 'fta_VCFTA', group: 'fta' },
  { colIndex: 51, header: 'Văn bản (VCFTA)', key: 'ftaDoc_VCFTA', group: 'fta' },
  { colIndex: 52, header: 'Ngày hiệu lực (VCFTA)', key: 'ftaEff_VCFTA', group: 'fta' },

  { colIndex: 53, header: 'VN-EAEU', key: 'fta_VN_EAEU', group: 'fta' },
  { colIndex: 54, header: 'Văn bản (VN-EAEU)', key: 'ftaDoc_VN_EAEU', group: 'fta' },
  { colIndex: 55, header: 'Ngày hiệu lực (VN-EAEU)', key: 'ftaEff_VN_EAEU', group: 'fta' },

  { colIndex: 56, header: 'CPTPP', key: 'fta_CPTPP', group: 'fta' },
  { colIndex: 57, header: 'Văn bản (CPTPP)', key: 'ftaDoc_CPTPP', group: 'fta' },
  { colIndex: 58, header: 'Ngày hiệu lực (CPTPP)', key: 'ftaEff_CPTPP', group: 'fta' },

  { colIndex: 59, header: 'AHKFTA', key: 'fta_AHKFTA', group: 'fta' },
  { colIndex: 60, header: 'Văn bản (AHKFTA)', key: 'ftaDoc_AHKFTA', group: 'fta' },
  { colIndex: 61, header: 'Ngày hiệu lực (AHKFTA)', key: 'ftaEff_AHKFTA', group: 'fta' },

  { colIndex: 62, header: 'VNCU', key: 'fta_VNCU', group: 'fta' },
  { colIndex: 63, header: 'Văn bản (VNCU)', key: 'ftaDoc_VNCU', group: 'fta' },
  { colIndex: 64, header: 'Ngày hiệu lực (VNCU)', key: 'ftaEff_VNCU', group: 'fta' },

  { colIndex: 65, header: 'EVFTA', key: 'fta_EVFTA', group: 'fta' },
  { colIndex: 66, header: 'Văn bản (EVFTA)', key: 'ftaDoc_EVFTA', group: 'fta' },
  { colIndex: 67, header: 'Ngày hiệu lực (EVFTA)', key: 'ftaEff_EVFTA', group: 'fta' },

  { colIndex: 68, header: 'UKVFTA', key: 'fta_UKVFTA', group: 'fta' },
  { colIndex: 69, header: 'Văn bản (UKVFTA)', key: 'ftaDoc_UKVFTA', group: 'fta' },
  { colIndex: 70, header: 'Ngày hiệu lực (UKVFTA)', key: 'ftaEff_UKVFTA', group: 'fta' },

  { colIndex: 71, header: 'VN-LAO', key: 'fta_VN_LAO', group: 'fta' },
  { colIndex: 72, header: 'Văn bản (VN-LAO)', key: 'ftaDoc_VN_LAO', group: 'fta' },
  { colIndex: 73, header: 'Ngày hiệu lực (VN-LAO)', key: 'ftaEff_VN_LAO', group: 'fta' },

  { colIndex: 74, header: 'VIFTA', key: 'fta_VIFTA', group: 'fta' },
  { colIndex: 75, header: 'Văn bản (VIFTA)', key: 'ftaDoc_VIFTA', group: 'fta' },
  { colIndex: 76, header: 'Ngày hiệu lực (VIFTA)', key: 'ftaEff_VIFTA', group: 'fta' },

  { colIndex: 77, header: 'RCEPT A', key: 'fta_RCEPT_A', group: 'fta' },
  { colIndex: 78, header: 'RCEPT B', key: 'fta_RCEPT_B', group: 'fta' },
  { colIndex: 79, header: 'RCEPT C', key: 'fta_RCEPT_C', group: 'fta' },
  { colIndex: 80, header: 'RCEPT D', key: 'fta_RCEPT_D', group: 'fta' },
  { colIndex: 81, header: 'RCEPT E', key: 'fta_RCEPT_E', group: 'fta' },
  { colIndex: 82, header: 'RCEPT F', key: 'fta_RCEPT_F', group: 'fta' },
  { colIndex: 83, header: 'Văn bản (RCEPT)', key: 'ftaDoc_RCEPT', group: 'fta' },
  { colIndex: 84, header: 'Ngày hiệu lực (RCEPT)', key: 'ftaEff_RCEPT', group: 'fta' },

  { colIndex: 85, header: 'N/A (85)', key: 'na_85', group: 'policy' },
  { colIndex: 86, header: 'N/A (86)', key: 'na_86', group: 'policy' },
  { colIndex: 87, header: 'N/A (87)', key: 'na_87', group: 'policy' },

  { colIndex: 88, header: 'TTĐB', key: 'specialTaxRate', group: 'special_tax' },
  { colIndex: 89, header: 'Văn bản (TTĐB)', key: 'specialTaxDoc', group: 'special_tax' },
  { colIndex: 90, header: 'Ngày hiệu lực (TTĐB)', key: 'specialTaxEffective', group: 'special_tax' },

  { colIndex: 91, header: 'XK', key: 'exportRate', group: 'export_tax' },
  { colIndex: 92, header: 'Văn bản (XK)', key: 'exportDoc', group: 'export_tax' },
  { colIndex: 93, header: 'Ngày hiệu lực (XK)', key: 'exportEffective', group: 'export_tax' },

  { colIndex: 94, header: 'XK CPTPP', key: 'xkCptppRate', group: 'export_tax' },
  { colIndex: 95, header: 'Văn bản (XK CPTPP)', key: 'xkCptppDoc', group: 'export_tax' },
  { colIndex: 96, header: 'Ngày hiệu lực (XK CPTPP)', key: 'xkCptppEffective', group: 'export_tax' },

  { colIndex: 97, header: 'XK EV', key: 'xkEvRate', group: 'export_tax' },
  { colIndex: 98, header: 'Văn bản (XK EV)', key: 'xkEvDoc', group: 'export_tax' },
  { colIndex: 99, header: 'Ngày hiệu lực (XK EV)', key: 'xkEvEffective', group: 'export_tax' },

  { colIndex: 100, header: 'XK UKV', key: 'xkUkvRate', group: 'export_tax' },
  { colIndex: 101, header: 'Văn bản (XK UKV)', key: 'xkUkvDoc', group: 'export_tax' },
  { colIndex: 102, header: 'Ngày hiệu lực (XK UKV)', key: 'xkUkvEffective', group: 'export_tax' },

  { colIndex: 103, header: 'Thuế BVMT', key: 'envTaxRate', group: 'env_tax' },
  { colIndex: 104, header: 'Văn bản (Thuế BVMT)', key: 'envTaxDoc', group: 'env_tax' },
  { colIndex: 105, header: 'Ngày hiệu lực (Thuế BVMT)', key: 'envTaxEffective', group: 'env_tax' },

  { colIndex: 106, header: 'Chính sách mặt hàng theo mã HS', key: 'hsPolicy', group: 'policy' },
  { colIndex: 107, header: 'Giảm VAT', key: 'vatReduction', group: 'vat' },
];

export function cleanCellValue(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw).replace(/\u00a0/g, ' ').trim();
}

export function normalizeHsCode(raw: unknown): string {
  return cleanCellValue(raw).replace(/[^0-9A-Za-z.-]/g, '').toUpperCase();
}

export function parseTemplateRowsFromBuffer(buffer: ArrayBuffer | Buffer): {
  totalCols: number;
  headers: string[];
  rows: Array<{ rowNumber: number; data: Record<string, string> }>;
} {
  const wb = XLSX.read(buffer, { type: 'buffer', raw: false });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    defval: '',
    blankrows: false,
  });

  if (!matrix || matrix.length < 2) {
    throw new Error(
      'File thiếu cấu trúc mẫu: Dòng 1 phải là số lượng/chỉ số cột (1..107), Dòng 2 là tiêu đề cột.'
    );
  }

  const row1 = matrix[0] || [];
  const row2 = matrix[1] || [];
  const colCount = Math.max(row1.length, row2.length, HS_TEMPLATE_COLUMNS.length);

  const headers: string[] = [];
  for (let c = 0; c < colCount; c++) {
    const fallback = HS_TEMPLATE_COLUMNS[c]?.header || `Cột ${c + 1}`;
    const h = cleanCellValue(row2[c]);
    headers.push(h || fallback);
  }

  const rows: Array<{ rowNumber: number; data: Record<string, string> }> = [];
  // Dữ liệu bắt đầu từ dòng 3 (index 2)
  for (let r = 2; r < matrix.length; r++) {
    const rawRow = matrix[r] || [];
    const entry: Record<string, string> = {};
    let hasAny = false;

    for (let c = 0; c < HS_TEMPLATE_COLUMNS.length; c++) {
      const def = HS_TEMPLATE_COLUMNS[c];
      const val = cleanCellValue(rawRow[c]);
      entry[def.key] = val;
      if (val) hasAny = true;
    }

    // Lưu thêm các cột dư nếu file có > 107 cột
    for (let c = HS_TEMPLATE_COLUMNS.length; c < colCount; c++) {
      const val = cleanCellValue(rawRow[c]);
      entry[`col_${c + 1}`] = val;
      if (val) hasAny = true;
    }

    if (hasAny && normalizeHsCode(entry.hsCode)) {
      entry.hsCode = normalizeHsCode(entry.hsCode);
      rows.push({ rowNumber: r + 1, data: entry });
    }
  }

  return {
    totalCols: colCount,
    headers,
    rows,
  };
}

export function extractFtaMap(data: Record<string, string>): Record<string, string> {
  const ftaKeys = [
    'ACFTA',
    'ATIGA',
    'AJCEP',
    'VJEPA',
    'AKFTA',
    'AANZFTA',
    'AIFTA',
    'VKFTA',
    'VCFTA',
    'VN_EAEU',
    'CPTPP',
    'AHKFTA',
    'VNCU',
    'EVFTA',
    'UKVFTA',
    'VN_LAO',
    'VIFTA',
    'RCEPT_A',
    'RCEPT_B',
    'RCEPT_C',
    'RCEPT_D',
    'RCEPT_E',
    'RCEPT_F',
  ];
  const out: Record<string, string> = {};
  for (const k of ftaKeys) {
    const val = cleanCellValue(data[`fta_${k}`]);
    if (val !== '') {
      out[k.replace('_', '-')] = val;
    }
  }
  return out;
}

export function buildTemplateWorkbookBuffer(sampleRows?: Array<Record<string, string>>): Buffer {
  const row1 = HS_TEMPLATE_COLUMNS.map((c) => c.colIndex);
  const row2 = HS_TEMPLATE_COLUMNS.map((c) => c.header);
  const aoa: unknown[][] = [row1, row2];

  if (sampleRows && sampleRows.length > 0) {
    for (const r of sampleRows) {
      aoa.push(HS_TEMPLATE_COLUMNS.map((col) => r[col.key] ?? ''));
    }
  } else {
    // 1 dòng mẫu trống để admin điền nhanh
    aoa.push(HS_TEMPLATE_COLUMNS.map((col) => (col.key === 'hsCode' ? '09012110' : '')));
  }

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}