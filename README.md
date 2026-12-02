# Stockflow — Đề tài 13: Quản lý tồn kho đa dịch vụ

Dự án độc lập cho đề tài **Order Service gọi Inventory Service qua gRPC**, mỗi service sở hữu database riêng. Bản nền có giao diện tiếng Việt để quản lý sản phẩm, điều chỉnh tồn và đặt/tra cứu đơn hàng.

## Chạy trên máy

Yêu cầu: .NET SDK 10 và Python 3. Không cần Docker hay thư viện Python bên ngoài.

```sh
dotnet restore Stockflow.slnx --disable-parallel --disable-build-servers -m:1
dotnet build Stockflow.slnx --no-restore --disable-build-servers -m:1
python3 scripts/run.py
```

Mở **http://localhost:5180**. Nhấn Ctrl+C trong terminal để dừng cả hai service. Lần đầu Inventory tự tạo 6 sản phẩm demo. Các lần sau giữ nguyên dữ liệu.

| Thành phần | Địa chỉ | Dữ liệu do service sở hữu |
| --- | --- | --- |
| Client + Order API | http://localhost:5180 | `data/orders/orders.db` |
| Inventory gRPC (HTTP/2) | http://localhost:5182 | `data/inventory/inventory.db` |
| Inventory health | http://localhost:5181/health | Không cung cấp nghiệp vụ REST |

Nếu NuGet treo do đường truyền IPv6/HTTP2, thử thêm biến môi trường `DOTNET_SYSTEM_NET_DISABLEIPV6=1 DOTNET_SYSTEM_NET_HTTP_SOCKETSHTTPHANDLER_HTTP2SUPPORT=false` trước lệnh restore trên macOS/Linux. Không tắt kiểm tra chứng chỉ TLS.

## Phạm vi đã triển khai

- Danh sách sản phẩm; tạo sản phẩm; điều chỉnh tăng/giảm tồn có kiểm tra phiên bản dữ liệu.
- Client tạo đơn một hoặc nhiều sản phẩm.
- Order Service dùng gRPC `CheckStock` và `DeductStock` với deadline.
- Trừ toàn bộ đơn trong một transaction; thiếu bất kỳ sản phẩm nào thì không trừ dòng nào.
- Trạng thái `Pending`, `Accepted`, `Rejected`; tra cứu danh sách và chi tiết đơn.
- Hai database riêng; Order Service không đọc/ghi bảng tồn kho.
- `Idempotency-Key` chống tạo trùng đơn; biên nhận theo OrderId chống trừ hàng lặp khi retry.
- Tự xử lý lại đơn Pending khi Inventory phục hồi; lưu lịch sử biến động kho trong Inventory DB.

## Kiểm thử

Build trước, sau đó chạy:

```sh
python3 scripts/test_integration.py
```

Script khởi động hai tiến trình .NET thật trên cổng tạm, dùng gRPC thật và hai database tạm. Kiểm tra luồng chấp nhận/từ chối, transaction nhiều sản phẩm, request trùng, cạnh tranh tồn, gián đoạn dịch vụ và dữ liệu sau restart. Dữ liệu demo của bạn không bị thay đổi.

## API

| Method | Endpoint | Chức năng |
| --- | --- | --- |
| POST | `/orders` | Tạo đơn; bắt buộc header Idempotency-Key |
| GET | `/orders/{id}` | Chi tiết và trạng thái đơn |
| GET | `/products` | Sản phẩm và tồn hiện tại, lấy qua gRPC |
| GET | `/orders` | 100 đơn gần nhất |
| POST | `/products` | Tạo sản phẩm thông qua Inventory gRPC |
| PATCH | `/products/{id}/stock` | Điều chỉnh tồn; body gồm delta, version, reason |
| GET | `/health/ready` | Kiểm tra Order API kết nối được Inventory qua gRPC |

Ví dụ tạo đơn, thay PRODUCT_UUID bằng ID thật từ GET /products:

```sh
curl http://localhost:5180/orders \
  -H 'Content-Type: application/json' \
  -H 'Idempotency-Key: demo-order-0001' \
  -d '{"customerName":"Nguyễn An","items":[{"productId":"PRODUCT_UUID","quantity":2}]}'
```

HTTP 201: đã tạo đơn có kết quả nghiệp vụ, **phải đọc trường status** để phân biệt Accepted/Rejected. HTTP 202: Pending, tiếp tục tra cứu theo Location. Gửi lại cùng key và nội dung trả cùng đơn; cùng key nhưng khác nội dung trả 409. HTTP 400: dữ liệu không hợp lệ; 404: không tìm thấy; 503: Inventory chưa sẵn sàng cho thao tác sản phẩm. Giá tiền là số nguyên VNĐ, do Inventory xác nhận; tổng tiền chỉ tính cho đơn Accepted.

Hợp đồng đầy đủ: [inventory.proto](src/Inventory.Contracts/Protos/inventory.proto).

## Tài liệu và tiến độ

- [Kế hoạch ba tuần](docs/plan.md) — lịch dự kiến, chờ xác nhận hạn nộp và rubric.
- [Kiến trúc và tính nhất quán dữ liệu](docs/architecture.md).
- [Kịch bản demo](docs/demo.md).
- [Kết quả kiểm chứng](docs/verification.md).

Đây là bản nền chạy local. Chưa có đăng nhập/phân quyền, TLS giữa service, triển khai Internet, phân trang toàn bộ đơn, hủy/hoàn đơn hoặc báo cáo/slide hoàn chỉnh. Các hạng mục này cần ưu tiên theo rubric. SQLite được chọn cho bản local; nếu môn học bắt buộc SQL Server/PostgreSQL thì cần chuyển database và kiểm thử lại. Không gọi bản này là hệ thống production hoàn thiện.
