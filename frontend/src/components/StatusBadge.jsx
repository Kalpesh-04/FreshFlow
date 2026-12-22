import React from 'react';

const RISK_STYLES = {
  safe: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  monitor: 'bg-yellow-100 text-yellow-800 ring-yellow-300',
  near_expiry: 'bg-orange-100 text-orange-800 ring-orange-300',
  high_risk: 'bg-red-100 text-red-800 ring-red-300',
};

const RISK_LABELS = {
  safe: 'Safe',
  monitor: 'Monitor',
  near_expiry: 'Near Expiry',
  high_risk: 'High Risk',
};

const ACTION_STYLES = {
  normal_sale: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  temperature_correction: 'bg-sky-50 text-sky-700 ring-sky-200',
  discount_sale: 'bg-orange-50 text-orange-700 ring-orange-200',
  ngo_donation: 'bg-purple-50 text-purple-700 ring-purple-200',
  disposal: 'bg-red-50 text-red-700 ring-red-200',
};

const GENERIC_STYLES = {
  pending: 'bg-yellow-100 text-yellow-800 ring-yellow-200',
  assigned: 'bg-blue-100 text-blue-800 ring-blue-200',
  picked_up: 'bg-indigo-100 text-indigo-800 ring-indigo-200',
  in_transit: 'bg-sky-100 text-sky-800 ring-sky-200',
  delayed: 'bg-orange-100 text-orange-800 ring-orange-200',
  delivered: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  accepted: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  in_storage: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  listed_discount: 'bg-orange-100 text-orange-800 ring-orange-200',
  approved: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  scheduled: 'bg-indigo-100 text-indigo-800 ring-indigo-200',
  distributed: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  donated: 'bg-purple-100 text-purple-800 ring-purple-200',
  rejected: 'bg-red-100 text-red-800 ring-red-200',
  disposed: 'bg-red-100 text-red-800 ring-red-200',
  cancelled: 'bg-gray-100 text-gray-700 ring-gray-200',
  active: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  sold_out: 'bg-gray-100 text-gray-700 ring-gray-200',
  available: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  maintenance: 'bg-orange-100 text-orange-800 ring-orange-200',
  harvested: 'bg-forest-100 text-forest-800 ring-forest-200',
};

export function formatLabel(value) {
  if (!value) return '—';
  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function RiskBadge({ level, score }) {
  const cls = RISK_STYLES[level] || 'bg-gray-100 text-gray-700 ring-gray-200';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cls}`}>
      {RISK_LABELS[level] || formatLabel(level)}
      {score !== undefined && score !== null && <span>({Number(score).toFixed(0)}%)</span>}
    </span>
  );
}

export function ActionBadge({ action }) {
  const cls = ACTION_STYLES[action] || 'bg-gray-100 text-gray-700 ring-gray-200';
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {formatLabel(action)}
    </span>
  );
}

const COMPLIANCE_STYLES = {
  compliant: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
  temperature_warning: 'bg-yellow-100 text-yellow-800 ring-yellow-300',
  hygiene_pending: 'bg-orange-100 text-orange-800 ring-orange-300',
  non_compliant: 'bg-red-100 text-red-800 ring-red-300',
  expired: 'bg-red-100 text-red-800 ring-red-300',
  rejected: 'bg-red-100 text-red-800 ring-red-300',
  disposal_required: 'bg-red-200 text-red-900 ring-red-400',
};

const COMPLIANCE_LABELS = {
  compliant: 'Compliant',
  temperature_warning: 'Temperature Warning',
  hygiene_pending: 'Hygiene Pending',
  non_compliant: 'Non-Compliant',
  expired: 'Expired',
  rejected: 'Rejected',
  disposal_required: 'Disposal Required',
};

export function ComplianceBadge({ status }) {
  const cls = COMPLIANCE_STYLES[status] || 'bg-gray-100 text-gray-700 ring-gray-200';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cls}`}>
      {COMPLIANCE_LABELS[status] || formatLabel(status)}
    </span>
  );
}

export default function StatusBadge({ status }) {
  const cls = GENERIC_STYLES[status] || 'bg-gray-100 text-gray-700 ring-gray-200';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${cls}`}>
      {formatLabel(status)}
    </span>
  );
}
