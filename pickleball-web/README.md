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

Khách không cần đăng nhập để xem trận, thống kê và quỹ. Quyền chỉnh sửa được kiểm tra qua `club_access_role`: `viewer` chỉ xem; `editor` là người được mời và xác nhận email; `admin` được gán bằng Auth app metadata do quản trị viên kiểm soát. Tự đăng ký không tạo quyền chỉnh sửa. Trên web, admin có liên kết quản lý lời mời trong Supabase Dashboard; liên kết này vẫn yêu cầu quyền quản trị project Supabase.

`supabase/invitation-access.sql` ghi lại cấu hình ban đầu. `supabase/public-view-invited-edit.sql` là nâng cấp một lần từ cấu hình đó: SELECT công khai, INSERT/UPDATE/DELETE chỉ cho tài khoản đăng nhập vượt qua `can_edit_club()`. Quyền ghi trên bảng của role anon cũng bị thu hồi. Script yêu cầu điền email/UUID admin đã xác minh trong cùng giao dịch. Không chạy lại script cũ hoặc tự chạy SQL khi build/deploy. Khi kiểm tra quyền thất bại, web chỉ cho xem và database tiếp tục kiểm tra quyền trên từng thao tác ghi.

Trong Supabase Auth URL Configuration, đặt Site URL là domain production và cho phép redirect chính xác về `https://<domain>/`; thêm `http://localhost:3000/` nếu cần thử đăng nhập local. Cấu hình SMTP để email mời/đăng nhập gửi được cho thành viên. Quản trị viên gửi lời mời từ Authentication → Users → Invite user, sau khi được chủ email cho phép. Không cần chia sẻ mật khẩu.

Triển khai chỉ cần kết nối với database đã có. Không chạy script seed, đồng bộ ghi đè hoặc tạo lại bảng. Bản web không chứa lịch sử trận/quỹ được xuất sẵn trong mã nguồn; dữ liệu được tải từ Supabase. Công cụ nhập Excel chỉ nạp trên thiết bị, không đồng bộ ngược lên database.

Không commit `.env.local`, bản xuất database, dữ liệu Excel hoặc khóa tài khoản dịch vụ. Chỉ kiểm tra đọc với dữ liệu production; kiểm tra ghi trên môi trường riêng.

QR trong `public/qr_img/` được phát hành sau khi người dùng xác nhận cho phép công khai QR và thông tin tài khoản. Cấu hình `NEXT_PUBLIC_TREASURER_NAME`, `NEXT_PUBLIC_TREASURER_ACCOUNT`, `NEXT_PUBLIC_TREASURER_BANK` và `NEXT_PUBLIC_TREASURER_QR_PATH` để hiển thị khối thanh toán. Chưa cấu hình tên và số tài khoản thì khối này được ẩn. Các biến này và ảnh QR là thông tin công khai.
