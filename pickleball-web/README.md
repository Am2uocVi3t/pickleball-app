# Pickleball Web

Ứng dụng Next.js dùng Supabase cho lịch sử trận và quỹ.

## Chạy local

1. `npm ci`
2. Copy `.env.example` thành `.env.local`, điền URL và publishable/anon key của Supabase.
3. `npm run dev`

Kiểm tra bản production: `npm run build`. Kiểm tra báo cáo: `node scripts/check-report-presentation.cjs`.

## Vercel

- Import repo, chọn framework **Next.js**, Root Directory **pickleball-web**.
- Install Command: `npm ci`; Build Command: `npm run build`; Output Directory: mặc định.
- Thêm `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (hoặc tên cũ `NEXT_PUBLIC_SUPABASE_ANON_KEY`) cho môi trường cần triển khai.
- Redeploy sau khi thay biến môi trường. Không sử dụng secret/service-role key ở biến công khai.
- Preview thử nghiệm ghi nên dùng database thử nghiệm riêng.

## Trước khi đưa lên web

App hiện gửi CRUD từ trình duyệt, chưa có đăng nhập. Cần cấu hình xác thực và RLS phù hợp trước khi dùng với dữ liệu thật. Policy ALL cho anon với điều kiện true cho phép người chưa đăng nhập thay đổi dữ liệu qua API. Chỉ ẩn nút trên giao diện không bảo vệ database.

Triển khai chỉ cần kết nối với database đã có. Không chạy script seed, đồng bộ ghi đè hoặc tạo lại bảng. Bản web không chứa lịch sử trận/quỹ được xuất sẵn trong mã nguồn; dữ liệu được tải từ Supabase. Công cụ nhập Excel chỉ nạp trên thiết bị, không đồng bộ ngược lên database.

Không commit `.env.local`, bản xuất database, dữ liệu Excel hoặc khóa tài khoản dịch vụ. Chỉ kiểm tra đọc với dữ liệu production; kiểm tra ghi trên môi trường riêng.

Thông tin thanh toán không được lưu trong repo. Có thể cấu hình `NEXT_PUBLIC_TREASURER_NAME`, `NEXT_PUBLIC_TREASURER_ACCOUNT`, `NEXT_PUBLIC_TREASURER_BANK` và `NEXT_PUBLIC_TREASURER_QR_PATH` nếu chủ tài khoản đồng ý công khai. Chưa cấu hình tên và số tài khoản thì khối thanh toán được ẩn. Các biến này hiển thị công khai khi đưa lên web; chỉ điền sau khi xác nhận phạm vi chia sẻ. Ảnh QR local chưa được phát hành.
