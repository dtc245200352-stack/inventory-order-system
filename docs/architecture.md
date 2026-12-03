# Kiến trúc và dữ liệu

```mermaid
flowchart LR
  Client[Web client] -->|REST| Order[Order API / Order Service]
  Order --> OrderDB[(Order DB)]
  Order -->|HTTP/2 gRPC| Inventory[Inventory Service]
  Inventory --> InventoryDB[(Inventory DB)]
```

Order Service không tham chiếu project dữ liệu của Inventory Service và không đọc file Inventory DB. Chỉ project protobuf dùng chung. UI gọi Order API; các thao tác sản phẩm được chuyển qua gRPC tới Inventory.

## Trạng thái đơn

- Pending: đã lưu đơn nhưng chưa xác nhận được kết quả từ Inventory.
- Accepted: Inventory đã trừ đủ hàng, có biên nhận theo OrderId.
- Rejected: thiếu hàng, sản phẩm không tồn tại hoặc đã ngừng bán, không trừ một phần.

Lỗi mạng/timeout không được coi là thiếu hàng. Order lưu Pending trước khi gọi gRPC; retry dùng cùng OrderId. Inventory trả lại biên nhận cũ khi nhận lặp. Vì vậy, nếu đã trừ hàng nhưng phản hồi bị mất, lần thử sau không trừ thêm và đơn vẫn có thể thành Accepted.

CheckStock chỉ là kết quả tại thời điểm kiểm tra. DeductStock kiểm tra lại trong transaction và là quyết định cuối cùng. Không dựa vào kiểm tra trước đó để trừ hàng mà không có điều kiện.

## Inventory DB

Products: Id, Sku(unique), Name, PriceVnd, Stock, Version, IsActive.
Nâng cấp schema tự thêm IsActive mặc định true cho sản phẩm cũ; không xóa hoặc tạo lại dữ liệu.
Deductions: OrderId(primary key), RequestHash, ResultJson, CreatedAt. ResultJson chứa Accepted, Reason và snapshot các dòng hàng.
StockMovements: Id, ProductId, Delta, OrderId?, Reason, CreatedAt.

Một transaction ghi biên nhận, thay đổi tất cả sản phẩm và lịch sử. Dùng khóa ghi SQLite ngay từ đầu transaction; câu UPDATE có điều kiện Stock >= quantity; CHECK Stock >= 0 là lớp bảo vệ cuối.

## Order DB

Orders: Id, IdempotencyKey(unique), RequestHash, CustomerName, Status, Reason, ItemsJson, ResultJson, Attempts, NextAttemptAt, CreatedAt, UpdatedAt.

Đơn lưu danh sách mã/quantity yêu cầu và snapshot sản phẩm/giá từ Inventory sau khi có kết quả. Không giữ một bản tồn kho độc lập ở Order DB. Giá trong đơn lấy từ Inventory, không tin giá client gửi.

Không có transaction phân tán chung cho hai DB. Độ nhất quán là eventual: Pending có thể tồn tại trong lúc dịch vụ bị gián đoạn. Retry không có nghĩa là hoàn tất nếu Inventory chưa hoạt động lại.

## Ranh giới bản đầu

Hai tiến trình chạy localhost; gRPC HTTP/2 không TLS chỉ dành cho demo local. Có xác thực cookie và phân quyền nhân viên; gRPC yêu cầu khóa nội bộ. Chưa cấu hình HTTPS triển khai công khai. Không đưa database hoặc dữ liệu cá nhân lên GitHub. Nếu triển khai online cần bổ sung quản lý tài khoản/đổi mật khẩu, TLS, quản lý secret, backup và vận hành.

## Tra cứu và lịch sử (03/12/2026)

`GET /orders/search` đọc Order DB, áp dụng từ khóa và trạng thái trước khi đếm/phân trang. Tìm kiếm literal có Unicode case-insensitive; tham số SQL không được ghép từ nội dung người dùng. Sắp xếp CreatedAt DESC, Id DESC để thứ tự xác định cả khi trùng thời gian. Total và items dùng cùng read transaction. Đây là offset pagination, không giữ snapshot xuyên nhiều request.

`GET /products/{id}/movements` gọi gRPC `ListStockMovements`. Inventory xác nhận sản phẩm tồn tại, đếm và phân trang StockMovements trong read transaction. Order Service chỉ chuyển dữ liệu trả về, không truy cập Inventory DB. Lịch sử gồm số lượng thay đổi, lý do, thời gian và OrderId nếu biến động đến từ đơn được chấp nhận. Đơn bị từ chối không tạo biến động trừ kho.

## Xác thực và phân quyền — tuần 1

Order DB bổ sung StaffUsers (Id, Username, PasswordHash, Role, FailedAttempts, LockedUntil) và StaffSessions (Id, UserId, ExpiresAt). Mật khẩu dùng ASP.NET Identity PasswordHasher; cookie được ASP.NET Data Protection bảo vệ. Khóa Data Protection lưu dưới thư mục data/orders/keys, quyền thư mục 0700 trên Unix; data/ không được commit.

Phiên có thời hạn 8 giờ; mỗi request kiểm tra phiên và vai trò hiện hành trong database. Đăng xuất xóa phiên phía server nên bản sao cookie cũ cũng bị từ chối. Sau 5 lần sai mật khẩu, tài khoản bị khóa 5 phút. Cookie HttpOnly, SameSite=Strict; thao tác ghi kiểm tra CSRF token. Bản demo localhost dùng HTTP nên chưa có bảo mật đường truyền như HTTPS.

- Admin: quản lý danh mục, kho và tạo đơn.
- Warehouse: điều chỉnh kho; không sửa danh mục, không tạo đơn.
- Sales: tạo đơn; không sửa danh mục hoặc tồn kho.
- Cả ba vai trò đọc sản phẩm, đơn và lịch sử của cửa hàng; đây không phải cổng khách hàng với dữ liệu riêng từng khách.

Inventory interceptor yêu cầu x-stockflow-key, so sánh khóa theo thời gian cố định. Khóa chỉ nằm trong cấu hình của hai service; không truyền xuống JavaScript. Đây là xác thực nội bộ cho demo local, chưa phải mTLS hay quản lý secret trong môi trường triển khai.

Idempotency-Key mới được ghép với ID nhân viên ở server. Cùng một key của hai tài khoản là hai yêu cầu độc lập. Đơn cũ trước khi có tài khoản vẫn tra cứu được, nhưng key cũ không được chuyển thành key của một tài khoản mới.

## Chỉnh sửa sản phẩm và giỏ nháp

Cập nhật tên/giá/trạng thái bán yêu cầu đúng Version và tăng Version khi thành công. SKU giữ nguyên. Ngừng bán không xóa lịch sử; đơn mới bị từ chối, còn biên nhận và snapshot tên/giá của đơn cũ được giữ nguyên. Sửa danh mục không thay đổi số lượng tồn.

Giỏ nháp và yêu cầu chưa rõ kết quả lưu trong localStorage theo ID tài khoản. Đây là cách tách trải nghiệm theo tài khoản trên cùng trình duyệt, không phải mã hóa dữ liệu cục bộ. Không lưu mật khẩu hoặc cookie phiên trong localStorage. Khi xác nhận đơn, client ghi key và body trước khi gọi API; thử lại dùng đúng nội dung/key đó. Giá trên hộp xác nhận là tạm tính, Inventory quyết định giá thực tế khi xử lý.

Tham khảo cơ chế CSRF: [Microsoft ASP.NET Core antiforgery](https://learn.microsoft.com/aspnet/core/security/anti-request-forgery?view=aspnetcore-10.0).
