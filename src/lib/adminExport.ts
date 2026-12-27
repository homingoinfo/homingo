export type ExportColumn = { key: string; label: string };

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

  void Promise.all([import('jspdf'), import('jspdf-autotable')])
    .then(([{ default: jsPDF }, { default: autoTable }]) => {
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
    })
    .catch((error: unknown) => console.error('PDF export failed:', error));
};

// Excel export
export const exportToXLSX = (data: any[], filename: string, columns: ExportColumn[], sheetName?: string) => {
  if (!data || data.length === 0) return;
  const { headers, rows } = resolveData(data, columns);

  void Promise.all([import('xlsx'), import('file-saver')])
    .then(([XLSX, { saveAs }]) => {
      const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
      ws['!cols'] = headers.map((h, i) => {
        const maxLen = Math.max(h.length, ...rows.map(r => (r[i] || '').length));
        return { wch: Math.min(maxLen + 2, 40) };
      });

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, sheetName || 'Data');
      const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      saveAs(new Blob([buf], { type: 'application/octet-stream' }), `${filename}_${getDate()}.xlsx`);
    })
    .catch((error: unknown) => console.error('Excel export failed:', error));
};

// Multi-sheet Excel export for combined sections
export const exportMultiSheetXLSX = (
  sheets: { name: string; data: any[]; columns: ExportColumn[] }[],
  filename: string
) => {
  if (!sheets.some(({ data }) => data.length > 0)) return;

  void Promise.all([import('xlsx'), import('file-saver')])
    .then(([XLSX, { saveAs }]) => {
      const wb = XLSX.utils.book_new();
      sheets.forEach(({ name, data, columns }) => {
        if (data.length === 0) return;
        const { headers, rows } = resolveData(data, columns);
        const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
        ws['!cols'] = headers.map((h, i) => {
          const maxLen = Math.max(h.length, ...rows.map(r => (r[i] || '').length));
          return { wch: Math.min(maxLen + 2, 40) };
        });
        XLSX.utils.book_append_sheet(wb, ws, name.slice(0, 31));
      });
      const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
      saveAs(new Blob([buf], { type: 'application/octet-stream' }), `${filename}_${getDate()}.xlsx`);
    })
    .catch((error: unknown) => console.error('Excel export failed:', error));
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
  void import('file-saver')
    .then(({ saveAs }) => saveAs(blob, `${filename}_${getDate()}.doc`))
    .catch((error: unknown) => console.error('Document export failed:', error));
};

