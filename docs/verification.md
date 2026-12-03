# Kết quả kiểm chứng — cập nhật 03/12/2026

## Bổ sung tuần 1 — 03/12/2026

- Build cuối toàn solution (gồm project GrpcBoundary): **0 warning, 0 error**.
- **59/59 ca tích hợp đã đạt** với REST/gRPC/SQLite thật: gồm 37 ca trước, 19 ca đăng nhập/phân quyền/sửa sản phẩm và 3 ca bảo vệ gRPC/phiên/nâng cấp schema.
- Kiểm chứng người chưa đăng nhập bị 401; ghi thiếu CSRF bị 400; Sales không sửa kho; Warehouse không sửa danh mục/tạo đơn; Admin sửa danh mục; quyền được kiểm tra bằng HTTP trực tiếp.
- Sửa tên/giá không đổi tồn; version cũ bị từ chối; sản phẩm ngừng bán không trừ hàng; đơn đã tạo vẫn giữ tên/giá cũ; mở bán lại được; key tạo đơn tách theo tài khoản.
- Kiểm chứng hash mật khẩu, hết hạn phiên, đăng xuất, khóa sau 5 lần sai và mở lại sau thời gian khóa.
- `node scripts/test_draft.mjs` đạt: khôi phục giỏ và yêu cầu đang chờ, tách tài khoản, dữ liệu hỏng/không hợp lệ, xóa yêu cầu đã xong. Cú pháp JavaScript và hai script Python đã kiểm tra đạt.
- Trình duyệt: Admin đăng nhập, sửa DEMO-UI thành “Sản phẩm demo tuần 1” giá 15.000đ/ngừng bán; nút thêm bị vô hiệu hóa. Giỏ Cáp USB-C ×2 và tên khách giữ nguyên sau tải trang; xác nhận tạo đơn Accepted 300.000đ, tồn từ 50 xuống 48; đăng xuất trở về màn hình đăng nhập.
- Viewport 390×844: trang không tràn ngang (scrollWidth = clientWidth = 390). Đã kiểm tra lại CSS cuối: thẻ sản phẩm, nút sửa/kho/lịch sử, giỏ và form hiển thị đủ, không tràn ngang. Chưa kiểm tra thiết bị di động thật.
- Ba ca bổ sung đã đạt: cookie sao chép không dùng lại được sau logout; gRPC thiếu/sai khóa bị từ chối, đúng khóa được chấp nhận; database schema cũ tự nâng cấp mà không mất sản phẩm hoặc số lượng.
- Trình duyệt Sales: có giỏ và thêm vào đơn, không có sửa danh mục/điều chỉnh kho. Warehouse: có điều chỉnh kho/lịch sử, không có giỏ hoặc sửa danh mục. Đăng xuất từng tài khoản thành công; thông tin giỏ của Admin không hiện ở Sales.
- Kiểm tra các file có thể commit: không chứa mật khẩu hoặc khóa nội bộ của máy demo; data/demo-accounts.json và thư mục khóa Data Protection được Git bỏ qua. `git diff --check` đạt.


## Bản cập nhật 03/12

- Build .NET: **0 warning, 0 error**; JavaScript kiểm tra cú pháp thành công.
- `python3 scripts/test_integration.py`: **37/37 kiểm tra đạt**. Gồm 24 ca nền và 13 ca mới về tìm kiếm, bộ lọc, phân trang và lịch sử kho.
- Tạo thêm 105 đơn trong môi trường test tạm: tìm được đầy đủ, hai trang kế tiếp không trùng ID, trang cuối đủ 5 dòng; tìm được đơn cũ ngoài giới hạn 100 của endpoint cũ.
- Kiểm tra tiếng Việt hoa/thường, ký tự `%`, `_`, chuỗi giống SQL được xử lý literal; bộ lọc sai trả 400.
- Kiểm chứng lịch sử gồm tồn ban đầu, trừ theo đơn và điều chỉnh thủ công đúng một lần; có mã đơn/lý do; đơn Rejected không thêm dòng trừ kho. Lịch sử được phân trang và kiểm tra tham số qua gRPC.
- Trình duyệt: xem lịch sử DEMO-UI gồm +5, +2, -1, -2; mở đơn liên quan; tìm `DEMO SỐ LƯỢNG` với Accepted trả 1/2 đơn; chuyển Rejected trả 0; Xóa lọc trở lại 2 đơn. Không có console error/warning trong phiên này.
- Chưa kiểm tra trên điện thoại thật; kiểm tra tải lớn và cài mới nằm trong lịch tiếp theo.

## Bằng chứng bản nền ngày 02/12/2026

## Build

.NET SDK 10.0.403, macOS ARM64. `dotnet build Stockflow.slnx --no-restore --disable-build-servers -m:1 -p:UseSharedCompilation=false` thành công: **0 warning, 0 error**.

## Kiểm thử tích hợp

`python3 scripts/test_integration.py`: **24/24 kiểm tra đạt**. Kiểm thử dùng hai tiến trình service thật, gRPC thật và hai database tạm riêng.

- Đọc sản phẩm qua gRPC, đơn Accepted trừ đúng tồn và chốt đúng giá.
- Gửi lại cùng Idempotency-Key trả cùng đơn; đổi nội dung bị từ chối.
- Thiếu hàng bị Rejected; đơn nhiều dòng không bị trừ một phần.
- Số lượng 0/âm, dòng trùng, thiếu key, SKU trùng, giá âm bị chặn; đơn không tồn tại trả 404.
- Điều chỉnh tồn hợp lệ thành công; phiên bản cũ và điều chỉnh gây âm tồn bị chặn.
- Browser write từ Origin khác bị chặn.
- **12 đơn đồng thời tranh 5 sản phẩm: đúng 5 Accepted, 7 Rejected, tồn bằng 0.**
- **6 lần gửi đồng thời cùng yêu cầu: một đơn, một lần trừ kho.**
- Mô phỏng ranh giới lỗi bằng cách đưa đơn đã có biên nhận Inventory về Pending trong database test khi Order Service đã dừng; khởi động lại phục hồi Accepted mà không trừ thêm. Đây là mô phỏng trạng thái sau crash, không phải bằng chứng fault-injection ở tầng mạng.
- Dừng Inventory: đơn trả 202/Pending. Bật lại: tự hoàn tất và chỉ có một biên nhận/một biến động trừ kho.
- Restart cả hai service: đơn và tồn được giữ nguyên; hai database không dùng chung bảng nghiệp vụ.

## Kiểm tra trình duyệt

Thao tác thật trên http://localhost:5180:

1. Tạo sản phẩm DEMO-UI giá 10.000đ, tồn 5 → thành công.
2. Nhập thêm 2 với lý do → tồn 7.
3. Phát hiện và sửa việc ô số lượng chưa cập nhật kịp vào giỏ. Sau sửa, nhập số lượng 2 hiển thị tạm tính 20.000đ.
4. Gửi đơn và mở chi tiết → Accepted, dòng hàng ×2, tổng 20.000đ; tồn giảm từ 6 xuống 4. (Một đơn trước khi sửa đã trừ 1.)
5. Không có console error/warning trong phiên kiểm tra.

## Giới hạn của kết quả

Đã kiểm chứng bản nền local; chưa benchmark tải lớn, chưa kiểm thử bảo mật toàn diện, chưa kiểm tra giao diện trên thiết bị di động thật, chưa triển khai Internet. Các kiểm tra 24/24 là kiểm tra tích hợp cụ thể ở trên, không phải cam kết hệ thống không còn lỗi.
