import { ReportPeriod } from './ReportPeriod';

interface ReportHeaderProps {
  title: string;
  subtitle?: string;
  startDate: string;
  endDate: string;
  summaryLabel: string;
  summary: string;
  summaryColor?: string;
  summaryTone?: 'green' | 'gold' | 'rose';
}

/** Shared by on-screen reports and their exported images. */
export function ReportHeader({ title, subtitle, startDate, endDate, summaryLabel, summary, summaryColor, summaryTone = 'gold' }: ReportHeaderProps) {
  return (
    <div className="report-header">
      <div className="report-identity min-w-0">
        <h2 className="report-title">{title}</h2>
        {subtitle && <p className="report-caption mt-1">{subtitle}</p>}
      </div>
      <ReportPeriod startDate={startDate} endDate={endDate} />
      <div className={`report-summary report-highlight--${summaryTone}`}>
        <span className="report-caption block">{summaryLabel}</span>
        <p className="report-summary-value" style={{ color: summaryColor || 'var(--highlight-ink)' }}>{summary}</p>
      </div>
    </div>
  );
}
