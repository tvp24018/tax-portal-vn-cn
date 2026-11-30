'use client';

import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { buildTemplateWorkbookBuffer, normalizeHsCode } from '@/lib/hs-template';

interface DuplicateRowNotice {
  row: number;
  hsCode: string;
  message: string;
}

interface ImportReportData {
  totalCols: number;
  processedRows: number;
  successCount: number;
  failedCount: number;
  duplicateRows?: DuplicateRowNotice[];
  errors: Array<{ row: number; hsCode?: string; message: string }>;
}

const BATCH_SIZE = 300;

export default function AdminHsTemplateManager() {
  const [countryCode, setCountryCode] = useState<'VN' | 'CN'>('VN');

  // Form cập nhật 1 mã HS theo template
  const [formData, setFormData] = useState<Record<string, string>>({
    section: '',
    sectionNote: '',
    chapter: '',
    chapterNote: '',
    hs4: '',
    desc4Vi: '',
    desc4En: '',
    hsRemainder: '',
    descRemainderVi: '',
    descRemainderEn: '',
    hsCode: '',
    descriptionVi: '',
    descriptionEn: '',
    unitVi: '',
    unitEn: '',
    nkTtRate: '',
    nkTtDoc: '',
    nkTtEffective: '',
    nkMfnRate: '',
    nkMfnDoc: '',
    nkMfnEffective: '',
    vatRate: '',
    vatDoc: '',
    vatEffective: '',
    vatReduction: '',
    specialTaxRate: '',
    specialTaxDoc: '',
    specialTaxEffective: '',
    exportRate: '',
    exportDoc: '',
    exportEffective: '',
    xkCptppRate: '',
    xkEvRate: '',
    xkUkvRate: '',
    envTaxRate: '',
    envTaxDoc: '',
    envTaxEffective: '',
    fta_ACFTA: '',
    fta_ATIGA: '',
    fta_AJCEP: '',
    fta_VJEPA: '',
    fta_AKFTA: '',
    fta_AANZFTA: '',
    fta_AIFTA: '',
    fta_VKFTA: '',
    fta_VCFTA: '',
    fta_VN_EAEU: '',
    fta_CPTPP: '',
    fta_AHKFTA: '',
    fta_VNCU: '',
    fta_EVFTA: '',
    fta_UKVFTA: '',
    fta_VN_LAO: '',
    fta_VIFTA: '',
    fta_RCEPT_A: '',
    fta_RCEPT_B: '',
    fta_RCEPT_C: '',
    fta_RCEPT_D: '',
    fta_RCEPT_E: '',
    fta_RCEPT_F: '',
    ftaDoc_RCEPT: '',
    ftaEff_RCEPT: '',
    hsPolicy: '',
  });

  const [savingSingle, setSavingSingle] = useState(false);
  const [singleMessage, setSingleMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Upload file cập nhật hàng loạt
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [importReport, setImportReport] = useState<ImportReportData | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);

  const setField = (key: string, val: string) => {
    setFormData((prev) => ({ ...prev, [key]: val }));
  };

  const handleDownloadSample = () => {
    const buf = buildTemplateWorkbookBuffer([
      {
        ...formData,
        hsCode: normalizeHsCode(formData.hsCode) || '09012110',
        descriptionVi: formData.descriptionVi || 'Cà phê đã rang, chưa khử cafein',
      },
    ]);
    const blob = new Blob([new Uint8Array(buf)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hs-code-template-${countryCode}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSingle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSingleMessage(null);
    const cleanCode = normalizeHsCode(formData.hsCode);
    if (!cleanCode) {
      setSingleMessage({ type: 'err', text: 'Vui lòng nhập Mã hàng (HS Code).' });
      return;
    }

    setSavingSingle(true);
    try {
      const res = await fetch('/api/admin/hs-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode,
          hsCode: cleanCode,
          descriptionVi: formData.descriptionVi,
          descriptionEn: formData.descriptionEn,
          unit: formData.unitVi || formData.unitEn,
          templateData: { ...formData, hsCode: cleanCode },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSingleMessage({
          type: 'err',
          text:
            json.error ||
            `Mã HS ${cleanCode} (${countryCode}) cập nhật không thành công do đã tồn tại trong hệ thống.`,
        });
      } else {
        setSingleMessage({
          type: 'ok',
          text: `Đã cập nhật nội dung mã HS ${cleanCode} (${countryCode}) thành công`,
        });
      }
    } catch {
      setSingleMessage({ type: 'err', text: 'Lỗi kết nối máy chủ khi lưu mã HS.' });
    } finally {
      setSavingSingle(false);
    }
  };

  const handleBulkUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    setImportReport(null);
    setUploadProgress(null);
    setDuplicateModalOpen(false);

    if (!selectedFile) {
      setImportError('Vui lòng chọn file Excel (.xlsx) hoặc CSV trước khi tải lên.');
      return;
    }

    setUploading(true);
    try {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        setImportError('File không có sheet dữ liệu hợp lệ.');
        return;
      }

      const sheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<Array<string | number | null>>(sheet, {
        header: 1,
        defval: '',
      });

      if (!Array.isArray(rawRows) || rawRows.length < 3) {
        setImportError('File thiếu dòng tiêu đề hoặc không có dữ liệu từ dòng 3 trở đi.');
        return;
      }

      const headerRow1 = rawRows[0] ?? [];
      const headerRow2 = rawRows[1] ?? [];
      const dataRows = rawRows.slice(2);

      const totalBatches = Math.max(1, Math.ceil(dataRows.length / BATCH_SIZE));
      const aggregated: ImportReportData = {
        totalCols: Math.max(headerRow1.length, headerRow2.length),
        processedRows: 0,
        successCount: 0,
        failedCount: 0,
        duplicateRows: [],
        errors: [],
      };

      for (let batchIdx = 0; batchIdx < totalBatches; batchIdx += 1) {
        const start = batchIdx * BATCH_SIZE;
        const end = start + BATCH_SIZE;
        const chunk = dataRows.slice(start, end);

        setUploadProgress(
          `Đang xử lý lô ${batchIdx + 1}/${totalBatches} (${Math.min(end, dataRows.length)}/${dataRows.length} dòng)...`
        );

        const res = await fetch('/api/admin/hs-codes/import', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            countryCode,
            fileName: selectedFile.name,
            headerRow1,
            headerRow2,
            rows: chunk,
            startRowNumber: start + 3,
            batchIndex: batchIdx,
            totalBatches,
          }),
        });

        if (res.status === 413) {
          setImportError(
            `Lô ${batchIdx + 1}/${totalBatches} vượt quá giới hạn kích thước request (413). Hãy giảm BATCH_SIZE xuống 100.`
          );
          return;
        }

        const json = (await res.json()) as Partial<ImportReportData> & { error?: string };
        if (!res.ok) {
          setImportError(json.error || `Import thất bại ở lô ${batchIdx + 1}/${totalBatches}.`);
          return;
        }

        if (typeof json.totalCols === 'number' && json.totalCols > aggregated.totalCols) {
          aggregated.totalCols = json.totalCols;
        }
        aggregated.processedRows += Number(json.processedRows ?? chunk.length);
        aggregated.successCount += Number(json.successCount ?? 0);
        aggregated.failedCount += Number(json.failedCount ?? 0);
        if (Array.isArray(json.duplicateRows)) {
          aggregated.duplicateRows?.push(...json.duplicateRows);
        }
        if (Array.isArray(json.errors)) {
          aggregated.errors.push(...json.errors);
        }
      }

      setImportReport(aggregated);
      if (aggregated.duplicateRows && aggregated.duplicateRows.length > 0) {
        setDuplicateModalOpen(true);
      }
    } catch {
      setImportError('Lỗi đọc hoặc gửi dữ liệu file lên máy chủ.');
    } finally {
      setUploadProgress(null);
      setUploading(false);
    }
  };

  const duplicateRows = importReport?.duplicateRows ?? [];

  const ftaCodes = [
    ['ACFTA', 'fta_ACFTA'],
    ['ATIGA', 'fta_ATIGA'],
    ['AJCEP', 'fta_AJCEP'],
    ['VJEPA', 'fta_VJEPA'],
    ['AKFTA', 'fta_AKFTA'],
    ['AANZFTA', 'fta_AANZFTA'],
    ['AIFTA', 'fta_AIFTA'],
    ['VKFTA', 'fta_VKFTA'],
    ['VCFTA', 'fta_VCFTA'],
    ['VN-EAEU', 'fta_VN_EAEU'],
    ['CPTPP', 'fta_CPTPP'],
    ['AHKFTA', 'fta_AHKFTA'],
    ['VNCU', 'fta_VNCU'],
    ['EVFTA', 'fta_EVFTA'],
    ['UKVFTA', 'fta_UKVFTA'],
    ['VN-LAO', 'fta_VN_LAO'],
    ['VIFTA', 'fta_VIFTA'],
    ['RCEPT A', 'fta_RCEPT_A'],
    ['RCEPT B', 'fta_RCEPT_B'],
    ['RCEPT C', 'fta_RCEPT_C'],
    ['RCEPT D', 'fta_RCEPT_D'],
    ['RCEPT E', 'fta_RCEPT_E'],
    ['RCEPT F', 'fta_RCEPT_F'],
  ] as const;

  return (
    <div className="space-y-8">
      {/* Thanh chọn thị trường & tải file mẫu */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Quản lý &amp; Cập nhật HS Code theo mẫu Template
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Quy cách file: Dòng 1 là số thứ tự cột, Dòng 2 là tiêu đề cột, từ Dòng 3 trở đi là dữ liệu.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={countryCode}
            onChange={(e) => setCountryCode(e.target.value as 'VN' | 'CN')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            <option value="VN">Thị trường: Việt Nam (VN)</option>
            <option value="CN">Thị trường: Trung Quốc (CN)</option>
          </select>

          <button
            type="button"
            onClick={handleDownloadSample}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            Tải file mẫu (.xlsx)
          </button>
        </div>
      </div>

      {/* CHỨC NĂNG 2: Update hàng loạt bằng file Excel/CSV */}
      <form
        onSubmit={handleBulkUpload}
        className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            2. Update hàng loạt bằng file Template
          </h3>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
            Hỗ trợ .xlsx / .csv
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
            className="block w-full rounded-lg border border-slate-300 text-sm file:mr-4 file:border-0 file:bg-slate-900 file:px-4 file:py-2.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800"
          />
          <button
            type="submit"
            disabled={uploading}
            className="shrink-0 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {uploading ? 'Đang xử lý...' : 'Tải lên & Cập nhật'}
          </button>
        </div>

        {uploadProgress && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs font-medium text-blue-900">
            {uploadProgress}
          </div>
        )}

        {importError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {importError}
          </div>
        )}

        {importReport && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-slate-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-emerald-900">
                Hoàn tất xử lý file ({importReport.totalCols} cột): thành công{' '}
                <strong>{importReport.successCount}</strong> / {importReport.processedRows} mã HS,
                không cập nhật / lỗi <strong>{importReport.failedCount}</strong> dòng.
              </p>
              {duplicateRows.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDuplicateModalOpen(true)}
                  className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Xem thông báo dòng trùng ({duplicateRows.length})
                </button>
              )}
            </div>

            {importReport.errors.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-red-700 space-y-1">
                {importReport.errors.map((er, idx) => (
                  <li key={idx}>
                    {er.message ||
                      `Dòng ${er.row} ${er.hsCode ? `(${er.hsCode})` : ''}: cập nhật không thành công.`}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </form>

      {/* CHỨC NĂNG 1: Cập nhật nội dung 1 mã HS Code theo mẫu template */}
      <form
        onSubmit={handleSaveSingle}
        className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6"
      >
        <h3 className="text-base font-bold text-slate-900">
          1. Cập nhật nội dung HS Code theo mẫu Template
        </h3>

        {singleMessage && (
          <div
            className={`rounded-lg border p-3 text-sm ${
              singleMessage.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {singleMessage.text}
          </div>
        )}

        {/* Nhóm Phân loại & Mã hàng */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mã hàng (Cột 12) *
            </label>
            <input
              type="text"
              required
              value={formData.hsCode}
              onChange={(e) => setField('hsCode', e.target.value)}
              placeholder="Ví dụ: 01012100 hoặc 09012110"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Đơn vị tính (Cột 15)
            </label>
            <input
              type="text"
              value={formData.unitVi}
              onChange={(e) => setField('unitVi', e.target.value)}
              placeholder="kg, con, kg/con..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Unit of quantity (Cột 16)
            </label>
            <input
              type="text"
              value={formData.unitEn}
              onChange={(e) => setField('unitEn', e.target.value)}
              placeholder="kg, unit, kg/unit..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mô tả hàng hoá - Tiếng Việt (Cột 13)
            </label>
            <input
              type="text"
              value={formData.descriptionVi}
              onChange={(e) => setField('descriptionVi', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mô tả hàng hoá - Tiếng Anh (Cột 14)
            </label>
            <input
              type="text"
              value={formData.descriptionEn}
              onChange={(e) => setField('descriptionEn', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Phần (Cột 1)</label>
            <input
              type="text"
              value={formData.section}
              onChange={(e) => setField('section', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Chương (Cột 3)
            </label>
            <input
              type="text"
              value={formData.chapter}
              onChange={(e) => setField('chapter', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mã 4 số (Cột 5)
            </label>
            <input
              type="text"
              value={formData.hs4}
              onChange={(e) => setField('hs4', e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Nhóm Thuế NK TT, NK ưu đãi, VAT, TTĐB, XK, BVMT */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 border-t border-slate-100 pt-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              NK TT (Cột 17) / Văn bản (18) / Hiệu lực (19)
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                placeholder="Thuế %"
                value={formData.nkTtRate}
                onChange={(e) => setField('nkTtRate', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Văn bản"
                value={formData.nkTtDoc}
                onChange={(e) => setField('nkTtDoc', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Ngày HL"
                value={formData.nkTtEffective}
                onChange={(e) => setField('nkTtEffective', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              NK ưu đãi (Cột 20) / Văn bản (21) / Hiệu lực (22)
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                placeholder="Thuế %"
                value={formData.nkMfnRate}
                onChange={(e) => setField('nkMfnRate', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Văn bản"
                value={formData.nkMfnDoc}
                onChange={(e) => setField('nkMfnDoc', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Ngày HL"
                value={formData.nkMfnEffective}
                onChange={(e) => setField('nkMfnEffective', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              VAT (Cột 23) / Văn bản (24) / Hiệu lực (25)
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                placeholder="VAT %"
                value={formData.vatRate}
                onChange={(e) => setField('vatRate', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Văn bản"
                value={formData.vatDoc}
                onChange={(e) => setField('vatDoc', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Ngày HL"
                value={formData.vatEffective}
                onChange={(e) => setField('vatEffective', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              TTĐB (Cột 88) / Văn bản (89) / Hiệu lực (90)
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                placeholder="TTĐB %"
                value={formData.specialTaxRate}
                onChange={(e) => setField('specialTaxRate', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Văn bản"
                value={formData.specialTaxDoc}
                onChange={(e) => setField('specialTaxDoc', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Ngày HL"
                value={formData.specialTaxEffective}
                onChange={(e) => setField('specialTaxEffective', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              XK (Cột 91) / Văn bản (92) / Hiệu lực (93)
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="text"
                placeholder="XK %"
                value={formData.exportRate}
                onChange={(e) => setField('exportRate', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Văn bản"
                value={formData.exportDoc}
                onChange={(e) => setField('exportDoc', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Ngày HL"
                value={formData.exportEffective}
                onChange={(e) => setField('exportEffective', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Thuế BVMT (Cột 103) / Giảm VAT (Cột 107)
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                placeholder="BVMT"
                value={formData.envTaxRate}
                onChange={(e) => setField('envTaxRate', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Giảm VAT"
                value={formData.vatReduction}
                onChange={(e) => setField('vatReduction', e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              />
            </div>
          </div>
        </div>

        {/* Biểu thuế FTA */}
        <div className="border-t border-slate-100 pt-4">
          <label className="mb-2 block text-xs font-semibold text-slate-700">
            Biểu thuế ưu đãi đặc biệt (FTA)
          </label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
            {ftaCodes.map(([label, key]) => (
              <div key={key} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                <div className="text-[11px] font-semibold text-slate-600">{label}</div>
                <input
                  type="text"
                  value={formData[key] || ''}
                  onChange={(e) => setField(key, e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Chính sách mặt hàng theo mã HS */}
        <div className="border-t border-slate-100 pt-4">
          <label className="mb-1 block text-xs font-semibold text-slate-700">
            Chính sách mặt hàng theo mã HS (Cột 106)
          </label>
          <textarea
            rows={3}
            value={formData.hsPolicy}
            onChange={(e) => setField('hsPolicy', e.target.value)}
            placeholder="Kiểm dịch, CITES, giấy phép chuyên ngành..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingSingle}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {savingSingle ? 'Đang lưu...' : 'Lưu nội dung HS Code'}
          </button>
        </div>
      </form>

      {/* Cửa sổ thông báo các dòng HS Code 8 chữ số đã tồn tại trên hệ thống */}
      {duplicateModalOpen && duplicateRows.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-bold text-rose-700">
                  Thông báo HS Code đã tồn tại trên hệ thống
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Các hàng dưới đây không được cập nhật do mã HS 8 chữ số đã có sẵn trên hệ thống.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDuplicateModalOpen(false)}
                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Đóng
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2 rounded-xl border border-rose-100 bg-rose-50/50 p-3">
              {duplicateRows.map((item) => (
                <div
                  key={`${item.row}-${item.hsCode}`}
                  className="rounded-lg border border-rose-200 bg-white px-3.5 py-2.5 text-sm text-slate-800"
                >
                  <div className="font-mono text-xs font-semibold text-rose-700">
                    Mã HS 8 số: {item.hsCode}
                  </div>
                  <div className="mt-0.5">{item.message}</div>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDuplicateModalOpen(false)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}