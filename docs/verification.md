# Kết quả kiểm chứng — 02/12/2026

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
