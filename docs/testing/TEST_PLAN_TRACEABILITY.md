# Kế hoạch kiểm thử và ma trận truy vết NutriLens

## 1. Mục đích và phạm vi

Tài liệu này lập kế hoạch cho bốn tầng kiểm thử chức năng: **Unit**, **Integration**, **API** và **E2E/UI**. Kiểm thử phi chức năng (ví dụ hiệu năng/tải) hiện chưa được triển khai và vẫn là phần thiếu nếu rubric bảo vệ yêu cầu tầng này. Các acceptance criteria được suy ra từ chức năng, route và test hiện có trong repo; nhóm cần đối chiếu lại với đặc tả/use case được giảng viên duyệt trước khi chốt bản bảo vệ.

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
| AC-COM-01 | User tạo bài, bình luận, thích/bỏ thích, sửa và xóa bài của mình | TC-COM-001, TC-COM-002, TC-COM-003 | API | Có test — `backend/tests/api/extended-flows.test.js` |
| AC-COM-02 | User gửi report; admin xem và xử lý report bằng giữ/ẩn/khôi phục bài | TC-COM-004, TC-COM-005, TC-COM-006 | API | Có test — `backend/tests/api/extended-flows.test.js` |
| AC-COM-03 | Guest/user xem danh sách cộng đồng; lỗi đầu vào và truy cập trái quyền được xử lý | TC-COM-007 | API/E2E | Có test auth cộng đồng — `backend/tests/api/extended-flows.test.js`; UI mock — `frontend/e2e/` |
| AC-BLOG-01 | Admin tạo, cập nhật, xuất bản và xóa mềm bài blog | TC-BLOG-001, TC-BLOG-002 | API | Có test — `backend/tests/api/extended-flows.test.js` |
| AC-BLOG-02 | Guest xem bài đã xuất bản; draft/hidden không xuất hiện công khai | TC-BLOG-003, TC-BLOG-004 | API/E2E | Có test chi tiết published và draft 404 — `backend/tests/api/extended-flows.test.js` |
| AC-ADMIN-01 | Admin khóa/mở khóa user; user thường không được gọi chức năng admin | TC-ADMIN-001, TC-ADMIN-002 | API | Có test — `backend/tests/api/extended-flows.test.js` |
| AC-ADMIN-02 | Admin tạo/sửa/ẩn/xóa món ăn và nhóm món ăn | TC-ADMIN-003, TC-ADMIN-004 | API | Có test CRUD dương/âm — `backend/tests/api/extended-flows.test.js` |
| AC-ADMIN-03 | Admin tạo/sửa/ẩn/xóa bài tập | TC-ADMIN-005, TC-ADMIN-006 | API | Có test CRUD dương/âm — `backend/tests/api/extended-flows.test.js` |
| AC-ANALYTICS-01 | User/admin lấy thống kê với khoảng ngày hợp lệ; dữ liệu có schema dự kiến | TC-AN-001, TC-AN-002 | API | Có test — `backend/tests/api/extended-flows.test.js` |
| AC-ANALYTICS-02 | Từ chối ngày sai định dạng hoặc khoảng thống kê vượt giới hạn | TC-AN-003 | API | Có test ngày sai/đảo chiều — `backend/tests/api/extended-flows.test.js` |
| AC-FE-01 | Validator calo và tiện ích ngày trả kết quả đúng ở ca chuẩn, âm và biên | TC-FE-001, TC-FE-002 | Unit | Có test — `frontend/test/utils.test.js` |
| AC-FE-02 | Redux slice thể hiện đúng pending/fulfilled/rejected và state tương ứng | TC-FE-003 | Unit | Có test — `frontend/test/authSlice.test.js` |
| AC-E2E-01 | User thao tác giao diện đăng nhập/hồ sơ/bữa ăn và nhìn thấy trạng thái tương ứng | TC-E2E-001, TC-E2E-002 | E2E/UI | Có test mock — `frontend/e2e/auth.spec.js`, `profile.spec.js`, `meal-exercise.spec.js` |
| AC-E2E-02 | Luồng UI có thể gọi backend thật và nhận hợp đồng response từ MongoDB test | TC-E2E-003 | E2E/UI | Smoke endpoint đã chạy riêng; không thuộc 13 UI E2E CI tests |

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
| TC-AI-001 | AC-AI-01 | Dương | ONNX session stub trả logits 2 lớp; class metadata khớp | GET `/health`, sau đó POST `/predict` với JPEG hợp lệ | Health 200; predict 200; `recognized` boolean và prediction có slug/confidence | Đã xác minh CI — `ai_service/test_main.py` |
| TC-AI-002 | AC-AI-02 | Âm | File upload MIME `image/webp` | POST `/predict` với MIME không hỗ trợ | HTTP 415; không gọi inference | Đã xác minh CI — `ai_service/test_main.py` |
| TC-AI-003 | AC-AI-02 | Âm | MIME JPEG nhưng bytes không phải ảnh | POST `/predict` với payload hỏng | HTTP 400 với thông báo ảnh không hợp lệ | Đã xác minh CI — `ai_service/test_main.py` |
| TC-FOOD-001 | AC-FOOD-01 | Dương | `predictFood` mock trả recognized/prediction hợp lệ | POST `/api/food/scan` multipart field `file` JPEG | HTTP 200; kết quả được trả; mock nhận buffer, MIME, tên file | Có — `backend/tests/api/extended-flows.test.js` |
| TC-FOOD-002 | AC-FOOD-02 | Âm/Biên | `predictFood` mock reject lỗi timeout | POST `/api/food/scan` với JPEG | HTTP 502; body nêu AI timeout; không làm request treo | Có — `backend/tests/api/extended-flows.test.js` |
| TC-FOOD-003 | AC-FOOD-02 | Âm | Upload file WebP | POST `/api/food/scan` multipart WebP | HTTP 415; AI service không được gọi | Có — `backend/tests/api/extended-flows.test.js` |

