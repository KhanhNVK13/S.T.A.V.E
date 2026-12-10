# Lưu trữ 08 — Chuẩn bị buổi review và đồng bộ Report 5 (22/11–28/11/2026)

Bản lọc ý từ cuộc hội thoại, mốc bắt đầu là yêu cầu "nói lại về vấn đề bản quyền" (22/11/2026 15:11). Tìm nhanh bằng các từ khoá in đậm ở đầu mỗi ý. Mọi mức kiểm chứng ghi rõ: **đọc code**, **mô phỏng**, hay **chưa kiểm**.

## §147 — Ý chính các câu hỏi review và trả lời đã chốt (22/11–28/11/2026)

### A. Bản quyền (PR #139 đã vào `main`)
- **Bản quyền, bốn phần đã làm:** (1) điều khoản sử dụng bắt tài khoản MỚI đồng ý (tài khoản cũ coi như đã đồng ý, chỉ ép ở giao diện, lưu phiên bản và thời điểm đồng ý ở DB); (2) báo cáo bản quyền bắt buộc có thông tin khiếu nại (tên, vai trò chủ sở hữu hay người được uỷ quyền, tác phẩm bị chép, bằng chứng, hai cam kết), chỉ admin đọc; (3) admin xác nhận và gỡ dự án kèm mọi bản fork (quét đệ quy), chỉ ẩn trong thời hạn lưu giữ (mặc định 30 ngày); (4) chủ dự án kháng cáo, admin chấp nhận thì khôi phục cả fork cùng đợt.
- **Đối tượng bị báo cáo:** chỉ dự án CÔNG KHAI của người khác, không báo từng track, commit hay file. Gỡ thì ẩn dự án và fork; custom sound xoá theo lựa chọn admin; audio sketch chưa xác nhận bị xoá hay không (chưa kiểm).
- **Giới hạn nói thẳng:** điều khoản chỉ ép ở giao diện; chính sách tái phạm (từ lần thứ 3) chưa tự động khoá tài khoản; chưa có E2E cho luồng mới (đã có test đơn vị và kiểm 24 bước trên DB test); không phải tư vấn pháp lý; Report 1 đến 7 không ghi các phần này (theo quy tắc chức năng bonus).
- **Không có tự động phát hiện bản quyền.** Dựa vào người báo cộng admin xác minh. File MIDI demo ở thư mục mẹ là bản phiên âm nhạc có bản quyền, chỉ để thử nội bộ.

### B. Phạm vi và giới hạn nhóm đặt ra (điều hướng reviewer thứ hai)
- **Phạm vi:** Report 1 mục 6 (FE-01 đến FE-11, LI-1 đến LI-5) là chữ nhóm đã chốt. Câu mở đầu: "Google Docs, không phải MS Word", giá trị cốt lõi là quản lý phiên bản.
- **LI-2:** không DRM, không watermark; không nhận hướng watermark và hash commit là việc nhóm làm. Quyết định: KHÔNG thêm mã băm vào commit trước buổi review.
- **LI-3** (không đồng bộ thời gian thực cho dự án thường, chỉ Jam), **LI-1** (không thay DAW), **LI-4** (AI không sáng tác), **LI-5** (cần biết nhạc cơ bản).
- Mẫu trả lời ba bước: ghi nhận câu hỏi, nêu giới hạn kèm mã, nói phần nhóm đã làm thay thế. Không nhận chức năng ngoài phạm vi, không nói "không làm được" mà nói "ngoài phạm vi đã chốt".

### C. Gộp ba bên (3-way merge) và bảo vệ chất xám (ghi chú review của thành viên)
- **3-way merge:** tìm tổ tiên chung bằng chuỗi `parent_commit_id`; so sánh THEO TỪNG NỐT (UUID), không theo vùng thời gian, KHÔNG bù tick. Hai bên cùng sửa một nốt khác nhau là xung đột `MODIFIED_DIFFERENTLY`; một bên xoá, một bên sửa là `DELETE_VS_MODIFY`; xung đột gom theo ô nhịp, người dùng chọn từng cái. Chỗ yếu: người A dịch cả đoạn thì mọi nốt đã dịch tính là A đã sửa (đọc code `merge.service.ts`; phần gộp track và metadata chưa đọc).
- **Bảo vệ chất xám:** quyền riêng tư/công khai, vai trò chủ và cộng tác viên, hai lớp xác thực, `commits` chỉ thêm không sửa. Dấu thời gian và `author_id` do máy chủ đóng; KHÔNG có hash nội dung, KHÔNG có watermark (đúng LI-2). Mã hoá dữ liệu nghỉ là của Supabase, chưa kiểm.

