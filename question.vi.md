[English version](question.md)

# Những câu hỏi tôi sẽ hỏi trước khi làm bản thật

Mỗi câu hỏi ghi kèm cách lời giải hiện tại đang xử lý cho đến khi có câu trả lời (chi tiết trong [assumption.vi.md](assumption.vi.md)).

## Phạm vi & người dùng

1. Ai sẽ chạy chương trình và chạy thế nào: lập trình viên dùng dòng lệnh, một job chạy định kỳ, hay một web/API endpoint?

   Hiện tại: một trang web chạy trên máy (một ô nhập URL), do một server nhỏ trên chính máy người dùng phục vụ.

2. Chỉ Wikipedia, hay bất kỳ trang web nào có bảng HTML?

   Hiện tại: chỉ URL bài viết Wikipedia.

3. Chỉ Wikipedia tiếng Anh? Các ngôn ngữ khác viết số khác (`1,46` trong tiếng Đức/Pháp).

   Hiện tại: chấp nhận mọi ngôn ngữ, nhưng đọc số theo kiểu tiếng Anh.

## Chọn bảng và cột

4. Khi trang có nhiều bảng, cần bảng nào: bảng đầu tiên, bảng lớn nhất, hay luôn để người dùng chọn? Trên trang mẫu, bảng đầu tiên trong HTML là bảng *indoor*, không phải bảng trong ảnh chụp của đề bài.

   Hiện tại: người dùng luôn tự chọn trong danh sách bảng (vẽ luôn nếu chỉ có một bảng vẽ được).

5. Khi bảng có nhiều cột số, vẽ cột đầu tiên, vẽ tất cả, hay để người dùng chọn?

   Hiện tại: mọi cột số hiện thành nút bấm; cột đầu tiên không chỉ dùng để đánh số dòng được vẽ trước.

6. Cột năm hoặc cột hạng có được tính là "cột số" theo yêu cầu này không?

   Hiện tại: chỉ dùng khi không còn lựa chọn nào khác.

7. "Số" cần chặt chẽ đến mức nào? Một cột có vài giá trị thiếu hoặc có ghi chú có còn là cột số không?

   Hiện tại: ít nhất 80% ô không trống là số và có ít nhất 2 giá trị.

8. Ô có hai đơn vị (`1.46 m (4 ft 9 in)`): nên vẽ đơn vị nào? Nếu một cột dùng lẫn nhiều đơn vị thì có cần quy đổi không?

   Hiện tại: lấy con số đầu tiên; giá trị dùng đơn vị thứ hai bị bỏ qua, không quy đổi.

## Biểu đồ

9. Trục X nên là gì: thứ tự dòng, hay một cột khác như cột Ngày? Có nên đặt ngày trên thang thời gian thật (khoảng cách mười năm rộng hơn khoảng cách một tháng) không?

   Hiện tại: thứ tự dòng, mỗi dòng ghi ngày (khi các ngày theo thứ tự) hoặc tên của nó; ngày được hiển thị nguyên văn, không chuyển đổi.

10. Loại biểu đồ nào: đường, cột, hay điểm? Trục Y có cần bắt đầu từ 0 không? Một bảng xếp hạng (dân số, doanh thu) sẽ dễ đọc hơn dưới dạng cột ghi tên quốc gia, bắt đầu từ 0.

    Hiện tại: chỉ biểu đồ đường, trục Y co theo dữ liệu.

11. Có nên vẽ dòng tổng như "World" cùng với các quốc gia không?

    Hiện tại: không, khi Wikipedia đánh dấu dòng đó và giá trị của nó bằng tổng các dòng còn lại (±10 %). Dòng tổng không được đánh dấu thì vẫn được vẽ.

12. Có yêu cầu gì về kích thước, màu sắc hoặc nhận diện thương hiệu cho ảnh không?

    Hiện tại: ảnh cố định 900 × 540, nền trắng, một đường màu xanh, font Arial; không có nhận diện thương hiệu.

## Đầu ra & lỗi

13. SVG có được chấp nhận không, hay bắt buộc phải là ảnh raster (PNG/JPEG)? PNG sẽ là lý do hợp lý để thêm một thư viện (hoặc headless browser), điều tôi đã chủ động tránh vì tự chọn không dùng thư viện ngoài.

    Hiện tại: chỉ SVG.

14. File nên được lưu ở đâu, và xử lý thế nào nếu file đã tồn tại?

    Hiện tại: biểu đồ hiện trên trang; nút *Download SVG* lưu file vào thư mục tải về của trình duyệt, đặt tên theo bài viết và bảng.

15. Khi không có gì để vẽ thì nên làm gì: hiện một dòng thông báo trên trang, hay tạo một ảnh ghi "không có dữ liệu"?

    Hiện tại: một dòng thông báo trên trang; bảng không có cột số vẫn được liệt kê nhưng bị làm mờ, kèm lý do.

16. Khối lượng dự kiến: từng trang một, hay hàng loạt URL? Điều này quyết định có cần thử lại, giới hạn tốc độ và cache hay không (Wikipedia giới hạn lưu lượng tự động).

    Hiện tại: mỗi lần *Find tables* tải một bài viết, chỉ một lần, timeout 15 giây; không thử lại, không giới hạn tốc độ, không cache.