### 4.3 Community và kiểm duyệt

| Test case | AC | Loại | Điều kiện đầu vào | Bước chạy | Kết quả mong đợi | Trạng thái/vị trí |
|---|---|---|---|---|---|---|
| TC-COM-001 | AC-COM-01 | Dương | User A có access token | POST `/api/community/posts` với content hợp lệ | HTTP 201; bài được lưu, tác giả là User A | Có — `extended-flows.test.js` |
| TC-COM-002 | AC-COM-01 | Dương | Bài của User A tồn tại; User A đăng nhập | POST comments, sau đó POST like | Bình luận được lưu và likeCount tăng đúng 1 | Có — `extended-flows.test.js` |
| TC-COM-003 | AC-COM-01 | Dương/Âm | Bài User A tồn tại; User A và User B có token riêng | A sửa/xóa bài; B thử sửa/xóa bài A; A like rồi unlike | A thành công; B bị từ chối; likeCount trở về 0 | Có — `backend/tests/api/extended-flows.test.js` |
| TC-COM-004 | AC-COM-02 | Dương/Âm | User A có bài; User B đăng nhập | B gửi report rồi gửi trùng lần hai | Report pending được lưu; lần trùng trả 409 | Có — `backend/tests/api/extended-flows.test.js` |
| TC-COM-005 | AC-COM-02 | Dương/Âm | Bài published tồn tại; có admin và user thường | User thường PATCH moderation; admin PATCH action `hide`; kiểm tra DB | User thường 403; admin 200 và status `hidden` | Có — `extended-flows.test.js` |
| TC-COM-006 | AC-COM-02 | Dương/Biên | Bài tồn tại, admin có token | Admin hide, restore, keep; gửi action lạ | Restore đưa bài về published; action lạ trả 400 | Có — `backend/tests/api/extended-flows.test.js` |
| TC-COM-007 | AC-COM-03 | Dương/Âm | Guest không có token | Guest xem feed công khai, sau đó thử tạo bài và report | Feed trả bài published; thao tác ghi trả HTTP 401 | Có — `backend/tests/api/extended-flows.test.js` |

