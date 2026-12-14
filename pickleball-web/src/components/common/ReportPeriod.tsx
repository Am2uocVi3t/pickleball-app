import { formatVNDate } from '@/lib/date-utils';

interface ReportPeriodProps {
  startDate: string;
  endDate: string;
}

/** The selected period is shared by the screen, clipboard and downloaded report. */
export function ReportPeriod({ startDate, endDate }: ReportPeriodProps) {
  const validDates = /^\d{4}-\d{2}-\d{2}$/.test(startDate) && /^\d{4}-\d{2}-\d{2}$/.test(endDate);
  const monthYear = (date: string) => `${date.slice(5, 7)}/${date.slice(0, 4)}`;
  const period = !validDates ? 'Chọn kỳ báo cáo'
    : startDate.slice(0, 7) === endDate.slice(0, 7)
      ? `Tháng ${monthYear(startDate)}`
      : `${monthYear(startDate)} – ${monthYear(endDate)}`;

  return (
    <div className="report-period">
      <span className="report-period-label">Kỳ báo cáo</span>
      <strong className="report-period-month">{period}</strong>
      <p className="report-dates">
        <time dateTime={startDate || undefined}>{formatVNDate(startDate) || '—'}</time>
        <span className="report-date-separator" aria-label="đến">–</span>
        <time dateTime={endDate || undefined}>{formatVNDate(endDate) || '—'}</time>
      </p>
    </div>
  );
}
