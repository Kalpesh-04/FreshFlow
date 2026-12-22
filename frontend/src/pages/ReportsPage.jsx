import React, { useEffect, useState, useCallback } from 'react';
import { Download, Printer, FileBarChart2 } from 'lucide-react';
import api, { extractErrorMessage } from '../api/client';
import LoadingSpinner from '../components/LoadingSpinner';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';
import { formatLabel } from '../components/StatusBadge';

const REPORT_TABS = [
  { key: 'daily-stock', label: 'Daily Stock' },
  { key: 'expiry', label: 'Product Expiry' },
  { key: 'spoilage-risk', label: 'Spoilage Risk' },
  { key: 'temperature-violations', label: 'Temp Violations' },
  { key: 'food-wastage', label: 'Food Wastage' },
  { key: 'donations', label: 'Donations' },
  { key: 'discount-sales', label: 'Discount Sales' },
  { key: 'warehouse-performance', label: 'Warehouse Perf.' },
];

export default function ReportsPage() {
  const [active, setActive] = useState('daily-stock');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(`/reports/${active}`);
      setReport(data.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [active]);

  useEffect(() => {
    load();
  }, [load]);

  const downloadCsv = async () => {
    try {
      const res = await api.get(`/reports/${active}?format=csv`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `freshflow-${active}-report.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const rows = report?.rows || [];
  const headers = rows.length ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Analytical Reports</h2>
          <p className="text-sm text-gray-500">Eight operational & compliance reports ready for CSV export or print.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={downloadCsv} className="btn-accent">
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button onClick={() => window.print()} className="btn-secondary">
            <Printer className="h-4 w-4" /> Print
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2 no-print">
        {REPORT_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setActive(t.key)}
            className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
              active === t.key ? 'bg-forest-800 text-white shadow-sm' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading ? (
        <LoadingSpinner label="Generating report..." />
      ) : (
        <div className="card overflow-hidden">
          <div className="border-b border-gray-200 bg-forest-50/50 px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileBarChart2 className="h-5 w-5 text-forest-800" />
              <div>
                <h3 className="text-base font-bold text-gray-900">{report?.title}</h3>
                <p className="text-xs text-gray-500">Generated {report?.generated_at ? new Date(report.generated_at).toLocaleString() : ''}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              {Object.entries(report?.summary || {}).map(([k, v]) => (
                <div key={k} className="rounded-lg border border-forest-200 bg-white px-3 py-1.5 text-center">
                  <div className="text-[10px] font-semibold uppercase text-gray-500">{formatLabel(k)}</div>
                  <div className="text-sm font-extrabold text-forest-900">{Number(v).toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="p-6"><EmptyState title="No data available for this report" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    {headers.map((h) => (
                      <th key={h} className="table-th">{formatLabel(h)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {rows.map((r, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      {headers.map((h) => (
                        <td key={h} className="table-td text-xs">
                          {r[h] === null || r[h] === undefined
                            ? '—'
                            : h.includes('_at') || h.includes('date')
                            ? String(r[h]).slice(0, 16).replace('T', ' ')
                            : typeof r[h] === 'string'
                            ? formatLabel(r[h])
                            : String(r[h])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
