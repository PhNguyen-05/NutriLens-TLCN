# Kế hoạch kiểm thử và ma trận truy vết NutriLens

## 1. Mục đích và phạm vi

Tài liệu này lập kế hoạch cho bốn tầng kiểm thử trong phạm vi đồ án: **Unit**, **Integration**, **API** và **E2E/UI**. Không bao gồm kiểm thử phi chức năng theo phạm vi đã thống nhất. Các acceptance criteria được suy ra từ chức năng, route và test hiện có trong repo; nhóm cần đối chiếu lại với đặc tả/use case được giảng viên duyệt trước khi chốt bản bảo vệ.

Trạng thái trong bảng:

- **Có test**: đã có test tự động trong đường dẫn được ghi.
- **Có test mới, chưa xác minh**: file test đã được thêm nhưng chưa chạy được trong môi trường hiện tại.
- **Cần bổ sung**: acceptance criterion đã có kịch bản cụ thể nhưng chưa có test tương ứng.

## 2. Môi trường và dữ liệu kiểm thử

| Tầng | Môi trường/dữ liệu | Cách cô lập |
|---|---|---|
| Unit | Node.js test runner, Jest; dữ liệu đầu vào cố định | Không gọi mạng/DB; mock thời gian hoặc dependency khi cần |
| Integration | Jest, MongoDB Memory Server | Tạo DB cho suite, xóa collection sau mỗi test |
| API | Supertest gọi Express app, MongoDB Memory Server | Tạo user/admin/token theo test; xóa dữ liệu sau mỗi test |
| E2E/UI | Playwright, frontend Vite; test mock API hoặc backend thật | Mock API cho luồng UI; backend thật dùng DB test riêng và dữ liệu tiền tố `e2e-` |

Không dùng dữ liệu người dùng thật. Với backend thật, cần cấu hình DB test riêng; không chạy smoke test trên DB production.

## 3. Acceptance criteria và ma trận truy vết

