# Kế hoạch Đề tài 13 — Quản lý tồn kho đa dịch vụ

Cập nhật **03/12/2026**. Dự án mới bắt đầu **02/12/2026**. Người thực hiện cho biết còn **khoảng 4 tuần** tính từ 03/12; vì vậy lấy **31/12/2026 làm mốc nộp dự kiến**, chưa phải ngày chính thức của giảng viên.

Mục tiêu nội bộ: **16/12 có bản đủ để nộp** gồm code, hướng dẫn chạy, báo cáo và slide. Từ 17–30/12 dành cho góp ý, sửa lỗi và luyện bảo vệ. Nếu xác nhận hạn nộp sớm hơn thì điều chỉnh ngay.

## Đang ở đâu?

- 02/12: có bản nền thực hiện 8 nhóm chức năng bắt buộc, giao diện tiếng Việt, hai service và hai database riêng; 24 kiểm tra tích hợp đạt.
- 03/12: thêm tìm kiếm/lọc/phân trang đơn trên server, xem lịch sử nhập/trừ kho qua gRPC và liên kết tới đơn liên quan; **37/37 kiểm tra tích hợp đạt**; kiểm tra giao diện bằng thao tác thực tế.
- Các mốc “ngày 1–10” trong ước lượng ban đầu là phần việc dự kiến, không phải số ngày đã trôi qua. Bản nền đã làm sớm nhiều phần việc đó; chưa đồng nghĩa đồ án và tài liệu đã hoàn thiện.
- Chưa xong: báo cáo, slide, xác nhận rubric/công nghệ bắt buộc, kiểm tra cài mới và hoàn thiện trải nghiệm sử dụng. Chưa có đăng nhập hay triển khai Internet.

## Phạm vi bắt buộc từ ảnh đề bài

1. Quản lý sản phẩm và tồn kho.
2. Tạo đơn từ client.
3. Order Service gọi Inventory Service qua gRPC để kiểm tra tồn.
4. Giữ hoặc trừ hàng khi chấp nhận: hệ thống chọn **trừ hàng**.
5. Từ chối đơn khi không đủ hàng.
6. Tra cứu trạng thái đơn.
7. Tra cứu số lượng tồn hiện tại.
8. Dữ liệu tách theo service; Order Service không đọc Inventory DB.

REST tối thiểu: `POST /orders`, `GET /orders/{id}`, `GET /products`. gRPC tối thiểu: `CheckStock`, `DeductStock`.

Thiết kế hiện tại: C#/.NET, gRPC, hai file SQLite riêng. Idempotency-Key, biên nhận trừ kho, transaction và retry Pending là các bổ sung để luồng ổn định. Nếu môn học bắt buộc SQL Server/PostgreSQL hoặc đăng nhập, cần xác nhận sớm, trước khi chốt báo cáo.

## Lịch từng ngày

Những ngày phía trước là kế hoạch, **không phải tác vụ đã hoàn thành hoặc tác vụ tự động được lên lịch**. Phần việc nào làm sớm sẽ ghi nhận đúng ngày thực tế.