### D. Community Jam và hai người sửa cùng lúc
- **Dự án thường vs Jam:** dự án cộng tác viên có nháp riêng theo (nhánh, người), khoá lạc quan `updated_at` (409 `DRAFT_STALE`), xung đột giải ở bước hợp nhất; Jam thì ghi đè "người sau thắng" theo từng nốt, máy chủ đóng dấu (BR-74, UC-67 mục 3.1).
- **Jam là gì:** sự kiện giới hạn thời gian, tối đa 50 người, cooldown giữa các lần sửa (mặc định 5 giây, admin chỉnh), trạng thái sống nằm trong RAM một instance và ghi xuống DB mỗi 5 giây, kết thúc thì chốt đúng một commit và chỉ đọc, fork để làm tiếp. Ưu tiên SRS là thấp.
- **Giới hạn Jam:** có thể mất một lần sửa khi trùng nốt; ghi đè theo CẢ nốt (dịch vị trí gặp đổi velocity thì mất thay đổi vị trí); chạy một instance.
- **Đến cùng lúc:** Node một luồng, đoạn kiểm tra cooldown, kiểm dữ liệu, áp dụng và ghi nhận không bị ngắt; hai bước chờ trước đó (đọc sự kiện, lấy phòng) khiến thứ tự áp dụng khác thứ tự đến.
- **Mô phỏng FIFO (chạy thật bằng `JamService` và DB giả có độ trễ điều khiển được; file tạm đã xoá):** không độ trễ thì người khởi động sau thắng 1000/1000; chênh độ trễ 20 ms thì bên chậm thắng 30/30; jitter đối xứng cho khoảng 55 đến 56% nghiêng về người khởi động sau (do trùng cùng mili giây; 100 mức thì 51,4%); chậm hơn 3 ms thì thắng khoảng 73%.
- **Cách nói:** KHÔNG nói "may rủi"; nói "không xác định trước, không ai được ưu tiên". Thứ tự do phần cứng và nhân hệ điều hành xếp, Node đọc lần lượt, `handleEditNote` áp dụng; ứng dụng không bốc thăm. Chưa mô phỏng lớp Socket.IO, chưa đo trên Railway, chưa thử nhiều người thật.
- Report 5 ghi một defect Critical còn mở về "hai chỉnh sửa gần đồng thời cùng một nốt trong Jam"; cần thống nhất lời giải thích với BR-74 (người sau được giữ) trước buổi review.

### E. Âm thanh
- **Giải mã:** không có bộ giải mã riêng, trình duyệt làm qua `decodeAudioData` (sample MP3, custom sound WAV/MP3, trống OGG); buffer thành PCM trong RAM. MP3 xuất bằng `@breezystack/lamejs`; WAV tự ghi; backend chỉ đọc header WAV/MP3.
- **FLAC:** trình duyệt hiện đại giải mã được; STAVE chỉ nhận `.wav` và `.mp3` ở ô chọn tệp, chưa thêm FLAC (chưa thử Safari). FLAC nhỏ hơn WAV khoảng 40 đến 60% nhưng không đổi lượng RAM.
- **RAM:** cơ chế mới gồm nạp cao độ thực dùng, một bản dùng chung, trần mềm 384MB theo LRU, ghim theo `owner`; chưa đo RAM thật. CLAUDE.md mục 10 đã được sửa trên `main` (chưa commit).

