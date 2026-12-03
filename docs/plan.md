# Kế hoạch 4 tuần — Đề tài 13

Cập nhật 03/12/2026. Hạn nộp người thực hiện cho biết là khoảng 4 tuần nữa; 31/12 là mốc dự kiến, chưa phải hạn chính thức. Kế hoạch này dành riêng cho **quản lý tồn kho đa dịch vụ**.

## Tuần 1: hoàn thiện chức năng và nền tảng sử dụng (03–09/12)

**Phần hiện thực và kiểm chứng tuần 1 đã hoàn thành sớm trong ngày 03/12.** Chi tiết ở verification.md; tuần 2–4 vẫn là kế hoạch chưa hoàn thành.

Các ngày dưới đây là mốc phân bổ công việc, không phải lịch tự chạy. Phần làm sớm được ghi đúng ngày thực tế 03/12, không tạo commit giả theo ngày.

| Mốc | Công việc | Trạng thái thực tế ngày 03/12 |
| --- | --- | --- |
| 03/12 | Đối chiếu đề bài; chốt ranh giới Order/Inventory, hai DB và API | Đã có kiến trúc, protobuf, bảng đối chiếu bên dưới |
| 04/12 | Quản lý sản phẩm: tạo, sửa tên/giá, ngừng/mở bán, tìm và phân trang | Đã triển khai; API kiểm tra phiên bản và chặn sản phẩm ngừng bán |
| 05/12 | Giỏ nháp, kiểm tra biểu mẫu, xác nhận đơn, thử lại không tạo trùng | Đã triển khai; kiểm tra module và thao tác lưu giỏ sau tải trang đạt |
| 06/12 | Giao diện màn hình nhỏ, trạng thái tải/lỗi/rỗng | Đã triển khai; đã kiểm tra hình ảnh cuối ở viewport 390px, thẻ sản phẩm/giỏ không tràn ngang |
| 07/12 | Đăng nhập/đăng xuất, hash mật khẩu, phiên và CSRF | Đã triển khai; kiểm tra API đăng nhập, hết hạn, đăng xuất và khóa tạm đạt |
| 08/12 | Quyền Admin/Warehouse/Sales và bảo vệ gRPC nội bộ | Đã kiểm tra API và giao diện ba vai trò; gọi gRPC thiếu/sai khóa bị từ chối |
| 09/12 | Kiểm tra tổng hợp, cập nhật tài liệu, commit/push GitHub | Code và tài liệu đã hoàn thiện; build không lỗi/cảnh báo; 59/59 ca tích hợp đạt |

**Điều kiện đóng tuần 1:** luồng nghiệp vụ đúng đề, giỏ giữ sau tải trang, API thực thi quyền, dữ liệu cũ không mất, build và toàn bộ kiểm tra cuối đạt, tài liệu khớp, commit đã có trên GitHub. Không đánh dấu hoàn tất toàn bộ khi còn ca kiểm tra hoặc push chưa xác nhận.

## Đối chiếu ảnh đề bài

| Yêu cầu | Phần hiện thực | Bằng chứng kiểm tra |
| --- | --- | --- |
| 1. Quản lý sản phẩm và số lượng | Danh mục, tạo/sửa/ngừng bán; điều chỉnh kho qua gRPC | SKU trùng, giá âm, sửa đồng thời, số lượng không âm |
| 2. Tạo đơn từ client | Giỏ hàng, xác nhận, POST /orders | Đơn nhiều dòng, đầu vào sai, request lặp |
| 3. Order gọi Inventory bằng gRPC | CheckStock và DeductStock trong protobuf | Hai tiến trình thật giao tiếp gRPC |
| 4. Giữ hoặc trừ khi chấp nhận | Chọn trừ kho ngay, transaction toàn đơn | Accepted trừ đúng; không trừ một phần |
| 5. Từ chối khi thiếu hàng | Rejected kèm lý do | Thiếu hàng, cạnh tranh 12 đơn với 5 đơn vị |
| 6. Tra cứu trạng thái | GET /orders/{id}, tìm/lọc/phân trang | Pending/Accepted/Rejected, đơn cũ ngoài 100 đơn gần nhất |
| 7. Tra cứu tồn hiện tại | GET /products chuyển qua Inventory | Đối chiếu tồn trước/sau đơn và điều chỉnh |
| 8. Tách dữ liệu từng service | orders.db và inventory.db riêng | Kiểm tra bảng sở hữu và dữ liệu sau restart |

