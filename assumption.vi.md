[English version](assumption.md)

# Các giả định

Đề bài để ngỏ nhiều chi tiết. Dưới đây là các quyết định tôi đã đưa ra, kèm lý do cho từng quyết định. Các câu hỏi tôi sẽ hỏi để xác nhận lại nằm trong [question.vi.md](question.vi.md).

## 1. Đầu vào

- Chương trình là **một trang web chạy trên máy**. Người dùng mở trang trong trình duyệt, dán **một URL** vào ô nhập duy nhất và bấm *Find tables*. Người chỉ cần một biểu đồ thì không nên phải dùng terminal; một ô nhập và một nút là đủ cho đầu vào mà đề bài cần.
- Chỉ chấp nhận **URL bài viết Wikipedia**: `http(s)://<ngôn-ngữ>.wikipedia.org/wiki/<Tiêu-đề>` (mọi ngôn ngữ, kể cả bản mobile `.m.`). Đề bài nói "một trang Wikipedia"; các trang khác không có chung cấu trúc bảng, nên từ chối sớm sẽ cho lỗi rõ ràng thay vì vẽ ra biểu đồ sai.
- Các URL dạng `/w/index.php?title=…` và các trang sửa, lịch sử, so sánh phiên bản (`?action=edit`, `?action=history`, `?diff=…`) bị từ chối với lỗi "không phải URL bài viết": các trang này hiện trình soạn thảo hoặc danh sách thay đổi, không phải các bảng của bài viết.
- Trang Wikipedia được tải bởi server cục bộ của chương trình, không phải bởi trình duyệt, mỗi lần bấm *Find tables* một lần, timeout 15 giây, kèm `User-Agent` định danh (theo chính sách của Wikipedia cho client tự động). Không thử lại, không cache. Trang web trong trình duyệt không được đọc HTML của trang khác (wikipedia.org không gửi header CORS cho trang bài viết), và để việc tải và đọc bảng ở Node thì mọi quy tắc nằm một chỗ, được cùng bộ test bảo vệ.
- Các lỗi người dùng tự sửa được (URL sai, trang không tồn tại, không có bảng) hiện thành **một dòng dễ hiểu ngay dưới ô nhập**; trang vẫn dùng tiếp được với URL khác.

## 2. Chọn bảng nào

- "Bảng" nghĩa là **bảng dữ liệu**, tức là `<table class="wikitable">`. Infobox, navbox, hộp thông báo và bảng dàn trang bị bỏ qua. Đó là class Wikipedia dùng cho bảng dữ liệu, kể cả bảng mẫu trong đề bài.
- Sau khi bấm *Find tables*, **mọi bảng dữ liệu được liệt kê** theo thứ tự trên trang, kèm **tên** và số dòng. Tên là caption của bảng; nếu không có thì là tiêu đề của mục chứa bảng (trên trang mẫu: *Indoor*, *Outdoor*); nếu vẫn không có thì là "Table N". Trang không tự quyết thay người dùng: trên trang mẫu, bảng "indoor" nhỏ đứng trước bảng chính, và chỉ người đọc mới biết họ muốn bảng nào.
- **Người dùng bấm vào tên bảng để vẽ.** Biểu đồ hiện ngay bên dưới danh sách, trên cùng trang; bấm tên khác thì biểu đồ được thay. Trang chỉ có đúng một bảng vẽ được thì vẽ luôn (không có gì để chọn).
- Bảng không có cột số vẫn được liệt kê nhưng bị làm mờ, kèm lý do ("không có cột số"), để người dùng biết chương trình đã thấy bảng đó và vì sao không vẽ được.
- Các dòng đầu chỉ gồm ô `<th>` là header. Header nhiều dòng được ghép lại (`Height` + `m` → `Height m`). Các dòng chỉ có `<th>` nằm giữa bảng (dòng phân đoạn như "1990s") bị bỏ qua. Ô header trải hết chiều ngang bảng là thanh tiêu đề (`vte List of chemical elements`) và không được ghép vào tên cột.
- Ô gộp `rowspan`/`colspan` được chép vào mọi vị trí nó chiếm, để giá trị luôn nằm đúng cột. Bảng lồng bên trong một ô bị loại bỏ.

## 3. Thế nào là cột "số"