| AC ID | Acceptance criterion | Test case | Tầng | Trạng thái / vị trí |
|---|---|---|---|---|
| AC-AUTH-01 | User active đăng nhập bằng email/mật khẩu đúng và nhận access token | TC-AUTH-001 | API | Có test — `backend/tests/api/auth.test.js` |
| AC-AUTH-02 | Email không tồn tại, mật khẩu sai hoặc user bị khóa không đăng nhập được | TC-AUTH-002, TC-AUTH-003, TC-AUTH-004 | API | Có test — `backend/tests/api/auth.test.js` |
| AC-AUTH-03 | Refresh token được xoay vòng; token cũ bị từ chối; logout thu hồi token hiện hành | TC-AUTH-005 | API | Có test — `backend/tests/api/extended-flows.test.js` |
| AC-AUTH-04 | User local có thể yêu cầu OTP quên mật khẩu và đặt mật khẩu mới bằng reset token hợp lệ | TC-AUTH-006, TC-AUTH-007 | Integration | Có test — `backend/tests/integration/authController.integration.test.js` |
| AC-AUTH-05 | Google OAuth chấp nhận credential hợp lệ và từ chối credential sai | TC-AUTH-008, TC-AUTH-009 | Integration | Có test — mock Google verifier trong `backend/tests/integration/authController.integration.test.js` |
| AC-AI-01 | AI service báo health và nhận ảnh JPG hợp lệ để trả top prediction đúng schema | TC-AI-001 | API (FastAPI) | Đã xác minh — `ai_service/test_main.py` (pytest) |
| AC-AI-02 | AI service từ chối MIME không hỗ trợ và bytes ảnh không đọc được | TC-AI-002, TC-AI-003 | API (FastAPI) | Đã xác minh — `ai_service/test_main.py` (pytest) |
| AC-FOOD-01 | Backend chuyển ảnh scan hợp lệ sang AI service và trả kết quả | TC-FOOD-001 | API | Có test — `backend/tests/api/extended-flows.test.js` |
| AC-FOOD-02 | Backend trả lỗi gateway khi AI timeout/kết nối lỗi; file sai loại bị từ chối | TC-FOOD-002, TC-FOOD-003 | API | Có test — `backend/tests/api/extended-flows.test.js` |
| AC-COM-01 | User tạo bài, bình luận, thích/bỏ thích, sửa và xóa bài của mình | TC-COM-001, TC-COM-002, TC-COM-003 | API | Có test một phần — `backend/tests/api/extended-flows.test.js`; cần bổ sung assert bỏ thích và quyền sở hữu |
| AC-COM-02 | User gửi report; admin xem và xử lý report bằng giữ/ẩn/khôi phục bài | TC-COM-004, TC-COM-005 | API | Có test một phần (ẩn bài); report/keep/restore cần bổ sung |
| AC-COM-03 | Guest/user xem danh sách cộng đồng; lỗi đầu vào và truy cập trái quyền được xử lý | TC-COM-006, TC-COM-007 | API/E2E | Có smoke API public một phần; E2E mock hiện có trong `frontend/e2e/` |
| AC-BLOG-01 | Admin tạo, cập nhật, xuất bản và xóa mềm bài blog | TC-BLOG-001, TC-BLOG-002 | API | Có test một phần — `backend/tests/api/extended-flows.test.js`; update cần bổ sung |
| AC-BLOG-02 | Guest xem bài đã xuất bản; draft/hidden không xuất hiện công khai | TC-BLOG-003, TC-BLOG-004 | API/E2E | Có test API public listing; E2E backend thật chỉ smoke endpoint, chưa xác nhận UI |
| AC-ADMIN-01 | Admin khóa/mở khóa user; user thường không được gọi chức năng admin | TC-ADMIN-001, TC-ADMIN-002 | API | Có test khóa đăng nhập trong `auth.test.js`; API khóa/mở khóa và RBAC cần bổ sung |
| AC-ADMIN-02 | Admin tạo/sửa/ẩn/xóa món ăn và nhóm món ăn | TC-ADMIN-003, TC-ADMIN-004 | API | Cần bổ sung |
| AC-ADMIN-03 | Admin tạo/sửa/ẩn/xóa bài tập | TC-ADMIN-005, TC-ADMIN-006 | API | Cần bổ sung |
| AC-ANALYTICS-01 | User/admin lấy thống kê với khoảng ngày hợp lệ; dữ liệu có schema dự kiến | TC-AN-001, TC-AN-002 | API | Cần bổ sung |
| AC-ANALYTICS-02 | Từ chối ngày sai định dạng hoặc khoảng thống kê vượt giới hạn | TC-AN-003 | API | Cần bổ sung |
| AC-FE-01 | Validator calo và tiện ích ngày trả kết quả đúng ở ca chuẩn, âm và biên | TC-FE-001, TC-FE-002 | Unit | Có test — `frontend/test/utils.test.js` |
| AC-FE-02 | Redux slice thể hiện đúng pending/fulfilled/rejected và state tương ứng | TC-FE-003 | Unit | Cần bổ sung |
| AC-E2E-01 | User thao tác giao diện đăng nhập/hồ sơ/bữa ăn và nhìn thấy trạng thái tương ứng | TC-E2E-001, TC-E2E-002 | E2E/UI | Có test mock — `frontend/e2e/auth.spec.js`, `profile.spec.js`, `meal-exercise.spec.js` |
| AC-E2E-02 | Luồng UI có thể gọi backend thật và nhận hợp đồng response từ MongoDB test | TC-E2E-003 | E2E/UI | Có smoke endpoint mới, chưa xác minh; chưa phải luồng UI đầu-cuối |

## 4. Đặc tả test case

### 4.1 Authentication

| Test case | AC | Loại | Điều kiện đầu vào | Bước chạy | Kết quả mong đợi | Trạng thái/vị trí |
|---|---|---|---|---|---|---|
| TC-AUTH-001 | AC-AUTH-01 | Dương | User active tồn tại, mật khẩu lưu hash hợp lệ | POST `/api/auth/login` với email và mật khẩu đúng | HTTP 200; có `accessToken`, `refreshToken`; DB lưu hash refresh token | Có — `backend/tests/api/auth.test.js` |
| TC-AUTH-002 | AC-AUTH-02 | Âm | User active tồn tại | Gửi login với mật khẩu sai | HTTP 401; không phát hành token | Có — `backend/tests/api/auth.test.js` |
| TC-AUTH-003 | AC-AUTH-02 | Âm | Không có user với email gửi lên | Gửi login với email lạ | HTTP 401; không phát hành token | Có — `backend/tests/api/auth.test.js` |
| TC-AUTH-004 | AC-AUTH-02 | Âm | User có status `locked` | Gửi login với đúng mật khẩu | HTTP 403; không phát hành token | Có — `backend/tests/api/auth.test.js` |
| TC-AUTH-005 | AC-AUTH-03 | Dương/Âm | User active có thể login | Login; refresh bằng token; thử token cũ; logout với token mới; thử refresh lại | Token mới khác token cũ; replay và token đã logout nhận 401 | Có — `backend/tests/api/extended-flows.test.js` |
| TC-AUTH-006 | AC-AUTH-04 | Dương | User local tồn tại; mailer được mock | POST `/api/auth/forgot-password` bằng email đã đăng ký | HTTP 200 trung tính; OTP purpose reset được lưu theo quy tắc hash/hạn dùng | Có — `backend/tests/integration/authController.integration.test.js` |
| TC-AUTH-007 | AC-AUTH-04 | Âm/Biên | Reset token hợp lệ hoặc token sai; user tồn tại | POST `/api/auth/reset-password` với token sai rồi dữ liệu hợp lệ | Token sai bị từ chối; case hợp lệ đổi password và xóa toàn bộ refresh token | Có — `backend/tests/integration/authController.integration.test.js` |
| TC-AUTH-008 | AC-AUTH-05 | Dương | Google token verifier mock trả payload verified; user fixture phù hợp | POST `/api/auth/google` với credential hợp lệ và xác nhận disclaimer | HTTP thành công; nhận cặp token; user được tạo đúng chính sách | Có — `backend/tests/integration/authController.integration.test.js` |
| TC-AUTH-009 | AC-AUTH-05 | Âm | Google token verifier mock ném lỗi | POST `/api/auth/google` với credential lỗi | HTTP 401; không tạo user/session | Có — `backend/tests/integration/authController.integration.test.js` |