// Export configs for each admin section — ALL detailed columns
export const adminExportConfigs = {
  users: [
    { key: 'user_id', label: 'User ID' },
    { key: 'name', label: 'Name' },
    { key: 'phone', label: 'Phone' },
    { key: 'location', label: 'Location' },
    { key: 'bio', label: 'Bio' },
    { key: 'avatar_url', label: 'Avatar URL' },
    { key: 'role', label: 'Role' },
    { key: 'trust_level', label: 'Trust Level' },
    { key: 'is_suspended', label: 'Suspended' },
    { key: 'total_posts', label: 'Total Posts' },
    { key: 'total_reports_received', label: 'Reports Received' },
    { key: 'total_reports_made', label: 'Reports Made' },
    { key: 'phone_verified', label: 'Phone Verified' },
    { key: 'daily_post_limit', label: 'Daily Post Limit' },
    { key: 'created_at', label: 'Created At' },
  ],
  properties: [
    { key: 'id', label: 'Property ID' },
    { key: 'title', label: 'Title' },
    { key: 'city', label: 'City' },
    { key: 'area', label: 'Area' },
    { key: 'address', label: 'Address' },
    { key: 'rent', label: 'Rent (₹)' },
    { key: 'security_deposit', label: 'Security Deposit (₹)' },
    { key: 'property_type', label: 'Type' },
    { key: 'furnishing', label: 'Furnishing' },
    { key: 'bedrooms', label: 'Bedrooms' },
    { key: 'bathrooms', label: 'Bathrooms' },
    { key: 'sqft', label: 'Sqft' },
    { key: 'sharing_type', label: 'Sharing Type' },
    { key: 'room_type', label: 'Room Type' },
    { key: 'tenant_type', label: 'Tenant Type' },
    { key: 'facing', label: 'Facing' },
    { key: 'meal_included', label: 'Meal Included' },
    { key: 'available_date', label: 'Available Date' },
    { key: 'status', label: 'Status' },
    { key: 'is_hidden', label: 'Hidden' },
    { key: 'hidden_reason', label: 'Hidden Reason' },
    { key: 'report_count', label: 'Reports' },
    { key: 'star_rating', label: 'Star Rating' },
    { key: 'description', label: 'Description' },
    { key: 'user_id', label: 'Owner ID' },
    { key: 'created_at', label: 'Created At' },
    { key: 'updated_at', label: 'Updated At' },
  ],
  leads: [
    { key: 'id', label: 'Lead ID' },
    { key: 'session_id', label: 'Session ID' },
    { key: 'user_id', label: 'User ID' },
    { key: 'requirement', label: 'Requirement' },
    { key: 'budget', label: 'Budget' },
    { key: 'location', label: 'Location' },
    { key: 'messages', label: 'Chat Messages' },
    { key: 'created_at', label: 'Created At' },
    { key: 'updated_at', label: 'Updated At' },
  ],
  withdrawals: [
    { key: 'id', label: 'Withdrawal ID' },
    { key: 'user_id', label: 'User ID' },
    { key: 'amount', label: 'Amount' },
    { key: 'upi_id', label: 'UPI ID' },
    { key: 'status', label: 'Status' },
    { key: 'created_at', label: 'Created At' },
    { key: 'processed_at', label: 'Processed At' },
  ],
  userCoins: [
    { key: 'user_id', label: 'User ID' },
    { key: 'balance', label: 'Balance' },
    { key: 'total_earned', label: 'Total Earned' },
    { key: 'total_withdrawn', label: 'Total Withdrawn' },
    { key: 'created_at', label: 'Created At' },
    { key: 'updated_at', label: 'Updated At' },
  ],
  referralCodes: [
    { key: 'code', label: 'Code' },
    { key: 'user_id', label: 'User ID' },
    { key: 'total_referrals', label: 'Total Referrals' },
    { key: 'successful_referrals', label: 'Successful' },
    { key: 'created_at', label: 'Created At' },
  ],
  referrals: [
    { key: 'id', label: 'Referral ID' },
    { key: 'referrer_id', label: 'Referrer ID' },
    { key: 'referred_user_id', label: 'Referred User ID' },
    { key: 'referral_code', label: 'Code' },
    { key: 'status', label: 'Status' },
    { key: 'completed_at', label: 'Completed At' },
    { key: 'created_at', label: 'Created At' },
  ],
  scratchCards: [
    { key: 'id', label: 'Scratch ID' },
    { key: 'user_id', label: 'User ID' },
    { key: 'reward_amount', label: 'Reward' },
    { key: 'scratch_date', label: 'Date' },
    { key: 'is_claimed', label: 'Claimed' },
    { key: 'claimed_at', label: 'Claimed At' },
    { key: 'created_at', label: 'Created At' },
  ],
  notifications: [
    { key: 'id', label: 'Notification ID' },
    { key: 'user_id', label: 'User ID' },
    { key: 'title', label: 'Title' },
    { key: 'body', label: 'Body' },
    { key: 'data', label: 'Data' },
    { key: 'is_read', label: 'Read' },
    { key: 'created_at', label: 'Created At' },
  ],
  dashboard: [
    { key: 'metric', label: 'Metric' },
    { key: 'value', label: 'Value' },
  ],
  payments: [
    { key: 'id', label: 'Order ID' },
    { key: 'user_id', label: 'User ID' },
    { key: 'plan_id', label: 'Plan' },
    { key: 'amount', label: 'Amount (₹)' },
    { key: 'currency', label: 'Currency' },
    { key: 'duration_days', label: 'Duration (Days)' },
    { key: 'status', label: 'Status' },
    { key: 'provider', label: 'Provider' },
    { key: 'provider_order_id', label: 'Provider Order ID' },
    { key: 'provider_payment_id', label: 'Provider Payment ID' },
    { key: 'is_paused', label: 'Paused' },
    { key: 'remaining_days', label: 'Remaining Days' },
    { key: 'paid_at', label: 'Paid At' },
    { key: 'expires_at', label: 'Expires At' },
    { key: 'paused_at', label: 'Paused At' },
    { key: 'created_at', label: 'Created At' },
  ],
  ads: [
    { key: 'id', label: 'Ad ID' },
    { key: 'title', label: 'Title' },
    { key: 'description', label: 'Description' },
    { key: 'image_url', label: 'Image URL' },
    { key: 'link_url', label: 'Link URL' },
    { key: 'placement', label: 'Placement' },
    { key: 'is_active', label: 'Active' },
    { key: 'priority', label: 'Priority' },
    { key: 'start_date', label: 'Start Date' },
    { key: 'end_date', label: 'End Date' },
    { key: 'created_at', label: 'Created At' },
    { key: 'updated_at', label: 'Updated At' },
  ],
  coinTransactions: [
    { key: 'id', label: 'Transaction ID' },
    { key: 'user_id', label: 'User ID' },
    { key: 'amount', label: 'Amount' },
    { key: 'transaction_type', label: 'Type' },
    { key: 'source', label: 'Source' },
    { key: 'description', label: 'Description' },
    { key: 'created_at', label: 'Created At' },
  ],
  premiumOrders: [
    { key: 'id', label: 'Order ID' },
    { key: 'user_id', label: 'User ID' },
    { key: 'plan_id', label: 'Plan' },
    { key: 'amount', label: 'Amount (₹)' },
    { key: 'duration_days', label: 'Duration' },
    { key: 'provider', label: 'Source' },
    { key: 'provider_payment_id', label: 'Payment ID' },
    { key: 'status', label: 'Status' },
    { key: 'is_paused', label: 'Paused' },
    { key: 'remaining_days', label: 'Days Left' },
    { key: 'paid_at', label: 'Paid At' },
    { key: 'expires_at', label: 'Expires At' },
    { key: 'paused_at', label: 'Paused At' },
    { key: 'created_at', label: 'Created At' },
  ],
};