- Một ô là số khi, sau khi bỏ chú thích (`[1]`) và phần trong ngoặc (`(4 ft 9 in)`), nó chỉ còn **một con số, có thể kèm đơn vị ngắn hoặc ký hiệu tiền tệ**: `1.46 m`, `12,345`, `−3.5`, `45%`, `$1,200`. Đơn vị viết đủ chữ được đọc như dạng viết tắt: `8,849 metres` = `8,849 m` (metres, feet, miles, seconds, kilograms, …). Mọi chữ khác đứng sau con số biến ô đó thành tên, không phải giá trị (`2 Fast 2 Furious`, `432 Park Avenue`).
- Văn bản chỉ *bắt đầu* bằng số thì không phải số: `20 May 1922`, `1990–1995`, `4 ft 9 in`. Nếu không, cột Ngày sẽ bị vẽ thành số ngày trong tháng.
- Giá trị được vẽ là con số đầu tiên của ô, tức là **đơn vị viết trước** (mét trong trang mẫu).
- Từ chỉ quy mô được nhân vào số: `$900 million`, `12bn`, `5k`. Một chữ cái chỉ là quy mô khi đứng sau ký hiệu tiền tệ (`£5m`); `5 m` vẫn là năm mét; `3.5 M` không được đọc. Bỏ mất quy mô sẽ vẽ giá trị nhỏ đi hàng triệu lần.
- **Mỗi biểu đồ một đơn vị.** Giá trị có đơn vị khác với phần lớn cột (`6 ft` giữa các giá trị mét, `£` giữa các giá trị `$`) bị bỏ qua, không quy đổi. Nếu hai đơn vị phổ biến ngang nhau thì các giá trị có đơn vị đều bị bỏ qua. Một điểm sai tệ hơn một điểm bị thiếu.
- `,` là dấu phân cách hàng nghìn, `.` là dấu thập phân (quy ước của Wikipedia tiếng Anh). Cột có dấu hiệu viết kiểu châu Âu (`3.782.202`) không được đọc.
- Ô được Wikipedia đánh dấu "không áp dụng" (`class="table-na"`, hiện là `—N/a`) được coi là ô trống.
- Một cột là cột số khi **ít nhất 80%** số ô không trống là số và có **ít nhất 2** số (một điểm thì không thành đồ thị). Các ô trống hoặc giữ chỗ (`—`, `-`, `n/a`, `?`, rỗng) được bỏ qua. Bảng thật thường có vài giá trị kiểu "unofficial" hoặc có ghi chú; yêu cầu 100% sẽ loại nhầm các bảng đó.
- Cột gồm các **ô đầu dòng** (`<th scope="row">`) không bao giờ được đưa ra để vẽ, kể cả khi chứa số: nó dùng để gọi tên dòng (một ca sĩ, hay hạng `1` trong danh sách công ty). Nếu là chữ, nó được dùng làm nhãn cho các điểm.
- Khi đã chọn bảng, trang hiện **mọi cột số thành các nút bấm** và vẽ một cột; người dùng bấm cột khác để vẽ lại. Cột được vẽ trước là cột đầu tiên không chỉ dùng để đánh số dòng. Các cột chỉ đánh số dòng gồm:
  - **cột đếm**, nhận ra bằng giá trị chứ không bằng tên cột (`Z`, cột không tên, `Ranks`): số nguyên bắt đầu từ 1, không bao giờ giảm và không bao giờ vượt quá số thứ tự dòng của nó (`1, 2, 2, 4` là hạng có đồng hạng);
  - cột có tên kiểu chỉ mục: `#`, `No.`, `Rank`, `Pos.`, `Year`, `Ref.`.

  Các cột này chỉ được vẽ trước khi bảng không còn cột số nào khác.
- Các dòng không đọc được giá trị sẽ bị **bỏ qua**, và trang hiện số dòng bị bỏ.

### HTML của Wikipedia nói gì về một cột (đã kiểm tra trên 136 bảng wikitable của 15 trang)

Wikipedia không có thuộc tính nào nói "cột này là hạng" hay "cột này là số đo", nên các quy tắc trên đọc giá trị. Từng dấu hiệu có trong HTML đã được kiểm tra:

