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
- Rejected: thiếu hàng hoặc sản phẩm không tồn tại, không trừ một phần.

Lỗi mạng/timeout không được coi là thiếu hàng. Order lưu Pending trước khi gọi gRPC; retry dùng cùng OrderId. Inventory trả lại biên nhận cũ khi nhận lặp. Vì vậy, nếu đã trừ hàng nhưng phản hồi bị mất, lần thử sau không trừ thêm và đơn vẫn có thể thành Accepted.

CheckStock chỉ là kết quả tại thời điểm kiểm tra. DeductStock kiểm tra lại trong transaction và là quyết định cuối cùng. Không dựa vào kiểm tra trước đó để trừ hàng mà không có điều kiện.

## Inventory DB

Products: Id, Sku(unique), Name, PriceVnd, Stock, Version.
Deductions: OrderId(primary key), RequestHash, ResultJson, CreatedAt. ResultJson chứa Accepted, Reason và snapshot các dòng hàng.
StockMovements: Id, ProductId, Delta, OrderId?, Reason, CreatedAt.

Một transaction ghi biên nhận, thay đổi tất cả sản phẩm và lịch sử. Dùng khóa ghi SQLite ngay từ đầu transaction; câu UPDATE có điều kiện Stock >= quantity; CHECK Stock >= 0 là lớp bảo vệ cuối.

## Order DB

Orders: Id, IdempotencyKey(unique), RequestHash, CustomerName, Status, Reason, ItemsJson, ResultJson, Attempts, NextAttemptAt, CreatedAt, UpdatedAt.

Đơn lưu danh sách mã/quantity yêu cầu và snapshot sản phẩm/giá từ Inventory sau khi có kết quả. Không giữ một bản tồn kho độc lập ở Order DB. Giá trong đơn lấy từ Inventory, không tin giá client gửi.

Không có transaction phân tán chung cho hai DB. Độ nhất quán là eventual: Pending có thể tồn tại trong lúc dịch vụ bị gián đoạn. Retry không có nghĩa là hoàn tất nếu Inventory chưa hoạt động lại.

## Ranh giới bản đầu

Hai tiến trình chạy localhost; gRPC HTTP/2 không TLS chỉ dành cho demo local. Chưa có đăng nhập/quyền quản trị/HTTPS triển khai công khai. Không đưa database hoặc dữ liệu cá nhân lên GitHub. Nếu triển khai online phải hoàn thiện xác thực, TLS, backup và vận hành trước.

## Tra cứu và lịch sử (03/12/2026)

`GET /orders/search` đọc Order DB, áp dụng từ khóa và trạng thái trước khi đếm/phân trang. Tìm kiếm literal có Unicode case-insensitive; tham số SQL không được ghép từ nội dung người dùng. Sắp xếp CreatedAt DESC, Id DESC để thứ tự xác định cả khi trùng thời gian. Total và items dùng cùng read transaction. Đây là offset pagination, không giữ snapshot xuyên nhiều request.

`GET /products/{id}/movements` gọi gRPC `ListStockMovements`. Inventory xác nhận sản phẩm tồn tại, đếm và phân trang StockMovements trong read transaction. Order Service chỉ chuyển dữ liệu trả về, không truy cập Inventory DB. Lịch sử gồm số lượng thay đổi, lý do, thời gian và OrderId nếu biến động đến từ đơn được chấp nhận. Đơn bị từ chối không tạo biến động trừ kho.