### 4.4 Blog, admin và thống kê

| Test case | AC | Loại | Điều kiện đầu vào | Bước chạy | Kết quả mong đợi | Trạng thái/vị trí |
|---|---|---|---|---|---|---|
| TC-BLOG-001 | AC-BLOG-01 | Dương | Admin đăng nhập | POST bài Nháp; PUT cập nhật; publish | Tạo trả 201; update/publish trả 200; public detail phản ánh nội dung mới | Có — `backend/tests/api/extended-flows.test.js` |
| TC-BLOG-002 | AC-BLOG-01 | Dương | Bài nháp tồn tại, admin đăng nhập | PATCH status thành `Đã xuất bản`, DELETE bài | Bài có thể xuất bản; delete chuyển status `Đã xóa` (soft delete) | Có — `extended-flows.test.js` |
| TC-BLOG-003 | AC-BLOG-02 | Dương | Có bài published | Guest GET chi tiết published | HTTP 200; response trả đúng nội dung đã cập nhật | Có — `backend/tests/api/extended-flows.test.js` |
| TC-BLOG-004 | AC-BLOG-02 | Âm | Draft tồn tại | Guest GET chi tiết draft | HTTP 404; không lộ content | Có — `backend/tests/api/extended-flows.test.js` |
| TC-ADMIN-001 | AC-ADMIN-01 | Dương | Admin và user active tồn tại | Admin khóa rồi mở user bằng lý do và evidence file | Status locked/active và action log đúng | Có — `backend/tests/api/extended-flows.test.js` |
| TC-ADMIN-002 | AC-ADMIN-01 | Âm | User thường có token hợp lệ | User thường PATCH status admin | HTTP 403; status mục tiêu không đổi | Có — `backend/tests/api/extended-flows.test.js` |
| TC-ADMIN-003 | AC-ADMIN-02 | Dương | Admin token; Food/group hợp lệ | Tạo, cập nhật, ẩn, xóa Food; tạo, đổi tên, xóa group | DB phản ánh thay đổi | Có — `backend/tests/api/extended-flows.test.js` |
| TC-ADMIN-004 | AC-ADMIN-02 | Âm/Biên | Admin token | Payload Food thiếu trường hoặc trùng tên | HTTP 400/409; không tạo bản ghi lỗi | Có — `backend/tests/api/extended-flows.test.js` |
| TC-ADMIN-005 | AC-ADMIN-03 | Dương | Admin token; exercise hợp lệ | Tạo, cập nhật, ẩn và xóa exercise | DB phản ánh thay đổi | Có — `backend/tests/api/extended-flows.test.js` |
| TC-ADMIN-006 | AC-ADMIN-03 | Âm/Biên | Admin token; MET ngoài khoảng hoặc tên rỗng | POST exercise không hợp lệ | HTTP 400; không tạo document | Có — `backend/tests/api/extended-flows.test.js` |
| TC-AN-001 | AC-ANALYTICS-01 | Dương | Admin; from/to hợp lệ | GET `/api/admin/foods/analytics` | HTTP 200; response có summary và daily array | Có — `backend/tests/api/extended-flows.test.js` |
| TC-AN-002 | AC-ANALYTICS-01 | Dương | Hai user có profile riêng | User gọi `/api/profile/trends?period=7d` | HTTP 200; dữ liệu thuộc user hiện hành | Có — `backend/tests/api/extended-flows.test.js` |
| TC-AN-003 | AC-ANALYTICS-02 | Âm/Biên | Admin token | Analytics với ngày sai định dạng hoặc from > to | HTTP 400 | Có — `backend/tests/api/extended-flows.test.js` |

### 4.5 Frontend và E2E