- **Có dùng**: `<th scope="row">` (700 ô) đánh dấu ô gọi tên dòng; `class="table-na"` (117 ô) đánh dấu ô "không áp dụng".
- **Không dùng**, vì sẽ gây hiểu nhầm: `data-sort-type="number"` trên header (84 ô) hiếm gặp và cũng gắn cho cột hạng (cột hạng không tên của danh sách tòa nhà cao nhất có thuộc tính này), nên "sắp xếp như số" không có nghĩa là "đáng vẽ"; `text-align:right` (khoảng 1.900 ô) được dùng không đều, kể cả trong cùng một cột; `data-sort-value` (354 ô) là khóa sắp xếp, không phải giá trị (`s-block` được sắp như `1001`, một ngọn núi như `Everest, Mount`).
- **Dùng kèm với giá trị**: các class của dòng `static-row-numbers-norank` (không được đánh số cùng các dòng khác), `static-row-header`, `sortbottom`, `sorttop` (đứng yên khi sắp xếp). Chúng đánh dấu dòng tổng (`World`) nhưng cũng đánh dấu thành viên không xếp hạng (`Taiwan` và 41 vùng lãnh thổ khác ở trang dân số), nên nếu chỉ dựa vào chúng sẽ xóa mất dữ liệu thật. Xem mục "Dòng tổng" bên dưới.
- Trong bảng có `class="static-row-numbers"`, số thứ tự do CSS vẽ ra và không nằm trong HTML, nên không có cột hạng nào cần tránh.

### Dòng tổng

- Một dòng là **dòng tổng**, và không được vẽ, khi cả hai điều sau cùng đúng: Wikipedia để dòng đó đứng ngoài thứ tự của bảng (một trong các class ở trên), **và** giá trị của nó trong cột được vẽ bằng tổng các dòng còn lại, sai lệch trong khoảng 10 %. "World" không phải một quốc gia ngang hàng với India: vẽ chung thì con số 8,2 tỷ của nó kéo trục Y lên 10B và đè dẹt mọi quốc gia xuống đáy. Phải có cả hai dấu hiệu. Chỉ dùng class thì cũng xóa luôn Taiwan và 41 vùng lãnh thổ khác (dữ liệu thật). Chỉ dùng phép cộng thì có thể nhầm với bảng có hai dòng bằng nhau. Đo trên trang thật: World bằng 1,02 lần tổng các dòng còn lại (1,04 lần ở cột "% of world", vì số liệu lấy ở các ngày khác nhau), Taiwan bằng 0,003 lần, nên biên 10 % cách xa cả hai.
- Dòng tổng mà Wikipedia không đánh dấu thì vẫn được vẽ như mọi dòng khác.

## 4. Biểu đồ

- **Biểu đồ đường** của các giá trị trong cột số được chọn (trục Y), **theo thứ tự của bảng** (trục X): mỗi dòng của bảng là một bước. Dòng không có giá trị để lại khoảng trống trên đường vẽ, nên các điểm sau nó vẫn giữ đúng dòng của mình. Đề bài yêu cầu vẽ "the values in the numeric column" và không nói gì về trục X. Thứ tự bảng là lựa chọn không thêm gì vào dữ liệu: không có cột thứ hai nào bị chuyển thành số.
- **Trục X ghi tên các dòng** thay vì đánh số, bằng chữ trong ô, giữ nguyên như trên bảng:
  - ghi **ngày** của mỗi dòng khi bảng có cột ngày và các ngày không bao giờ lùi về trước (một diễn biến, như trang mẫu: *20 May 1922 … 7 July 2024*). Tên trục: "Date";
  - nếu không thì ghi **tên** của mỗi dòng (cột ô đầu dòng, nếu không có thì cột chữ đầu tiên: quốc gia, tòa nhà, vận động viên). Tên trục: "Country";
  - nếu vẫn không có thì ghi số dòng. Tên trục: "Row".

  "Dòng 1, 5, 9…" không cho người xem biết gì. Cột ngày được nhận ra nhờ năm (1000–2099) xuất hiện trong ít nhất 80 % số ô. Cột đó phải theo thứ tự thời gian, nên bảng xếp hạng chỉ tình cờ có cột "Năm xây" vẫn ghi tên. Ngày **không bao giờ được chuyển thành thời gian**: khoảng cách vẫn là một bước mỗi dòng, nên một ngày lạ hoặc mơ hồ (*03/04/1922*, *c. 1950*) không thể đặt điểm sai chỗ. Trục thời gian thật được ghi vào câu hỏi mở.
