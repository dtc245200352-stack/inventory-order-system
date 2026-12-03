# Kịch bản demo Đề tài 13

1. Chạy `python3 scripts/run.py`; mở http://localhost:5180.
2. Giới thiệu hai service, hai database riêng và file protobuf. Order Service không tham chiếu project Inventory.Service.
3. Tạo một sản phẩm mới, tồn 5, giá 10.000 VNĐ. Điều chỉnh nhập thêm 2, quan sát tồn thành 7.
4. Thêm 2 sản phẩm vào phiếu, nhập tên khách, bấm tạo đơn. Xem trạng thái Accepted và tổng tiền 20.000 VNĐ. Quay lại sản phẩm: tồn còn 5.
5. Đặt 6 sản phẩm khi tồn chỉ còn 5. Xem Rejected, lý do không đủ hàng; tồn vẫn là 5.
6. Tạo đơn nhiều dòng có một sản phẩm hết hàng. Xác nhận không sản phẩm nào bị trừ.
7. Mở chi tiết đơn, giải thích trạng thái và giá được chốt tại thời điểm xử lý. Trong danh sách đơn, tìm tên khách/mã đơn, lọc Accepted/Rejected rồi xóa lọc.
8. Tại sản phẩm, bấm Lịch sử: đối chiếu tồn ban đầu, nhập thêm và trừ theo đơn. Bấm mã đơn trên dòng trừ kho để mở chi tiết.
9. Chạy `python3 scripts/test_integration.py` để trình bày kiểm chứng đồng thời, retry và khởi động lại. Script dùng dữ liệu tạm độc lập, không thay đổi kho demo.

## Các điểm cần hiểu khi bảo vệ

- REST phục vụ trình duyệt; gRPC phục vụ giao tiếp Order → Inventory bằng protobuf qua HTTP/2.
- CheckStock chỉ là ảnh chụp tại thời điểm kiểm tra. Transaction DeductStock mới quyết định có đủ hàng và trừ hay không, tránh hai đơn cùng mua lượng tồn cuối.
- Order được lưu Pending trước khi gọi Inventory. Nếu mạng lỗi, hệ thống chưa thể kết luận kho đã trừ hay chưa, nên giữ Pending rồi thử lại.
- Inventory lưu kết quả theo OrderId cùng transaction trừ kho. Khi retry, trả lại kết quả cũ thay vì trừ lần nữa.
- Không có transaction xuyên hai database. Hai service hội tụ kết quả qua retry và biên nhận; lỗi nghiệp vụ thiếu hàng khác lỗi kết nối.
- Không dùng RabbitMQ/SignalR cho đề này. Giao diện đọc lại dữ liệu định kỳ 5 giây.
- Đây là lựa chọn trừ kho ngay khi chấp nhận. Nếu chuyển sang giữ hàng có thời hạn, cần thêm vòng đời giữ/xác nhận/giải phóng tồn và kiểm thử riêng.