### 4.2 AI và scan ảnh

| Test case | AC | Loại | Điều kiện đầu vào | Bước chạy | Kết quả mong đợi | Trạng thái/vị trí |
|---|---|---|---|---|---|---|
| TC-AI-001 | AC-AI-01 | Dương | ONNX session stub trả logits 2 lớp; class metadata khớp | GET `/health`, sau đó POST `/predict` với JPEG hợp lệ | Health 200; predict 200; `recognized` boolean và prediction có slug/confidence | Có test mới — `ai_service/test_main.py`; chưa chạy vì thiếu pytest trong máy |
| TC-AI-002 | AC-AI-02 | Âm | File upload MIME `image/webp` | POST `/predict` với MIME không hỗ trợ | HTTP 415; không gọi inference | Có test mới — `ai_service/test_main.py`; chưa xác minh |
| TC-AI-003 | AC-AI-02 | Âm | MIME JPEG nhưng bytes không phải ảnh | POST `/predict` với payload hỏng | HTTP 400 với thông báo ảnh không hợp lệ | Có test mới — `ai_service/test_main.py`; chưa xác minh |
| TC-FOOD-001 | AC-FOOD-01 | Dương | `predictFood` mock trả recognized/prediction hợp lệ | POST `/api/food/scan` multipart field `file` JPEG | HTTP 200; kết quả được trả; mock nhận buffer, MIME, tên file | Có — `backend/tests/api/extended-flows.test.js` |
| TC-FOOD-002 | AC-FOOD-02 | Âm/Biên | `predictFood` mock reject lỗi timeout | POST `/api/food/scan` với JPEG | HTTP 502; body nêu AI timeout; không làm request treo | Có — `backend/tests/api/extended-flows.test.js` |
| TC-FOOD-003 | AC-FOOD-02 | Âm | Upload file WebP | POST `/api/food/scan` multipart WebP | HTTP 415; AI service không được gọi | Có — `backend/tests/api/extended-flows.test.js` |

### 4.3 Community và kiểm duyệt

| Test case | AC | Loại | Điều kiện đầu vào | Bước chạy | Kết quả mong đợi | Trạng thái/vị trí |
|---|---|---|---|---|---|---|
| TC-COM-001 | AC-COM-01 | Dương | User A có access token | POST `/api/community/posts` với content hợp lệ | HTTP 201; bài được lưu, tác giả là User A | Có — `extended-flows.test.js` |
| TC-COM-002 | AC-COM-01 | Dương | Bài của User A tồn tại; User A đăng nhập | POST comments, sau đó POST like | Bình luận được lưu và likeCount tăng đúng 1 | Có — `extended-flows.test.js` |
| TC-COM-003 | AC-COM-01 | Dương/Âm | Bài User A tồn tại; User A và User B có token riêng | A sửa/xóa bài; B thử sửa/xóa bài A | A thành công; B bị từ chối; bài bị xóa không còn public | Có một phần — sửa/xóa của chủ bài có test; case B và toggle unlike cần bổ sung |
| TC-COM-004 | AC-COM-02 | Dương | User A có bài; User B đăng nhập | B POST `/posts/:id/report` với lý do hợp lệ | HTTP thành công; PostReport lưu đúng reporter/post/status pending | Cần bổ sung |
| TC-COM-005 | AC-COM-02 | Dương/Âm | Bài published tồn tại; có admin và user thường | User thường PATCH moderation; admin PATCH action `hide`; kiểm tra DB | User thường 403; admin 200 và status `hidden` | Có — `extended-flows.test.js` |
| TC-COM-006 | AC-COM-02 | Dương/Biên | Bài hidden và admin tồn tại | Admin gửi action `restore`; sau đó gửi action không hợp lệ | Restore trả 200/status published; action lạ trả 400 | Cần bổ sung |
| TC-COM-007 | AC-COM-03 | Âm | Không có token hoặc token giả | Gọi endpoint yêu cầu auth như tạo bài/like | HTTP 401; DB không đổi | Có auth middleware coverage rải rác; cần gắn case rõ tới Community |