| Test case | AC | Loại | Điều kiện đầu vào | Bước chạy | Kết quả mong đợi | Trạng thái/vị trí |
|---|---|---|---|---|---|---|
| TC-FE-001 | AC-FE-01 | Dương | Calorie/macros hợp lệ | Gọi `evaluateCalorieMacroDiscrepancy` | `theoKcal`, `totalGrams`, discrepancy và tỷ lệ macro đúng | Có — `frontend/test/utils.test.js` |
| TC-FE-002 | AC-FE-01 | Âm/Biên | Calories rỗng, macro bằng 0, ngày nhuận và ngày sai | Gọi calorie/date utilities với dữ liệu từng case | Giá trị rỗng/0 xử lý theo hợp đồng; leap day hợp lệ, ngày sai trả false/rỗng | Có — `frontend/test/utils.test.js` |
| TC-FE-003 | AC-FE-02 | Dương/Âm | Auth Redux slice có async thunk | Dispatch pending, fulfilled, rejected và logout | Loading/user/token/error/storage chuyển đúng | Có — `frontend/test/authSlice.test.js` |
| TC-E2E-001 | AC-E2E-01 | Dương | Playwright; API route được mock; user fixture | Mở UI, thao tác login hoặc lưu profile | Điều hướng/thông báo và dữ liệu UI đúng | Có — E2E auth/profile hiện có |
| TC-E2E-002 | AC-E2E-01 | Âm/Biên | Playwright; API mock trả lỗi hoặc input ở ngưỡng | Gửi dữ liệu sai/biên trên UI | Hiển thị lỗi hoặc chấp nhận đúng boundary; không điều hướng sai | Có — E2E auth/profile/meal-exercise hiện có |
| TC-E2E-003 | AC-E2E-02 | Dương | Backend test đang chạy; API_BASE_URL trỏ tới backend + MongoDB test | Gọi smoke blog/community; bản mở rộng cần thao tác qua UI và xác nhận dữ liệu | Endpoint trả schema hợp lệ; bản đầy đủ phải xác nhận hành vi UI xuyên backend | Smoke endpoint đã pass trong lần chạy thủ công trước; workflow CI bỏ qua vì cần backend thật |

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
| Backend unit | `npm run test:unit` (thư mục `backend`) | 9 suites, 164 tests pass | Log trong `backend-test-evidence` do người dùng cung cấp. |
| Backend integration | `npm run test:integration` (thư mục `backend`) | 7 suites, 73 tests pass | Dùng MongoDB Memory Server; log trong evidence ZIP. |
| Backend API và coverage | `npm run test:api -- --runInBand`; `npm run test:coverage` | API: 5 suites/62 tests pass; coverage: 16 suites/237 tests pass; 81.61% lines, 80.21% statements, 70.53% branches | HTML coverage report nằm trong `backend-test-evidence`. |
| AI service | `python -m pytest -q ai_service/test_main.py` | 2 passed, 0 failed | Có pytest log và JUnit XML trong `ai-service-test-evidence`. |
| Frontend unit | `npm run test:unit` (thư mục `frontend`) | 6 passed, 0 failed | Có trong `frontend-e2e-ci.log` của evidence ZIP. |
| Frontend E2E/UI | `npm run test:e2e` (thư mục `frontend`) | 19 passed, 0 failed, 0 skipped | Có Playwright log và HTML report trong `frontend-playwright-evidence`; smoke test backend thật không nằm trong bộ CI này. |

Các kết quả trên được đọc từ ba evidence ZIP do người dùng cung cấp. Tên run và URL GitHub Actions không có trong các file log/XML/HTML này; bổ sung link run cụ thể nếu cần truy vết trực tiếp từ tài liệu. Smoke test backend thật là kiểm thử tùy chọn, đã pass trong lần chạy thủ công trước khi backend/MongoDB sẵn sàng; CI bỏ qua vì không khởi chạy backend thật.
