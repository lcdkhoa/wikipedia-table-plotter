[English version](docs.md)

# Wikipedia table plotter – cách hoạt động

Một **trang web nhỏ chạy trên chính máy của bạn**: dán địa chỉ một bài viết Wikipedia, trang liệt kê các bảng của bài viết, bạn bấm một bảng và biểu đồ đường của một cột số hiện ngay bên dưới, dưới dạng **ảnh SVG** có thể tải về. Viết bằng TypeScript, **không có dependency nào**. Xem thêm [các giả định](assumption.vi.md) và [các câu hỏi mở](question.vi.md).

## 1. Cách chạy

### Yêu cầu

**Node.js 22.18 trở lên** (tải tại [nodejs.org](https://nodejs.org); kiểm tra bằng `node --version`). Node chạy trực tiếp file `.ts`, nên không cần cài hay build gì: không `npm install`, không bước biên dịch.

### Mở trang

```bash
cd bai-lam
npm start
# -> Open http://127.0.0.1:3000 in your browser. Press Ctrl+C to stop.
```

Mở `http://127.0.0.1:3000`, dán địa chỉ bài viết và bấm *Find tables*. Bấm tên một bảng để vẽ, bấm nút của cột khác để vẽ cột đó, và bấm *Download SVG* để lưu ảnh. Nếu cổng 3000 đang bận: `PORT=3001 npm start` (PowerShell: `$env:PORT=3001; npm start`).

### Chạy test

```bash
cd bai-lam
npm test        # chạy test/**/*.test.ts bằng test runner có sẵn của Node (không cần mạng)
```

## 2. Luồng xử lý

```text
Trình duyệt (public/index.html + app.js)        Server (src/, Node)
────────────────────────────────────────        ───────────────────
[ URL ] [Find tables] ── GET /api/tables?url= ─► server.ts ─► app.ts findTables()
                                                   ├─ wikipedia.ts  parseWikipediaUrl()  từ chối trước khi tải
                                                   ├─ wikipedia.ts  fetchHtml()          lần tải duy nhất
                                                   ├─ html.ts       extractTables()      HTML -> Table[] (có tên)
                                                   └─ series.ts     describeTables()     cột số, cột gợi ý
danh sách bảng  ◄──────── JSON {title, tables[] kèm dữ liệu} ──────┘

bấm một bảng / một cột ── POST /api/chart {title, table, column} ─► app.ts drawChart()
                                                   ├─ kiểm tra yêu cầu (vì nó đến từ trình duyệt)
                                                   ├─ series.ts     buildSeries()        các điểm, số dòng bị bỏ
                                                   │    └─ numeric.ts  readColumn() / isCounterColumn()
                                                   └─ chart.ts      renderLineChart()    chuỗi SVG
biểu đồ dưới danh sách, Download SVG ◄── JSON {svg, columnName, plotted, skipped, fileName}
```

Dữ liệu bảng đi kèm danh sách, nên vẽ bảng hay cột khác không bao giờ tải lại bài viết. Mọi bước giữa lần tải và SVG đều là hàm thuần. Hàm tải có thể được thay khi test, nên cả server được test qua HTTP thật mà không cần mạng.

## 3. Module và hàm

| File | Hàm | Nhiệm vụ |
| --- | --- | --- |
| `public/index.html`, `style.css` | (trang) | Một ô nhập URL có nhãn và nút *Find tables*; danh sách bảng; các nút chọn cột; biểu đồ và nút *Download SVG*. Lỗi được thông báo bằng `role="alert"`, tiến trình bằng `role="status"`. |
| `public/app.js` | (script của trang) | Gọi hai endpoint, dựng danh sách và các nút bằng `textContent` (chữ từ Wikipedia không bao giờ được chèn dưới dạng HTML), đọc SVG bằng `DOMParser`, lưu file bằng một `Blob`. |
| `src/server.ts` | `createServer(options)` | Server `node:http`: ba file của trang, `GET /api/tables`, `POST /api/chart`. |
| `src/server.ts` | xử lý lỗi | `UserError` → 400 kèm thông báo một dòng cho trang; lỗi khác → 500, stack trace chỉ in ra terminal. |
| `src/main.ts` | (điểm khởi động) | `npm start`: chỉ lắng nghe trên `127.0.0.1` (cổng 3000 hoặc `PORT`); giải thích khi cổng đang bận. |
| `src/app.ts` | `findTables(url, download)` | URL → tải trang → mọi bảng dữ liệu kèm tên, số dòng, các cột số và cột gợi ý. |
| `src/app.ts` | `drawChart(request)` | Kiểm tra yêu cầu từ trình duyệt, tạo dãy điểm, vẽ SVG, đề xuất tên file an toàn. |
| `src/wikipedia.ts` | `parseWikipediaUrl(input)` | Chỉ chấp nhận `http(s)://*.wikipedia.org/wiki/<Tiêu-đề>`. Từ chối tên miền giả mạo như `wikipedia.org.evil.com` và các trang sửa, lịch sử, so sánh phiên bản (`?action=edit`, `?diff=`). |
| `src/wikipedia.ts` | `titleFromUrl(url)` | Tiêu đề bài viết đã giải mã, dùng làm tiêu đề biểu đồ khi bảng không có caption. |
| `src/wikipedia.ts` | `fetchHtml(url)` | `fetch` có sẵn, timeout 15 giây và User-Agent; chuyển lỗi mạng và lỗi HTTP thành `UserError` dễ đọc. |
| `src/html.ts` | `extractTables(html)` | Tìm mọi `<table>` có class `wikitable`, đặt tên (caption, nếu không có thì tiêu đề mục chứa bảng, nếu vẫn không có thì "Table N") và bỏ bảng rỗng. |
| `src/html.ts` | `parseTable(innerHtml)` | Bỏ bảng lồng, dựng lưới (rowspan/colspan), tách dòng header với dòng dữ liệu, ghép header nhiều dòng nhưng bỏ thanh tiêu đề trải hết bảng, tìm các cột `<th scope="row">`, đọc ô `table-na` là ô trống. |
| `src/html.ts` | `escapeAttributeValues(html)` | Escape `<`/`>` trong giá trị thuộc tính (JSON `data-mw` của Wikipedia) để chúng không kết thúc thẻ quá sớm. |
| `src/html.ts` | `cellText(html)`, `decodeEntities(text)` | Chữ nhìn thấy được của một ô: bỏ `<style>`, chú thích, khóa sắp xếp ẩn, thẻ HTML và ký tự vô hình; giải mã entity. |
| `src/numeric.ts` | `parseCell(text)`, `parseNumber(text)` | Số và đơn vị của một ô, hoặc `null`: "1.46 m (4 ft 9 in)[1]" → 1.46 m, "$900 million" → 9×10⁸, "8,849 metres" → 8849 m, "20 May 1922" → null. |
| `src/numeric.ts` | `readColumn(values)` | Giá trị của một cột trong cùng một đơn vị; đơn vị khác và cột viết kiểu châu Âu cho ra `null`. |
| `src/numeric.ts` | `isNumericColumn(values)` | ≥ 80% ô không trống là số và có ≥ 2 số. |
| `src/numeric.ts` | `isCounterColumn(values)` | 1, 2, 3 … (cho phép đồng hạng): cột chỉ dùng để đếm dòng. |
| `src/numeric.ts` | `isIndexLikeHeader(header)` | Nhận ra header kiểu `#`, `Rank`, `Year`… |
| `src/numeric.ts` | `isDateLikeColumn(values)`, `isChronological(values)` | Cột ngày hoặc năm, và các năm có bao giờ lùi lại không (các dòng có theo thứ tự thời gian không). |
| `src/series.ts` | `describeTables(tables)` | Với mỗi bảng: các cột số (trừ cột ô đầu dòng) và cột được vẽ trước (không phải cột đếm, không phải cột chỉ mục). |
| `src/series.ts` | `buildSeries(table, column, pageTitle)` | Các điểm của cột được chọn kèm số dòng trong bảng và nhãn (cột ô đầu dòng, nếu không có thì cột chữ đầu tiên), trừ các dòng tổng (được Wikipedia đánh dấu và bằng tổng các dòng còn lại); nhãn trục X của mọi dòng (cột ngày theo thứ tự thời gian, nếu không có thì cột nhãn, nếu vẫn không có thì số dòng); đếm số dòng bị bỏ; từ chối cột không vẽ được. |
| `src/chart.ts` | `renderLineChart(series)` | Ghi SVG: tiêu đề, đường lưới, trục kèm nhãn trục X của dãy điểm (viết nghiêng), mỗi đoạn dòng liên tiếp một polyline (có khoảng trống ở dòng không có giá trị), mỗi giá trị một chấm kèm tooltip. |
| `src/chart.ts` | `xTickRows(rowCount)` | Khoảng mười dòng được ghi nhãn dưới trục X, luôn có dòng đầu và dòng cuối, không để hai nhãn đè lên nhau. |
| `src/chart.ts` | `formatAxisNumber(value)` | Nhãn trục Y ngắn mà vẫn giữ đủ chữ số: 8B, 1.25M, 250,000. |
| `src/chart.ts` | `niceTicks(values)` | Chia trục Y theo bước tròn (1, 2, 5 × 10<sup>n</sup>); xử lý được dãy phẳng và dãy âm. |
| `src/chart.ts` | `escapeXml(text)` | Escape tiêu đề/nhãn để chuỗi như `R&D <2020>` không làm hỏng SVG. |
| `src/errors.ts` | `UserError` | Phân biệt lỗi đầu vào dự kiến với bug. |

## 4. Các trường hợp biên đã xử lý

| Trường hợp | Hành vi | Test |
| --- | --- | --- |
| URL sai, không phải http, không phải Wikipedia, tên miền giả mạo, không phải đường dẫn bài viết | Một dòng lỗi dưới ô nhập, trước khi tải | `wikipedia.test.ts`, `app.test.ts` |
| Lỗi mạng, timeout, HTTP 404/500 | Thông báo lỗi dễ đọc | (kiểm tra tay) |
| Trang không có bảng dữ liệu / chỉ có hộp thông báo và navbox | "No data table found" | `html.test.ts`, `app.test.ts` |
| Nhiều bảng, bảng nhỏ đứng trước (trang mẫu) | Liệt kê tất cả theo tên; người dùng chọn | `html.test.ts`, `app.test.ts` |
| Bảng không có caption; heading "Contents" của giao diện; heading kiểu cũ có "[edit]" | Đặt tên theo tiêu đề mục, nếu không có thì "Table N" | `html.test.ts` |
| Bảng không có cột số | Vẫn liệt kê nhưng bị làm mờ, kèm lý do | `series.test.ts` |
| rowspan / colspan, header nhiều dòng, thanh tiêu đề trải hết bảng, dòng phân đoạn, dòng thiếu ô, bảng lồng | Các cột giữ đúng vị trí và đúng tên | `html.test.ts` |
| Chú thích, CSS nội tuyến, khóa sắp xếp ẩn, HTML entity, ký tự vô hình, thuộc tính chứa ">" | Được làm sạch trước khi đọc số | `html.test.ts` |
| Đơn vị (kể cả viết đủ chữ), dấu phân cách hàng nghìn, %, tiền tệ, hai đơn vị "1.46 m (4 ft 9 in)" | Lấy con số đầu tiên | `numeric.test.ts` |
| Quy mô "$900 million", "12bn", "£5m"; trường hợp mơ hồ "3.5 M" | Nhân vào số / không đọc | `numeric.test.ts` |
| Cột trộn đơn vị, số kiểu châu Âu "3.782.202" | Bỏ giá trị khác đơn vị / không đọc cột | `numeric.test.ts`, `series.test.ts` |
| Ngày tháng, khoảng giá trị, đơn vị Anh "4 ft 9 in", tên như "2 Fast 2 Furious" | Không tính là số | `numeric.test.ts` |
| Ô trống / "—" / "n/a" / `table-na`, vài giá trị có ghi chú | Bỏ qua / bỏ dòng | `numeric.test.ts`, `series.test.ts` |
| Cột ô đầu dòng, cột đếm (Z, hạng không tên), cột Rank / Year | Không đưa ra để vẽ / không vẽ trước | `series.test.ts` |
| Cột ngày theo thứ tự thời gian / bảng xếp hạng có cột "Year" / không có cột chữ | Nhãn trục X là ngày / tên / số dòng | `series.test.ts`, `numeric.test.ts` |
| Nhãn dài, nhiều dòng, giá trị rất lớn, danh sách trong một ô ("Mount Everest, Sagarmatha") | Cắt bằng "…" / khoảng mười nhãn / 8B / ngăn bằng dấu phẩy | `chart.test.ts`, `html.test.ts` |
| Dòng tổng ("World") được Wikipedia đánh dấu và bằng tổng các dòng còn lại / vùng lãnh thổ được đánh dấu ("Taiwan") | Không vẽ / vẫn vẽ | `html.test.ts`, `series.test.ts`, `app.test.ts` |
| Dòng bị bỏ qua | Đường vẽ có khoảng trống; các điểm sau giữ đúng số dòng | `series.test.ts`, `chart.test.ts` |
| Chỉ một giá trị, mọi giá trị bằng nhau, giá trị âm | Không có NaN; vẫn có khoảng hiển thị | `chart.test.ts` |
| Ký tự đặc biệt trong tiêu đề | Được escape | `chart.test.ts` |
| Yêu cầu vẽ sai định dạng hoặc chọn cột không phải số | Từ chối kèm lý do | `app.test.ts` |
| Cổng đang bận | Giải thích và chỉ cách đổi cổng | (kiểm tra tay) |

## 5. Cách test (TDD / BDD)

- **Unit test** cho mọi hàm thuần, phần lớn dạng bảng (danh sách đầu vào và kết quả mong đợi), viết trước code theo từng bước nhỏ red → green → refactor. Mọi quy tắc thêm vào cho trang web (tên mục, ô đầu dòng, `table-na`, đơn vị viết đủ chữ, cột đếm, thanh tiêu đề, ký tự vô hình) đều bắt đầu bằng một test đỏ.
- **Test chấp nhận** trong `test/app.test.ts` được viết thành một feature với các scenario (*Given / When / Then*) và chạy server thật qua HTTP trên một cổng trống của máy: mở trang, tìm các bảng của `test/fixtures/high-jump.html` (bản rút gọn của trang thật: heading "Contents", hộp thông báo, tiêu đề mục, bảng nhỏ có caption đứng trước, chú thích, `<style>` nội tuyến, rowspan, navbox), vẽ bảng "Outdoor", kiểm tra bài viết chỉ được tải một lần, và kiểm tra các trường hợp lỗi.
- Test không bao giờ dùng mạng: hàm tải được thay bằng bản giả. Các trang thật được kiểm tra bằng tay qua hai endpoint (trang mẫu: *Outdoor* → 57 giá trị của "Mark"; các danh sách công ty, nguyên tố hóa học, tòa nhà cao nhất, núi cao nhất và GDP đều vẽ trước một cột có ý nghĩa).

## 6. Lựa chọn thiết kế và giới hạn

- **Không có dependency**, do tôi tự chọn (đề bài cho phép dùng framework bất kỳ): chỉ dùng những gì Node.js có sẵn: dùng `fetch`, `node:http`, `node:test` có sẵn; TypeScript được Node chạy bằng type stripping (nên chỉ dùng cú pháp TS "xóa được": không `enum`, import kết thúc bằng `.ts`). Trang là HTML, CSS và JavaScript thuần: không framework, không build.
- **Server tải, trình duyệt hiển thị.** Trang bài viết Wikipedia không gửi header CORS, nên trình duyệt không tự đọc được; và mọi quy tắc đọc bảng nằm ở một chỗ đã được test.
- **Chỉ chạy trên máy.** Server lắng nghe trên `127.0.0.1` và chỉ tải `*.wikipedia.org`, nên máy khác không dùng được và không thể bị lợi dụng để truy cập trang khác.
- **Đọc HTML bằng regex** là đánh đổi lớn nhất. Cách này chạy được vì HTML của Wikipedia được sinh tự động và đúng cấu trúc. Nếu dùng thư viện, tôi sẽ dùng DOM parser (ví dụ `cheerio`/`linkedom`) hoặc Wikipedia REST API, và một thư viện vẽ biểu đồ để xuất PNG.
- **Xuất SVG** thay vì PNG: một định dạng ảnh thật mà không cần bộ raster hóa.
- Chưa xử lý: bảng dựng bằng `<div>` hoặc ảnh, số viết kiểu châu Âu (`1,46`) bị từ chối thay vì đọc, không quy đổi đơn vị (giá trị dùng đơn vị thứ hai bị bỏ qua), nội dung được render bằng JavaScript, thời gian dạng `2:01:39`.

## 7. Cấu trúc dự án

```text
.
├─ bai-lam/                 chương trình (chỉ có code)
│  ├─ package.json          script: start, test (không có dependency)
│  ├─ public/               trang web: index.html, app.js, style.css
│  ├─ src/
│  │  ├─ main.ts            npm start: chạy server trên 127.0.0.1
│  │  ├─ server.ts          route HTTP, xử lý lỗi
│  │  ├─ app.ts             findTables() và drawChart()
│  │  ├─ wikipedia.ts       kiểm tra URL + tải trang
│  │  ├─ html.ts            đọc bảng và đặt tên bảng
│  │  ├─ numeric.ts         số, đơn vị, cột số / cột đếm
│  │  ├─ series.ts          mô tả bảng + các điểm của một cột
│  │  ├─ chart.ts           biểu đồ đường SVG
│  │  └─ errors.ts          UserError
│  └─ test/                 *.test.ts + fixtures/high-jump.html
├─ output/                  biểu đồ mẫu
├─ README.md  CHALLENGE.md
└─ docs.vi.md  assumption.vi.md  question.vi.md  (+ bản tiếng Anh *.md)
```