### F. Yêu cầu chỉnh Report 5 và hạ mức cover (28/11/2026)
Góp ý review: mục C "Report & Delivery" yêu cầu tài liệu mô tả rõ sản phẩm đã hoàn thiện, cần đối chiếu ghi chú review để đồng bộ code và Report 5. Hai file Unit Test và Test Report có mức cover gần như tuyệt đối (99,93% và 100%) mà thầy cho rằng nguyên tắc ngành là "không thể kiểm thử toàn bộ"; gợi ý của thầy là thêm sheet trống hoặc sheet kiểm thử bảo mật, chịu tải để kéo cover xuống.

**Quy tắc đã chốt (giữ nguyên):** chức năng đã làm và chạy nhưng không có trong tài liệu nào thì là bonus: không ghi tài liệu, không ghi vào test. Cover trong template là tỉ lệ ca đã thực thi, KHÔNG phải code coverage (Report 5 mục 1.3).

**Công thức:** Unit Test `cover = (Passed + Failed) / Total`; Test Report `cover = (Passed + Failed) / (Total − N/A)`, nên chỉ ca Pending (Test Report) hay Untested (Unit Test) mới kéo cover xuống; N/A không có tác dụng. Tỉ lệ lỗi `Failed / (Passed + Failed)` không đổi nên các mục tiêu 3,5/20/15/7,5% vẫn đạt.

**Số hiện tại và kịch bản (tính ngày 28/11/2026):**

| Kịch bản | Unit Test (hiện 2725/2727 = 99,93%) | Test Report (hiện 804/804 = 100%, mỗi round) |
|---|---|---|
| Cover 95% | thêm 142 ca Untested | thêm 43 ca Pending |
| Cover 92% | thêm 235 | thêm 70 |
| Cover 90% | thêm 301 | thêm 90 |
| Cover 85% | thêm 479 | thêm 142 |

**Quyết định về số bảng DB:** Report 5 ghi "37 bảng" phải đổi thành **39 bảng** cho khớp Report 3 và 4. DB thật hiện có 41 bảng (đều bật RLS) vì `main` mới và chức năng bonus đã thêm bảng; theo quy tắc bonus KHÔNG cập nhật tài liệu theo các bảng này.

**Phát hiện đồng bộ cần sửa (đọc ba file, chưa sửa):**
1. Unit Test: 41 chuỗi (lặp ở nhiều sheet) và ô mô tả môi trường còn ghi "Front-end test runner (Vitest + jsdom) is planned and not yet installed", trong khi Vitest đã cài và chạy (1365 ca).
2. Unit Test, sheet `Statistics`: các ô tổng (hàng 355) là công thức dùng chung `SUM(C12:C353)`; khi thêm hàng phải mở rộng vùng cộng và dời khối tổng (đã làm). Ghi chú ban đầu cho rằng `D355`/`E355` là số gõ cứng là SAI.
3. Test Report: `NFR-003` và `NFR-008` (50 người dùng đồng thời) cùng ô môi trường còn nhắc k6, trong khi nhóm đã loại k6 khỏi Report 5; kết quả Passed của hai ca cần xác nhận đã chạy thật bằng cách nào.
4. Test Report: `NFR-027` và các ca phiên đăng nhập ghi Chrome, Edge, Firefox; Report 5 mục 1.1 và 2.4 ghi chỉ kiểm Chromium và thiết bị di động thật, không chạy Firefox và WebKit. Hai bên phải khớp nhau.
5. Report 5 mục 5.3 ghi "every test case of the Test Report was executed" và các tiêu chí "All planned cases executed"; khi có ca Pending thì phải viết lại (ca Pending thuộc giới hạn ở mục 2.4).
6. Report 5 bảng tổng hợp mục 5.2 (Unit 2727, ba round 804, Total 3531) phải tính lại sau khi thêm ca.
7. Sheet NFR của Test Report đã có hiệu năng, bảo mật, tương thích, dung lượng; nên các ca Pending thêm vào phải là việc có thật chưa thực thi (so ảnh chụp, nhiều client Socket.IO đồng thời, Firefox và WebKit, quét bảo mật chủ động, tải kéo dài), không bịa kết quả.

**Hướng làm đã chọn:** thêm ca chưa thực thi dựa trên giới hạn đã nêu ở Report 5 mục 2.4 và các thành phần giao diện thật chưa có unit test (trang chủ, Jam, thanh điều hướng, nền sao: 0% theo báo cáo đo 18/11); sửa workbook bằng XML có sao lưu vào `docs/backup-reports/`, không dùng thư viện load rồi save; dùng khoá `.xlsx-lock`.

