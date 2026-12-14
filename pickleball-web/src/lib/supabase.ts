import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
// Hỗ trợ cả 2 tên biến: ANON_KEY (cũ) và PUBLISHABLE_KEY (mới)
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey &&
    supabaseAnonKey.length > 10
);

// Khởi tạo Supabase client an toàn
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/**
 * Hàm lấy toàn bộ bản ghi từ một bảng Supabase, tự động phân trang (pagination)
 * để vượt qua giới hạn mặc định 1000 dòng (max_rows) của Supabase PostgREST API.
 */
export async function fetchAllRows<T = any>(
  tableName: string,
  orderBy: string = 'id',
  ascending: boolean = false
): Promise<T[]> {
  if (!supabase) return [];
  const PAGE_SIZE = 1000;
  let allRows: T[] = [];
  let from = 0;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .order(orderBy, { ascending })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      console.error(`Lỗi khi fetch toàn bộ bảng ${tableName}:`, error);
      throw error;
    }

    if (data && data.length > 0) {
      allRows = allRows.concat(data as T[]);
      if (data.length < PAGE_SIZE) {
        hasMore = false;
      } else {
        from += PAGE_SIZE;
      }
    } else {
      hasMore = false;
    }
  }

  return allRows;
}