| Ngày | Công việc chính | Kết quả cần có |
| --- | --- | --- |
| 02/12 | Dựng bản nền Order–Inventory, gRPC, client, kiểm thử | **Đã làm:** chạy được luồng chính, 24 kiểm tra đạt |
| 03/12 | Tìm/lọc/phân trang đơn, lịch sử kho, chỉnh lịch | **Đã làm:** 37 kiểm tra đạt; UI tra cứu/lịch sử hoạt động |
| 04/12 | Rà biểu mẫu, giỏ hàng, lỗi mạng và giao diện nhỏ | Danh sách lỗi được sửa; dữ liệu nhập không bị mất khi làm mới |
| 05/12 | Đối chiếu rubric; khóa phạm vi và công nghệ | Bảng yêu cầu ↔ màn hình/API/kiểm thử; xác định rõ hạng mục tùy chọn |
| 06/12 | Kiểm tra tải code mới và cài chạy từ đầu | Hướng dẫn README được kiểm chứng ở thư mục sạch |
| 07/12 | Viết báo cáo: lý do chọn đề tài, mục tiêu, phạm vi | Bản nháp phần mở đầu và phân tích yêu cầu |
| 08/12 | Viết kiến trúc, dữ liệu, hợp đồng gRPC | Sơ đồ thành phần, dữ liệu, trình tự tạo đơn |
| 09/12 | Viết phần hiện thực và chụp minh họa | Mô tả đúng màn hình, endpoint và code đang có |
| 10/12 | Viết phần kiểm thử, đánh giá, hạn chế | Bảng ca kiểm thử và kết quả thực tế, không ghi tính năng chưa làm |
| 11/12 | Hoàn thiện báo cáo và cách trình bày | Bản báo cáo đầy đủ theo mẫu môn học nếu có |
| 12/12 | Làm slide thuyết trình | Slide ngắn, có kiến trúc, luồng demo và kết quả |
| 13/12 | Chuẩn bị kịch bản demo và câu hỏi bảo vệ | Demo 5–7 phút; giải thích được gRPC, transaction, retry |
| 14/12 | Chạy tổng duyệt đầu cuối | Đối chiếu ứng dụng, báo cáo, slide; ghi lỗi cần sửa |
| 15/12 | Sửa lỗi tổng duyệt, đóng gói | Code/tag phiên bản, tài liệu và dữ liệu demo nhất quán |
| 16/12 | Chốt bản đủ để nộp | Bộ code + báo cáo + slide + hướng dẫn chạy đã kiểm tra |
| 17/12 | Đọc lại báo cáo và tự trình bày kiến trúc | Liệt kê chỗ còn chưa hiểu để giải thích lại |
| 18/12 | Luyện giải thích protobuf và gRPC | Phân biệt REST phía client và gRPC giữa service |
| 19/12 | Luyện tình huống thiếu hàng và đồng thời | Giải thích vì sao kiểm tra tồn chưa đủ để tránh bán vượt tồn |
| 20/12 | Luyện tình huống mất phản hồi và retry | Giải thích Pending và biên nhận chống trừ lặp |
| 21/12 | Ghi nhận góp ý giảng viên/nhóm nếu có | Danh sách sửa có mức ưu tiên và phạm vi rõ |
| 22/12 | Sửa góp ý về nghiệp vụ/kiến trúc | Code và kiểm thử tương ứng, nếu có thay đổi |
| 23/12 | Sửa góp ý về báo cáo/slide | Nội dung khớp với phiên bản code mới |
| 24/12 | Kiểm tra lại các phần vừa thay đổi | Bằng chứng kiểm thử cho thay đổi, không chạy lặp vô ích |
| 25/12 | Tập demo có bấm giờ | Trình bày đủ luồng chấp nhận, từ chối, lịch sử |
| 26/12 | Chuẩn bị phương án demo dự phòng | Hướng dẫn chạy offline sau khi đã tải dependencies; video nếu cần |
| 27/12 | Rà gói nộp và thông tin sinh viên/nhóm | Đúng tên file, mẫu, định dạng theo yêu cầu môn |
| 28/12 | Đóng băng tính năng | Chỉ sửa lỗi ảnh hưởng chạy demo hoặc tính đúng đắn |
| 29/12 | Kiểm tra bản sao lưu và gói nộp cuối | Khôi phục được code/tài liệu, không chứa dữ liệu riêng tư |
| 30/12 | Sẵn sàng nộp theo lịch chính thức | Mở thử file, kiểm tra đường dẫn GitHub và hướng dẫn |
| 31/12 | Mốc nộp tạm tính | Nộp theo ngày/giờ thật do giảng viên công bố |

## Cách theo dõi mỗi buổi

1. Chọn phần việc tiếp theo còn thiếu; không làm lại chức năng đã đạt chỉ để khớp số ngày.
2. Sau thay đổi code: build và kiểm thử liên quan, ghi bằng chứng vào `verification.md`.
3. Sau khi kiểm tra đạt: commit/push vào repository hiện tại. Không tạo commit giả theo ngày, không trộn dự án cũ.
4. Dành khoảng 30 phút tự chạy demo và giải thích phần vừa làm để chuẩn bị bảo vệ.
5. Lịch này không tự kích hoạt chạy hoặc đẩy GitHub mỗi ngày; cập nhật diễn ra trong các buổi làm việc được yêu cầu.