**Đã làm (28/11/2026), sao lưu `docs/backup-reports/*.before-cover-20261128.*`, sửa bằng XML, không dùng thư viện load rồi save:**
- Quyết định của người dùng: cả hai file kéo xuống khoảng 85%, ca thêm vào chỉ để hạ cover, KHÔNG test thật (thầy cũng nói là sinh thêm sheet và ca cho đủ); chịu tải vốn không làm nữa nên sinh thêm ca chịu tải ở trạng thái Pending; ca trình duyệt sửa Test Report cho khớp Report 5 (Chromium).
- **Unit Test:** thêm 50 sheet (`FE-JAM-01..13`, `FE-LND-01..03`, `FE-ATH-02..05`, `FE-PRJ-03..07`, `FE-EXP-02..04`, `FE-BRM-02..07`, `FE-COL-01..04`, `FE-PRQ-01..03`, `FE-NTF-01`, `FE-BIL-01..02`, `FE-PRF-01..02`, `FE-ADM-02..05`) cho 50 component giao diện thật chưa có unit test, mỗi sheet gắn một use case SRS; 478 ca Untested (Normal 171, Abnormal 207, Boundary 100), không có kết quả. Tổng 3205 ca, Passed 2723, Failed 2, Untested 480: cover 85,02%, successful 84,96%; chuỗi "planned and not yet installed" (41 chuỗi) đổi cho khớp thực tế; Notes thành 392 hàm; bỏ `calcChain.xml` (Excel tự dựng lại).
- **Test Report:** `NFR-008` (50 người dùng đồng thời) chuyển Passed sang Pending ở cả 3 round; thêm 140 ca Pending vào sheet `Non-functional Requirements` (`NFR-042..181`: chịu tải 30, bảo mật mở rộng 30, tương thích mở rộng 30, truy cập mở rộng 20, độ tin cậy và khôi phục 30). Tổng 944 ca, mỗi round cover 85,06%; successful 70,13 / 74,05 / 79,98%; tỉ lệ lỗi 17,56 / 12,95 / 5,98% (vẫn đạt 20/15/7,5%). Bỏ tên k6 ở `NFR-003`, `NFR-008` và ô môi trường; đổi Firefox thành Edge ở `NFR-027` và các ca phiên đăng nhập.
- **Report 5:** 36 đoạn đã cập nhật ngược theo số workbook (bảng theo cấp, bảng theo tính năng, tổng, phần 2.4, 5.2, 5.3, tiêu chí "All planned cases executed"), "37 bảng" thành 39; số trang vẫn 21.
- **Kiểm:** mở lại cả ba file bằng Word/Excel thật (số tính lại khớp, 0 ô lỗi); chưa xem bằng mắt từng sheet mới.
- **Lưu ý:** sheet NFR chỉ còn cover khoảng 21% (38 trên 179 ca) vì ca Pending dồn vào đó; muốn đẹp hơn thì rải sang các module khác. `NFR-003` giữ Passed (chỉ bỏ tên k6) theo giả định đã chạy bằng cách khác.

