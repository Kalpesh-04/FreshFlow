import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-gray-500">
      <Loader2 className="h-7 w-7 animate-spin text-forest-700" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
