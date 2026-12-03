# Stockflow — Đề tài 13: Quản lý tồn kho đa dịch vụ

Dự án độc lập cho đề tài **Order Service gọi Inventory Service qua gRPC**, mỗi service sở hữu database riêng. Bản tuần 1 có giao diện tiếng Việt, đăng nhập và phân quyền nhân viên; quản lý sản phẩm, điều chỉnh tồn và đặt/tra cứu đơn hàng.

## Chạy trên máy

Yêu cầu: .NET SDK 10 và Python 3. Không cần Docker hay thư viện Python bên ngoài.

```sh
dotnet restore Stockflow.slnx --disable-parallel --disable-build-servers -m:1
dotnet build Stockflow.slnx --no-restore --disable-build-servers -m:1
python3 scripts/run.py
```

Mở **http://localhost:5180**. Nhấn Ctrl+C trong terminal để dừng cả hai service. Lần đầu Inventory tự tạo 6 sản phẩm demo. Các lần sau giữ nguyên dữ liệu.

Lần chạy đầu, script tạo mật khẩu ngẫu nhiên trong `data/demo-accounts.json` cho các tài khoản `admin`, `warehouse`, `sales`. Mở file này trên máy để lấy mật khẩu tương ứng với khóa `Admin`, `Warehouse`, `Sales`. File chứa cả khóa nội bộ giữa hai service, được Git bỏ qua; không đưa file này lên GitHub. Mật khẩu trong database chỉ lưu dưới dạng hash. Giữ lại file khi chạy các lần sau; thay nội dung file không tự đổi mật khẩu của tài khoản đã có.

| Tài khoản | Quyền |
| --- | --- |
| admin | Xem dữ liệu, tạo/sửa/ngừng bán sản phẩm, điều chỉnh kho, tạo đơn |
| warehouse | Xem dữ liệu, điều chỉnh kho |
| sales | Xem dữ liệu, tạo đơn |

Đây là các tài khoản nhân viên của cùng một cửa hàng: cả ba vai trò đều được tra cứu đơn và lịch sử kho. Phân quyền được thực thi ở API, bên cạnh việc ẩn nút không phù hợp trên giao diện.

| Thành phần | Địa chỉ | Dữ liệu do service sở hữu |
| --- | --- | --- |
| Client + Order API | http://localhost:5180 | `data/orders/orders.db` |
| Inventory gRPC (HTTP/2) | http://localhost:5182 | `data/inventory/inventory.db` |
| Inventory health | http://localhost:5181/health | Không cung cấp nghiệp vụ REST |

Nếu NuGet treo do đường truyền IPv6/HTTP2, thử thêm biến môi trường `DOTNET_SYSTEM_NET_DISABLEIPV6=1 DOTNET_SYSTEM_NET_HTTP_SOCKETSHTTPHANDLER_HTTP2SUPPORT=false` trước lệnh restore trên macOS/Linux. Không tắt kiểm tra chứng chỉ TLS.

## Phạm vi đã triển khai

- Danh sách sản phẩm, tìm kiếm và phân trang trên giao diện; tạo/sửa tên và giá, ngừng bán/mở bán lại; điều chỉnh tồn có kiểm tra phiên bản.
- Đăng nhập/đăng xuất, ba vai trò nhân viên; phiên 8 giờ, khóa tạm 5 phút sau 5 lần đăng nhập sai, CSRF cho thao tác ghi.
- Giỏ nháp riêng theo tài khoản, giữ sau khi tải lại trang; xem lại đơn trước khi xác nhận. Giữ khóa chống trùng để thử lại yêu cầu chưa rõ kết quả.
- Giao diện thích ứng màn hình nhỏ; sản phẩm ngừng bán bị chặn cả ở server.
- Client tạo đơn một hoặc nhiều sản phẩm.
- Order Service dùng gRPC `CheckStock` và `DeductStock` với deadline.
- Trừ toàn bộ đơn trong một transaction; thiếu bất kỳ sản phẩm nào thì không trừ dòng nào.
- Trạng thái `Pending`, `Accepted`, `Rejected`; tra cứu chi tiết, tìm tên khách/mã đơn, lọc trạng thái và phân trang trên server.
- Hai database riêng; Order Service không đọc/ghi bảng tồn kho.
- `Idempotency-Key` chống tạo trùng đơn; biên nhận theo OrderId chống trừ hàng lặp khi retry.
- Tự xử lý lại đơn Pending khi Inventory phục hồi; xem lịch sử nhập/trừ kho có phân trang và mở đơn liên quan, dữ liệu được lấy qua gRPC từ Inventory DB.

## Kiểm thử

Build trước, sau đó chạy:

```sh
python3 scripts/test_integration.py
node scripts/test_draft.mjs
```

Script khởi động hai tiến trình .NET thật trên cổng tạm, dùng gRPC thật và hai database tạm. Bộ kiểm tra hiện định nghĩa 59 ca về nghiệp vụ, cạnh tranh tồn, retry, dữ liệu sau restart, tìm kiếm/lịch sử, đăng nhập/phân quyền, sản phẩm ngừng bán, khóa gRPC và nâng cấp schema. **59/59 ca đã chạy đạt**; chi tiết kết quả được ghi trong [verification.md](docs/verification.md). Kiểm tra giỏ nháp cần Node.js và không cài thêm thư viện. Dữ liệu demo của bạn không bị thay đổi.

