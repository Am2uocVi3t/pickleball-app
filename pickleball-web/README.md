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

Web yêu cầu đăng nhập bằng liên kết email và kiểm tra quyền qua hàm `is_club_member`. Không có nút tự đăng ký. Thành viên phải được quản trị viên mời từ Supabase Authentication; một tài khoản tự đăng ký không đủ điều kiện truy cập.

File `supabase/invitation-access.sql` là bản SQL chờ áp dụng: hàm kiểm tra tài khoản đã được mời/xác nhận và hai restrictive policy bảo vệ cả đọc lẫn ghi. Không chạy tự động khi build hoặc deploy. Cần kiểm tra schema/policy và sao lưu trước khi quản trị viên áp dụng. Policy ALL cũ cho anon vẫn phải chịu điều kiện restrictive này. Khi chưa có hàm hoặc kiểm tra quyền thất bại, app chặn truy cập.

Trong Supabase Auth URL Configuration, đặt Site URL là domain production và cho phép redirect chính xác về `https://<domain>/`; thêm `http://localhost:3000/` nếu cần thử đăng nhập local. Cấu hình SMTP để email mời/đăng nhập gửi được cho thành viên. Quản trị viên gửi lời mời từ Authentication → Users → Invite user, sau khi được chủ email cho phép. Không cần chia sẻ mật khẩu.

Triển khai chỉ cần kết nối với database đã có. Không chạy script seed, đồng bộ ghi đè hoặc tạo lại bảng. Bản web không chứa lịch sử trận/quỹ được xuất sẵn trong mã nguồn; dữ liệu được tải từ Supabase. Công cụ nhập Excel chỉ nạp trên thiết bị, không đồng bộ ngược lên database.

Không commit `.env.local`, bản xuất database, dữ liệu Excel hoặc khóa tài khoản dịch vụ. Chỉ kiểm tra đọc với dữ liệu production; kiểm tra ghi trên môi trường riêng.

QR trong `public/qr_img/` được phát hành sau khi người dùng xác nhận cho phép công khai QR và thông tin tài khoản. Cấu hình `NEXT_PUBLIC_TREASURER_NAME`, `NEXT_PUBLIC_TREASURER_ACCOUNT`, `NEXT_PUBLIC_TREASURER_BANK` và `NEXT_PUBLIC_TREASURER_QR_PATH` để hiển thị khối thanh toán. Chưa cấu hình tên và số tài khoản thì khối này được ẩn. Các biến này và ảnh QR là thông tin công khai, dù màn hình dữ liệu yêu cầu đăng nhập.
