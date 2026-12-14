'use client';

import dynamic from 'next/dynamic';
import { AuthGate } from '@/components/common/AuthGate';
import { ThemeProvider } from '@/components/common/ThemeProvider';

const PickleballApp = dynamic(() => import('@/components/PickleballApp'), {
  ssr: false,
  loading: () => (
    <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg-primary)', color: 'var(--text-secondary)' }}>
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-medium">Đang tải CLB Pickleball...</p>
      </div>
    </div>
  ),
});

export default function HomePage() {
  return <ThemeProvider><AuthGate><PickleballApp /></AuthGate></ThemeProvider>;
}