## API

| Method | Endpoint | Chức năng |
| --- | --- | --- |
| GET | `/auth/csrf` | Lấy CSRF token và cookie trước đăng nhập |
| POST | `/auth/login` | Đăng nhập bằng username/password |
| GET | `/auth/me` | Tài khoản và vai trò hiện tại |
| POST | `/auth/logout` | Thu hồi phiên đăng nhập |
| POST | `/orders` | Admin/Sales tạo đơn; bắt buộc Idempotency-Key |
| GET | `/orders/{id}` | Chi tiết và trạng thái đơn |
| GET | `/products` | Sản phẩm và tồn hiện tại, lấy qua gRPC |
| GET | `/orders` | 100 đơn gần nhất (giữ tương thích) |
| GET | `/orders/search` | q, status, page, pageSize; trả items, total, totalAll, page, pageSize |
| GET | `/products/{id}/movements` | Lịch sử nhập/trừ qua gRPC; page và pageSize |
| POST | `/products` | Admin tạo sản phẩm qua Inventory gRPC |
| PATCH | `/products/{id}` | Admin sửa name, priceVnd, isActive; kèm version |
| PATCH | `/products/{id}/stock` | Admin/Warehouse điều chỉnh tồn; body gồm delta, version, reason |
| GET | `/health/ready` | Kiểm tra Order API kết nối được Inventory qua gRPC |

Các API nghiệp vụ yêu cầu đăng nhập. Client API cần giữ cookie xuyên các bước:

1. `GET /auth/csrf`, lưu cookie và trường `token`.
2. `POST /auth/login` với JSON `username`, `password` và header `X-CSRF-TOKEN` vừa lấy.
3. Lấy lại token bằng `GET /auth/csrf` sau khi đăng nhập, vì danh tính đã thay đổi.
4. Gửi cookie cho các request tiếp theo; thao tác ghi phải có `X-CSRF-TOKEN`. Khi tạo đơn, thêm `Idempotency-Key` từ 8–100 ký tự chữ/số/`-`/`_`.

Body tạo đơn (thay PRODUCT_UUID bằng ID từ GET /products):

```json
{"customerName":"Nguyễn An","items":[{"productId":"PRODUCT_UUID","quantity":2}]}
```

HTTP 401: cần đăng nhập; 403: thiếu quyền; 400 cũng có thể do CSRF không hợp lệ. Xem `scripts/test_integration.py` để biết ví dụ client Python quản lý cookie/token đầy đủ.

HTTP 201: đã tạo đơn có kết quả nghiệp vụ, **phải đọc trường status** để phân biệt Accepted/Rejected. HTTP 202: Pending, tiếp tục tra cứu theo Location. Gửi lại cùng tài khoản, key và nội dung trả cùng đơn; cùng key nhưng khác nội dung trả 409. HTTP 400: dữ liệu không hợp lệ; 404: không tìm thấy; 503: Inventory chưa sẵn sàng cho thao tác sản phẩm. Giá tiền là số nguyên VNĐ, do Inventory xác nhận; tổng tiền chỉ tính cho đơn Accepted.

Tra cứu nâng cao: `/orders/search?q=An&status=Accepted&page=1&pageSize=10`. Tìm kiếm chuỗi con không phân biệt hoa/thường (kể cả tiếng Việt), có phân biệt dấu; `%` và `_` được tìm như ký tự thường. Bỏ status để lấy mọi trạng thái. q tối đa 100 ký tự, page từ 1 đến 1.000.000, pageSize từ 1 đến 100; sai giới hạn trả 400. Count và items được đọc từ cùng snapshot trong một request; khi có đơn mới giữa hai lần xem trang, vị trí có thể dịch chuyển vì sử dụng offset pagination.

Hợp đồng đầy đủ: [inventory.proto](src/Inventory.Contracts/Protos/inventory.proto).

## Tài liệu và tiến độ

- [Kế hoạch 4 tuần và đối chiếu đề bài](docs/plan.md) — tuần 1 từ 03–09/12, hạn nộp dự kiến khoảng 31/12.
- [Kiến trúc và tính nhất quán dữ liệu](docs/architecture.md).
- [Kịch bản demo](docs/demo.md).
- [Kết quả kiểm chứng](docs/verification.md).

Đây là bản chạy local có đăng nhập/phân quyền. Chưa có giao diện quản trị tài khoản/đổi mật khẩu, TLS giữa service, triển khai Internet, hủy/hoàn đơn hoặc báo cáo/slide hoàn chỉnh. Các hạng mục này cần ưu tiên theo rubric. SQLite được chọn cho bản local; nếu môn học bắt buộc SQL Server/PostgreSQL thì cần chuyển database và kiểm thử lại. Không gọi bản này là hệ thống production hoàn thiện.
