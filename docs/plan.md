# Kế hoạch Đề tài 13 — Quản lý tồn kho đa dịch vụ

Dự án mới độc lập, bắt đầu 02/12/2026. Chưa xác nhận hạn nộp/công nghệ bắt buộc. Lịch dự kiến gồm ba tuần; điều chỉnh theo thông tin giảng viên.

## Phạm vi bắt buộc từ ảnh đề bài

1. Quản lý danh sách sản phẩm và tồn kho.
2. Tạo đơn hàng từ client.
3. Order Service gọi Inventory Service qua gRPC để kiểm tra tồn.
4. Giữ hoặc trừ hàng khi chấp nhận đơn: bản đầu chọn **trừ hàng**.
5. Từ chối đơn nếu không đủ hàng.
6. Tra cứu trạng thái đơn.
7. Tra cứu tồn hiện tại.
8. Tách dữ liệu: Order DB chỉ thuộc Order Service; Inventory DB chỉ thuộc Inventory Service.

REST tối thiểu: POST /orders, GET /orders/{id}, GET /products. gRPC tối thiểu: CheckStock và DeductStock. Không đưa RabbitMQ, ticket hoặc SignalR vào phạm vi này.

## Các giai đoạn

| Giai đoạn | Công việc | Điều kiện đạt |
| --- | --- | --- |
| Ngày 1–2 | Chốt yêu cầu, kiến trúc, dữ liệu và hợp đồng protobuf | Hai service riêng, hai database riêng, build được |
| Ngày 3–5 | Sản phẩm, tồn kho, CheckStock và DeductStock | Trừ hàng nguyên tử, không âm, không trừ lặp |
| Ngày 6–8 | Đơn hàng và gRPC xuyên suốt | Accepted/Rejected/Pending; giữ kết quả khi service khởi động lại |
| Ngày 9–10 | Client quản lý sản phẩm và đặt/tra cứu đơn | Thao tác được toàn bộ luồng trên trình duyệt |
| Ngày 11–14 | Hoàn thiện UI, tìm kiếm/phân trang, quyền người dùng nếu rubric cần | Giao diện nhất quán và có báo lỗi rõ ràng |
| Ngày 15–17 | Kiểm thử đồng thời, lỗi mạng, retry và dữ liệu | Không bán vượt tồn; request lặp không trừ hai lần |
| Ngày 18–21 | Đóng gói, báo cáo, sơ đồ, slide, tập demo | Checkout mới chạy được; giải thích được kiến trúc và gRPC |

## Cách triển khai bản đầu

Làm một luồng chạy thật sớm: sản phẩm → đặt đơn → gRPC kiểm tra/trừ → tra cứu đơn và tồn mới. Có thể hoàn thành luồng này trước các ngày dự kiến; ghi tiến độ theo kết quả thực tế, không tạo lịch sử commit giả.

Đề xuất thêm để hệ thống ổn định: Idempotency-Key cho đặt đơn; biên nhận trừ hàng theo OrderId; trạng thái Pending khi gRPC gián đoạn; retry nền có backoff; transaction tồn kho cho toàn bộ đơn; lịch sử nhập/trừ kho; kiểm thử tích hợp. Đây là lựa chọn thiết kế, không phải yêu cầu thêm của giảng viên.

Bản local ban đầu dùng C#/.NET và SQLite với **hai file database riêng**, giúp chạy trực tiếp mà không cần Docker. Có thể đổi sang PostgreSQL/SQL Server nếu giảng viên bắt buộc, trước khi khóa thiết kế. Chưa có yêu cầu triển khai public hoặc tài khoản/đăng nhập trong ảnh.

## Tiến độ thực tế ngày 02/12/2026

Đã có bản nền thực hiện đủ 8 nhóm chức năng bắt buộc trong ảnh: hai service gRPC, hai database riêng, quản lý sản phẩm/tồn, tạo và tra cứu đơn, chấp nhận/trừ kho hoặc từ chối thiếu hàng. Đã có client tiếng Việt, 24 kiểm tra tích hợp đạt và kiểm tra thao tác trình duyệt. Xem `verification.md` để biết bằng chứng và giới hạn.

Việc tiếp theo: xác nhận deadline/rubric/công nghệ bắt buộc; bổ sung tìm kiếm/phân trang đơn, lịch sử kho trên giao diện; hoàn thiện báo cáo và slide; kiểm thử giao diện nhiều kích thước. Đăng nhập/phân quyền và triển khai online chỉ chốt sau khi xác định phạm vi đánh giá.