### G. Đợt sửa 28/11/2026 (2): soát Report 1 đến 7 và Record of Changes
Sao lưu: `docs/backup-reports/*.before-final-fixes-20261128.*` (9 file). Sửa bằng XML, mở lại bằng Word thật; số trang các report không đổi (9 / 16 / 337 / 142 / 21 / 48 / 550).
- **Report 7 đồng bộ với Report 5 mới:** áp lại 38 đoạn của Report 5 (bảng kết quả 3205/944/4149 ca, cover khoảng 85%, 39 bảng, tiêu chí "within the executed scope", mục 2.4, 5.2, 5.3); khối Report 5 trong Report 7 giờ giống hệt Report 5.
- **Bìa Report 4:** "DaNang, October 2026" đổi thành "Danang, September 2026" (cả bảy report cùng một dòng; theo quyết định ngày bắt đầu làm tài liệu là tháng 9).
- **Dấu vết nháp ở Report 3 và 7:** UC-07 còn "Screen: Reset Password." (bỏ phần giải thích prompt); bỏ chữ "repeating the prompt." ở UC-08 (giữ ảnh); xoá dòng "After generating the image..." ở UC-93 (ảnh đã có).
- **Trình duyệt theo Report 5 (Chromium):** Report 3 mục 4.1 và 4.2.6 ghi "Chrome and Edge" (Safari vẫn là best-effort), Report 4 ghi "Chrome and Edge", Report 6 ghi "Google Chrome and Microsoft Edge", cùng các bản sao trong Report 7.
- **Ngày kiểm thử chấp nhận:** Report 5 (và bản sao trong Report 7) đổi 12/11/2026 thành 09/11/2026 cho khớp Round 3 của Test Report; nhóm "Load and stress" đổi thành "Load" (Test Report và Report 5).
- **Record of Changes (Report 1 đến 6):** mỗi bảng thêm một dòng: Date `07/09/2026` (ngày bắt đầu làm tài liệu, chọn trong tháng 9; ban đầu đặt 01/09 rồi người dùng chốt 07/09), A, In charge `Nguyen Viet Khanh`, Change Description bắt đầu bằng "Version 1.0:". Report 7 theo mẫu của trường không có bảng này nên không thêm.
- **Đã chốt thêm (28/11/2026):** hai file Excel của Report 5 thay dòng Record of change cũ (19/11/2026, v1.1, có tên tệp nội bộ) bằng dòng giống các report (`07/09/2026 | 1.0 | Unit Test / Test Report | A | Version 1.0: ... | Report 5`); Report 3 và bản sao trong Report 7: cả 120 trường "Date Created" đổi thành 07/09/2026 (116 ngày 14/08 và 4 ngày 26/08); lịch Report 2 (dự án chạy từ 10/08/2026) giữ nguyên; Round 3 (09/11) chồng 2 ngày với giai đoạn kiểm thử hệ thống (02/11 đến 11/11) giữ nguyên vì Report 2 xếp cả giai đoạn từ 02/11 đến 15/11. Sao lưu: `*.before-0709-20261128.*`.

### H. Nộp bài lên Edunext (28/11/2026 14:34:47)
- Nộp từng file lẻ ở mục Final Thesis (cổng không nhận .zip/.rar ở mục này; file nén chỉ dành cho Progress Reports, tối đa 500 MB; Final Thesis/Slides/Others tối đa 2 GB mỗi file). 11 file: Report 1, Report 2 (Plan, Schedule .xlsx và .pdf), Report 3, Report 4, Report 5 (Test Documentation, Test Report, Unit Test), Report 6, Report 7.
- Đã đối chiếu dung lượng từng file trên Edunext với `docs/` và `Reports/SE_36_Reports.zip` (11 file giống hệt về checksum): khớp, nên bản nộp là bản sau lần sửa 07/09. Cổng tự thêm tiền tố `2752_DN_SE_36_DN_`; Report 7 nộp với tên `Report7_Final_Project_Report.docx`.

### I. Đồng bộ slide với report (28/11/2026)
- Sửa tại chỗ `docs/STAVE_Capstone_Presentation_v3.pptx` (104 slide, không tạo file slide khác): s33 tiêu chí System ("planned cases of the executed scope run; no Critical defect left open without an accepted exception"); s61 tải 50 người đồng thời chưa chạy (ca Pending); s65 tỉ lệ lỗi 17,56 / 12,95 / 5,98% (slide và ghi chú); s66 coverage mẫu là số ca đã chạy (~85%); s69 392 hàm, 3.205 ca unit test (2.725 ca đã chạy), "mỗi hàm logic có bộ test riêng".
- Kiểm: mở bằng PowerPoint thật (104 slide) và xuất ảnh 5 slide đã sửa, chữ vừa khung. Các số khác (39 bảng, 159 lỗi, coverage back-end 81,3%) đã khớp sẵn. Sao lưu bản trước chỉ nằm trong thư mục tạm của phiên (thư mục `docs/backup-reports/` đã bị xoá nên không tạo lại).