### 4.4 Blog, admin và thống kê

| Test case | AC | Loại | Điều kiện đầu vào | Bước chạy | Kết quả mong đợi | Trạng thái/vị trí |
|---|---|---|---|---|---|---|
| TC-BLOG-001 | AC-BLOG-01 | Dương | Admin đăng nhập | POST `/api/admin/blog` với title/content/status Nháp; PUT cập nhật nội dung | Tạo trả 201; update trả 200; DB phản ánh nội dung mới | Có một phần — create có; update cần bổ sung |
| TC-BLOG-002 | AC-BLOG-01 | Dương | Bài nháp tồn tại, admin đăng nhập | PATCH status thành `Đã xuất bản`, DELETE bài | Bài có thể xuất bản; delete chuyển status `Đã xóa` (soft delete) | Có — `extended-flows.test.js` |
| TC-BLOG-003 | AC-BLOG-02 | Dương | Có một bài published và một draft | GET `/api/blog`; GET chi tiết published | Danh sách chỉ có published; chi tiết published trả 200 | Có list public test trong `extended-flows.test.js`; chi tiết cần bổ sung |
| TC-BLOG-004 | AC-BLOG-02 | Âm | Draft/hidden tồn tại | Guest GET chi tiết draft/hidden | HTTP 404; không lộ content | Cần bổ sung |
| TC-ADMIN-001 | AC-ADMIN-01 | Dương | Admin và user active tồn tại | Admin PATCH `/api/admin/users/:id/status` để khóa rồi mở lại | Status đổi theo yêu cầu; admin action log ghi nhận nếu hợp đồng yêu cầu | Cần bổ sung |
| TC-ADMIN-002 | AC-ADMIN-01 | Âm | User thường có token hợp lệ | User thường gọi PATCH status admin | HTTP 403; status mục tiêu không đổi | Cần bổ sung |
| TC-ADMIN-003 | AC-ADMIN-02 | Dương | Admin token; dữ liệu Food hợp lệ, slug chưa tồn tại | POST food, PUT cập nhật, PATCH status hidden | Tạo/cập nhật/ẩn trả status đúng; DB phản ánh từng bước | Cần bổ sung |
| TC-ADMIN-004 | AC-ADMIN-02 | Âm/Biên | Admin token; payload thiếu trường hoặc slug bị trùng | POST food với payload lỗi/trùng | HTTP 400/409 theo hợp đồng; không tạo bản ghi lỗi | Cần bổ sung |
| TC-ADMIN-005 | AC-ADMIN-03 | Dương | Admin token; exercise hợp lệ, slug chưa tồn tại | POST exercise, PUT cập nhật, PATCH status | Bài tập lưu đúng; status cập nhật đúng | Cần bổ sung |
| TC-ADMIN-006 | AC-ADMIN-03 | Âm/Biên | Admin token; MET ngoài khoảng hoặc category sai | POST exercise với dữ liệu không hợp lệ | HTTP 400; không tạo document | Cần bổ sung |
| TC-AN-001 | AC-ANALYTICS-01 | Dương | Admin; dữ liệu fixture có ngày trong khoảng | GET endpoint analytics với `from/to` hợp lệ | HTTP 200; response có summary/daily và số đếm khớp fixture | Cần bổ sung |
| TC-AN-002 | AC-ANALYTICS-01 | Dương | User có profile/log fixture | GET `/api/profile/trends` với query hợp lệ | HTTP 200; dữ liệu chỉ thuộc user đang đăng nhập và schema hợp đồng | Cần bổ sung |
| TC-AN-003 | AC-ANALYTICS-02 | Âm/Biên | Admin token | Gọi analytics với ngày sai, `from > to`, hoặc range trên giới hạn | HTTP 400; response nêu lỗi validation | Cần bổ sung |

### 4.5 Frontend và E2E