- Khoảng mười nhãn được ghi dưới trục, luôn có dòng đầu và dòng cuối; nhãn dài bị cắt bằng "…". Tooltip của mỗi điểm có nhãn của dòng, ngày (khi ngày cho thêm thông tin) và giá trị chính xác.
- Tiêu đề = caption của bảng, hoặc tiêu đề bài viết nếu bảng không có caption. Nhãn trục Y = tên cột.
- Trục Y chia theo bước tròn (1, 2, 5 × 10<sup>n</sup>) và không bắt đầu từ 0, để thay đổi nhỏ vẫn thấy rõ. Số lớn được viết gọn mà không bị làm tròn (*8B*, *1.25M*, *250,000*).
- Chỉ vẽ loại biểu đồ này. Biểu đồ cột, phân tán (scatter) và histogram đã được cân nhắc và bỏ: đề bài yêu cầu giá trị của **một** cột, trong khi scatter cần hai cột, histogram vẽ số lần xuất hiện thay vì chính giá trị.
- **Không vẽ biểu đồ tròn, kể cả với cột phần trăm.** Biểu đồ tròn vẽ mỗi giá trị như một phần của cùng một tổng, nên chỉ đúng khi các dòng là các phần của cùng một tổng, không chồng lên nhau và cộng lại đủ 100 %. Dấu "%" không đảm bảo điều nào trong số đó:
  - cột "% of world" ở trang dân số: tính cả dòng World (100 %) thì cột cộng lại khoảng 200 %; bỏ World thì còn 239 lát, không đọc được;
  - tỷ lệ của từng dòng (thất nghiệp, biết chữ, batting %, dân số đô thị): mỗi % là của một tổng khác nhau, 195 quốc gia khoảng 60 % cộng lại khoảng 11.700 %;
  - tăng trưởng, lạm phát, thay đổi theo %: có giá trị âm, không phải tỷ trọng;
  - bảng top 10 (thị phần): chưa đủ 100 %, thiếu phần "khác", nên lát nào cũng bị vẽ to hơn thực tế;
  - nhóm chồng lên nhau (tôn giáo, ngôn ngữ sử dụng): hơn 100 %;
  - phần trăm theo thời gian (một diễn biến): là chuỗi thời gian, không phải các phần của một tổng.

  Đề bài yêu cầu vẽ "the values in the numeric column". Biểu đồ tròn lại vẽ tỷ trọng của chúng trong tổng, một phép biến đổi chỉ đúng với số ít bảng qua được mọi điều kiện trên (tổng ≈ 100 %, không có số âm, không có dòng 100 %, ít dòng). Biểu đồ đường thì luôn vẽ đúng chính các giá trị.

## 5. Đầu ra

- Định dạng ảnh là **SVG**. Đây là định dạng ảnh chuẩn, trình duyệt nào cũng mở được, và có thể ghi ra dưới dạng văn bản thuần, nên không cần thư viện đồ họa (tôi tự chọn không dùng thư viện ngoài, dù đề bài cho phép). PNG sẽ cần bộ raster hóa và bộ mã hóa PNG.
- Biểu đồ hiện **ngay trên trang, bên dưới danh sách bảng**, và nút *Download SVG* lưu nó thành file ảnh đặt tên theo bài viết và bảng (ví dụ `Women's high jump world record progression - Outdoor.svg`). Đầu ra của đề bài là một file ảnh; nút này cho đúng file đó, sau khi người dùng đã xem trước biểu đồ.

## 6. Công nghệ

- TypeScript được **Node.js ≥ 22.18** chạy trực tiếp (tính năng type stripping có sẵn): không cần `tsc`, không cần `npm install`, **không có dependency nào**. Chỉ dùng các thành phần có sẵn: `fetch`, `node:http`, `node:test`, `node:fs`.
- `npm start` chạy một server nhỏ, người dùng mở `http://127.0.0.1:3000` trong trình duyệt (đổi cổng bằng `PORT=3001 npm start`). Server chỉ lắng nghe trên chính máy này (`127.0.0.1`) và chỉ tải trang `*.wikipedia.org`. Đây là công cụ cho một người trên máy của họ, không phải dịch vụ web công khai; một server tải bất kỳ URL nào được đưa vào có thể bị lợi dụng để truy cập máy khác.
- Bản thân trang là **một file HTML với một ít JavaScript thuần**: không framework, không bước build. Trang hỏi server danh sách bảng, rồi hỏi SVG của bảng được chọn, và chèn SVG đó vào trang.
- HTML được đọc bằng biểu thức chính quy (regex) thay vì DOM parser. Cách này chấp nhận được chỉ vì Wikipedia trả về HTML được sinh tự động và đúng cấu trúc; đây không phải parser HTML tổng quát.
- Không có giao diện dòng lệnh: trang web là cách dùng duy nhất.