REST tối thiểu đã có: POST /orders, GET /orders/{id}, GET /products. gRPC có kiểm tra và trừ tồn. Công nghệ hiện thực là C#/.NET, protobuf/gRPC, SQLite; ảnh không nêu bắt buộc SQL Server/PostgreSQL. Rubric hoặc mẫu báo cáo bổ sung của giảng viên chưa được cung cấp, nên bảng này chỉ đối chiếu ảnh đã nhận.

Đăng nhập/phân quyền, giỏ nháp, lịch sử, idempotency và retry là phần bổ sung để bản nộp chỉn chu. Không cần thêm RabbitMQ/SignalR của đề tài cũ.

## Tuần 2: hoàn thiện nghiệp vụ và vận hành demo (10–16/12)

| Ngày | Công việc | Kết quả cần có |
| --- | --- | --- |
| 10/12 | Ghi người thực hiện điều chỉnh kho và thao tác quan trọng | Lịch sử có tài khoản, thời gian, lý do; lấy danh tính từ server |
| 11/12 | Thống kê tồn, hàng sắp hết và đơn theo trạng thái | Số liệu đọc từ backend, giải thích rõ ý nghĩa từng chỉ số |
| 12/12 | Rà lỗi mất kết nối, Pending, thao tác đồng thời | Thông báo dễ hiểu; không mất đơn hoặc trừ kho lặp |
| 13/12 | Rà các biểu mẫu và quyền trên giao diện lẫn API | Bộ ca kiểm tra tương ứng thay đổi; không chỉ kiểm tra nút ẩn |
| 14/12 | Kiểm tra cài từ bản checkout sạch | README chạy được, tài khoản/secret tạo đúng, không phụ thuộc dữ liệu máy làm |
| 15/12 | Chuẩn bị dữ liệu demo và hướng dẫn sao lưu/khôi phục | Có thể chạy lại demo và phục hồi cả hai DB |
| 16/12 | Tổng duyệt, sửa lỗi, chốt phiên bản chức năng | Build/test đạt; commit/tag và ghi rõ hạn chế |

## Tuần 3: bộ tài liệu nộp (17–23/12)

| Ngày | Công việc | Kết quả cần có |
| --- | --- | --- |
| 17/12 | Báo cáo: lý do, mục tiêu, phạm vi | Bản mở đầu đúng đề tài mới |
| 18/12 | Phân tích yêu cầu, vai trò và use case | Mỗi chức năng gắn với tác nhân và điều kiện |
| 19/12 | Sơ đồ kiến trúc, dữ liệu và trình tự | Thể hiện gRPC và hai database riêng |
| 20/12 | Viết phần hiện thực, chụp màn hình | API và ảnh khớp code thực tế |
| 21/12 | Viết kiểm thử, kết quả, hạn chế | Có bằng chứng thực tế; không khẳng định không còn lỗi |
| 22/12 | Hoàn thiện báo cáo, làm slide | Theo mẫu môn học nếu được cung cấp |
| 23/12 | Đối chiếu code/báo cáo/slide, đóng gói bản nháp | Bộ nộp đủ thành phần và thống nhất |

## Tuần 4: bảo vệ và dự phòng (24–30/12)

| Ngày | Công việc | Kết quả cần có |
| --- | --- | --- |
| 24/12 | Luyện giải thích REST, gRPC, database riêng | Tự trình bày được kiến trúc và hợp đồng protobuf |
| 25/12 | Luyện giải thích transaction, idempotency, Pending | Phân biệt lỗi nghiệp vụ và lỗi kết nối |
| 26/12 | Demo có bấm giờ, ghi hình dự phòng | Demo 5–7 phút gồm chấp nhận, từ chối, quyền, lịch sử |
| 27/12 | Tổng hợp góp ý, sửa lỗi cần thiết | Chỉ thêm chức năng khi phù hợp hạn nộp |
| 28/12 | Kiểm tra bản đóng gói trên môi trường sạch | Dependencies, dữ liệu demo và hướng dẫn đầy đủ |
| 29/12 | Chốt báo cáo/slide, kiểm tra thông tin sinh viên | Tên file, mẫu và nội dung đúng yêu cầu môn |
| 30/12 | Sao lưu, kiểm tra GitHub, sẵn sàng nộp | Bản cuối truy cập được; không chứa mật khẩu/dữ liệu riêng |

Ngày 31/12 là mốc nộp tạm tính. Khi có ngày chính thức thì điều chỉnh các mốc cuối. Mỗi buổi làm việc sẽ cập nhật kết quả kiểm chứng và GitHub sau khi kiểm tra, không tự động chạy hoặc push hàng ngày ngoài phiên làm việc.