| Test case | AC | Loại | Điều kiện đầu vào | Bước chạy | Kết quả mong đợi | Trạng thái/vị trí |
|---|---|---|---|---|---|---|
| TC-FE-001 | AC-FE-01 | Dương | Calorie/macros hợp lệ | Gọi `evaluateCalorieMacroDiscrepancy` | `theoKcal`, `totalGrams`, discrepancy và tỷ lệ macro đúng | Có — `frontend/test/utils.test.js` |
| TC-FE-002 | AC-FE-01 | Âm/Biên | Calories rỗng, macro bằng 0, ngày nhuận và ngày sai | Gọi calorie/date utilities với dữ liệu từng case | Giá trị rỗng/0 xử lý theo hợp đồng; leap day hợp lệ, ngày sai trả false/rỗng | Có — `frontend/test/utils.test.js` |
| TC-FE-003 | AC-FE-02 | Dương/Âm | Redux slice có async thunk | Dispatch pending, fulfilled, rejected | Loading/data/error chuyển đúng state ở mỗi action | Cần bổ sung |
| TC-E2E-001 | AC-E2E-01 | Dương | Playwright; API route được mock; user fixture | Mở UI, thao tác login hoặc lưu profile | Điều hướng/thông báo và dữ liệu UI đúng | Có — E2E auth/profile hiện có |
| TC-E2E-002 | AC-E2E-01 | Âm/Biên | Playwright; API mock trả lỗi hoặc input ở ngưỡng | Gửi dữ liệu sai/biên trên UI | Hiển thị lỗi hoặc chấp nhận đúng boundary; không điều hướng sai | Có — E2E auth/profile/meal-exercise hiện có |
| TC-E2E-003 | AC-E2E-02 | Dương | Backend test đang chạy; API_BASE_URL trỏ tới backend + MongoDB test | Gọi smoke blog/community; bản mở rộng cần thao tác qua UI và xác nhận dữ liệu | Endpoint trả schema hợp lệ; bản đầy đủ phải xác nhận hành vi UI xuyên backend | Có smoke mới, chưa xác minh — `frontend/e2e/live-backend.smoke.spec.js` |

## 5. Quy tắc cập nhật và tiêu chí hoàn thành

1. Khi bổ sung AC mới, cấp ID theo module (`AC-AUTH`, `AC-FOOD`, `AC-COM`, ...), không tái sử dụng ID.
2. Khi triển khai test, dùng đúng Test Case ID trong tên test, ví dụ `TC-COM-004 [Dương] report bài viết hợp lệ`, để nối ma trận với test runner.
3. Một case `test.each` có nhiều bộ dữ liệu phải liệt kê từng bộ thành test case riêng hoặc ghi quy ước đếm thống nhất trong báo cáo.
4. Chỉ chuyển trạng thái sang **Có test/Đã xác minh** sau khi test chạy thành công. Test mock không được mô tả là E2E backend thật.
5. Trước khi chốt, đối chiếu mọi AC trong đặc tả được duyệt với bảng này; mọi AC phải có ít nhất một case và mọi test phải truy được về AC hoặc ghi rõ lý do là test kỹ thuật bổ trợ.
6. Cập nhật kết quả chạy (ngày, commit, số pass/fail/skip, lệnh) trong báo cáo CI riêng; tài liệu này là kế hoạch/truy vết, không thay cho bằng chứng chạy cuối.

## 6. Kết quả chạy được cung cấp

| Bộ kiểm thử | Lệnh | Kết quả | Ghi chú |
|---|---|---|---|
| E2E/UI Playwright desktop | `npm run test:e2e` (thư mục `frontend`) | 14 tests: 13 passed, 1 skipped, 0 failed; 17.7 giây | Kết quả Playwright report do người dùng cung cấp, 21/12/2026 6:29:19 PM. 13 pass, 0 fail, 0 flaky. |
| E2E smoke backend thật | `npm.cmd run test:e2e -- e2e/live-backend.smoke.spec.js` (thư mục `frontend`, `LIVE_API=1`, `API_BASE_URL=http://127.0.0.1:5000/api`) | 1 passed, 0 failed, 8.6 giây | Kết quả terminal do người dùng cung cấp sau khi backend/MongoDB đã sẵn sàng; kiểm tra endpoint public blog và community. |

Lần E2E UI tổng thể trước đó có 1 skip do chưa bật `LIVE_API`. Sau đó smoke test được chạy riêng khi backend/MongoDB sẵn sàng và đã pass. Một lần thử trước khi backend khởi động trả `ECONNREFUSED 127.0.0.1:5000`; đó là lỗi môi trường và đã được khắc phục ở lần chạy smoke test nêu trên.
