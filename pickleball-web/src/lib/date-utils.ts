/**
 * Date Utility Helpers cho ứng dụng Pickleball
 * Đảm bảo tính toán ngày tháng theo Giờ địa phương (Local Timezone),
 * triệt tiêu hoàn toàn lỗi lệch ngày do toISOString() chuyển đổi sang múi giờ UTC.
 */

/**
 * Trả về chuỗi ngày YYYY-MM-DD theo giờ địa phương (mặc định là hôm nay)
 */
export function getLocalTodayStr(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Trả về ngày đầu tiên của tháng (YYYY-MM-01) theo giờ địa phương
 */
export function getFirstDayOfMonthStr(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

/**
 * Trả về ngày cuối cùng của tháng (YYYY-MM-DD) theo giờ địa phương
 */
export function getLastDayOfMonthStr(d: Date = new Date()): string {
  const year = d.getFullYear();
  const month = d.getMonth();
  // Ngày 0 của tháng kế tiếp chính là ngày cuối cùng của tháng hiện tại
  const lastDay = new Date(year, month + 1, 0).getDate();
  const monthStr = String(month + 1).padStart(2, '0');
  const dayStr = String(lastDay).padStart(2, '0');
  return `${year}-${monthStr}-${dayStr}`;
}

/**
 * Trả về ngày đầu tiên của tháng trước (YYYY-MM-01)
 */
export function getFirstDayOfPrevMonthStr(d: Date = new Date()): string {
  const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return getFirstDayOfMonthStr(prev);
}

/**
 * Trả về ngày cuối cùng của tháng trước (YYYY-MM-DD)
 */
export function getLastDayOfPrevMonthStr(d: Date = new Date()): string {
  const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return getLastDayOfMonthStr(prev);
}

/**
 * Định dạng chuỗi ngày YYYY-MM-DD sang DD/MM/YYYY chuẩn Việt Nam
 */
export function formatVNDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
}
