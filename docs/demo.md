# Kịch bản demo Đề tài 13

1. Build solution, chạy `python3 scripts/run.py`; mở http://localhost:5180. Đăng nhập `admin` bằng mật khẩu khóa `Admin` trong `data/demo-accounts.json` trên máy. Không đưa file mật khẩu vào bài nộp công khai.
2. Giới thiệu hai service, hai database riêng và file protobuf. Order Service không tham chiếu project Inventory.Service.
3. Tạo một sản phẩm mới, tồn 5, giá 10.000 VNĐ. Điều chỉnh nhập thêm 2, quan sát tồn thành 7.
4. Thêm 2 sản phẩm vào phiếu, nhập tên khách, tải lại trang để thấy giỏ nháp còn nguyên; bấm Kiểm tra đơn hàng rồi Xác nhận tạo đơn. Xem trạng thái Accepted và tổng tiền 20.000 VNĐ. Quay lại sản phẩm: tồn còn 5.
5. Đặt 6 sản phẩm khi tồn chỉ còn 5. Xem Rejected, lý do không đủ hàng; tồn vẫn là 5.
6. Tạo đơn nhiều dòng có một sản phẩm hết hàng. Xác nhận không sản phẩm nào bị trừ.
7. Mở chi tiết đơn, giải thích trạng thái và giá được chốt tại thời điểm xử lý. Trong danh sách đơn, tìm tên khách/mã đơn, lọc Accepted/Rejected rồi xóa lọc.
8. Tại sản phẩm, bấm Lịch sử: đối chiếu tồn ban đầu, nhập thêm và trừ theo đơn. Bấm mã đơn trên dòng trừ kho để mở chi tiết.
9. Sửa tên/giá sản phẩm rồi mở lại đơn cũ: tên/giá trên đơn vẫn giữ nguyên. Ngừng bán sản phẩm: không thêm vào giỏ mới; mở bán lại để tiếp tục demo.
10. Đăng xuất rồi vào `sales`: được tạo đơn nhưng không có nút sửa danh mục/điều chỉnh kho. Vào `warehouse`: được điều chỉnh kho, không tạo đơn. API cũng kiểm tra các quyền này.
11. Chạy `python3 scripts/test_integration.py` để trình bày kiểm chứng đồng thời, retry và khởi động lại. Script dùng dữ liệu tạm độc lập, không thay đổi kho demo.

## Các điểm cần hiểu khi bảo vệ

- REST phục vụ trình duyệt; gRPC phục vụ giao tiếp Order → Inventory bằng protobuf qua HTTP/2.
- CheckStock chỉ là ảnh chụp tại thời điểm kiểm tra. Transaction DeductStock mới quyết định có đủ hàng và trừ hay không, tránh hai đơn cùng mua lượng tồn cuối.
- Order được lưu Pending trước khi gọi Inventory. Nếu mạng lỗi, hệ thống chưa thể kết luận kho đã trừ hay chưa, nên giữ Pending rồi thử lại.
- Inventory lưu kết quả theo OrderId cùng transaction trừ kho. Khi retry, trả lại kết quả cũ thay vì trừ lần nữa.
- Không có transaction xuyên hai database. Hai service hội tụ kết quả qua retry và biên nhận; lỗi nghiệp vụ thiếu hàng khác lỗi kết nối.
- Không dùng RabbitMQ/SignalR cho đề này. Giao diện đọc lại dữ liệu định kỳ 5 giây.
- Đây là lựa chọn trừ kho ngay khi chấp nhận. Nếu chuyển sang giữ hàng có thời hạn, cần thêm vòng đời giữ/xác nhận/giải phóng tồn và kiểm thử riêng.

Các ca kiểm tra trong script phải được chạy sau build; kết quả thực tế gần nhất ở [verification.md](verification.md). Mật khẩu được tạo riêng trên mỗi máy; không có mật khẩu chung cố định trong repository.
