import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import type { ExportColumn } from './adminExportConfig';

export type { ExportColumn } from './adminExportConfig';
export { adminExportConfigs } from './adminExportConfig';

const getDate = () => new Date().toISOString().slice(0, 10);

const resolveData = (data: any[], columns: ExportColumn[]) => {
  const headers = columns.map(c => c.label);
  const rows = data.map(row =>
    columns.map(c => {
      const val = row[c.key];
      if (val === null || val === undefined) return '';
      if (typeof val === 'object') return JSON.stringify(val);
      return String(val);
    })
  );
  return { headers, rows };
};

// CSV export
export const exportToCSV = (data: any[], filename: string, columns?: ExportColumn[]) => {
  if (!data || data.length === 0) return;
  const cols = columns || Object.keys(data[0]).map(k => ({ key: k, label: k }));
  const { headers, rows } = resolveData(data, cols);

  const csvRows = [
    headers.join(','),
    ...rows.map(r =>
      r.map(val => {
        if (val.includes(',') || val.includes('"') || val.includes('\n')) {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      }).join(',')
    ),
  ];

  const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}_${getDate()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

// PDF export
export const exportToPDF = (data: any[], filename: string, columns: ExportColumn[], title?: string) => {
  if (!data || data.length === 0) return;
  const { headers, rows } = resolveData(data, columns);

  const doc = new jsPDF({ orientation: rows[0]?.length > 6 ? 'landscape' : 'portrait' });
  doc.setFontSize(16);
  doc.text(title || filename, 14, 18);
  doc.setFontSize(9);
  doc.text(`Exported: ${new Date().toLocaleString('en-IN')}`, 14, 25);

  autoTable(doc, {
    head: [headers],
    body: rows,
    startY: 30,
    styles: { fontSize: 7, cellPadding: 2 },
    headStyles: { fillColor: [59, 130, 246], textColor: 255 },
    alternateRowStyles: { fillColor: [245, 247, 250] },
  });

  doc.save(`${filename}_${getDate()}.pdf`);
};

// Excel export
export const exportToXLSX = (data: any[], filename: string, columns: ExportColumn[], sheetName?: string) => {
  if (!data || data.length === 0) return;
  const { headers, rows } = resolveData(data, columns);

  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws['!cols'] = headers.map((h, i) => {
    const maxLen = Math.max(h.length, ...rows.map(r => (r[i] || '').length));
    return { wch: Math.min(maxLen + 2, 40) };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName || 'Data');
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  saveAs(new Blob([buf], { type: 'application/octet-stream' }), `${filename}_${getDate()}.xlsx`);
};

// Multi-sheet Excel export for combined sections
export const exportMultiSheetXLSX = (
  sheets: { name: string; data: any[]; columns: ExportColumn[] }[],
  filename: string
) => {
  const wb = XLSX.utils.book_new();
  let hasData = false;
  sheets.forEach(({ name, data, columns }) => {
    if (!data || data.length === 0) return;
    hasData = true;
    const { headers, rows } = resolveData(data, columns);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    ws['!cols'] = headers.map((h, i) => {
      const maxLen = Math.max(h.length, ...rows.map(r => (r[i] || '').length));
      return { wch: Math.min(maxLen + 2, 40) };
    });
    XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
  });
  if (!hasData) return;
  const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  saveAs(new Blob([buf], { type: 'application/octet-stream' }), `${filename}_${getDate()}.xlsx`);
};

// DOCX export (simple HTML-based approach via Blob)
export const exportToDOCX = (data: any[], filename: string, columns: ExportColumn[], title?: string) => {
  if (!data || data.length === 0) return;
  const { headers, rows } = resolveData(data, columns);

  const tableRows = rows.map(r =>
    `<tr>${r.map(c => `<td style="border:1px solid #ccc;padding:4px 8px;font-size:10px">${c}</td>`).join('')}</tr>`
  ).join('');

  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="utf-8"><title>${title || filename}</title></head>
    <body>
      <h2>${title || filename}</h2>
      <p style="color:#666;font-size:11px">Exported: ${new Date().toLocaleString('en-IN')}</p>
      <table style="border-collapse:collapse;width:100%">
        <thead><tr>${headers.map(h => `<th style="border:1px solid #999;padding:6px 8px;background:#3b82f6;color:#fff;font-size:10px">${h}</th>`).join('')}</tr></thead>
        <tbody>${tableRows}</tbody>
      </table>
    </body></html>
  `;

  const blob = new Blob(['\ufeff', html], { type: 'application/msword' });
  saveAs(blob, `${filename}_${getDate()}.doc`);
};
