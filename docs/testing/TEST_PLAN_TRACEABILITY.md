# Kế hoạch kiểm thử và Ma trận truy vết 103 Use Cases — NutriLens

## 1. Mục đích và Phạm vi kiểm thử

Tài liệu này mô tả kế hoạch kiểm thử và ma trận truy vết đầy đủ từ **103 Use Case (`UC01`–`UC103`)** trong báo cáo Tiểu luận chuyên ngành đến **Acceptance Criteria (AC)** và **Test Case (TC)** tự động trong mã nguồn NutriLens.

### Các tầng kiểm thử đã triển khai
1. **Unit Test (Kiểm thử đơn vị):**
   - **Backend:** Jest (`backend/tests/unit/*.test.js`) cho các hàm tính toán chỉ số sức khỏe, validator, hash, JWT, OTP, admin lock, baseline 14 ngày; Node test runner (`backend/test/foodRequestImageStorage.test.js`) cho logic lưu trữ ảnh yêu cầu món.
   - **Frontend:** Node test runner (`frontend/test/*.test.js`) cho `authSlice` (Redux), `calorieValidator`, `dateFormat`.
2. **Integration Test (Kiểm thử tích hợp):**
   - **Backend:** Jest + `mongodb-memory-server` (`backend/tests/integration/*.integration.test.js`) kiểm thử tương tác controller/service với MongoDB (Auth/Google OAuth, OTP rate-limit, Weight/Milestone 14 ngày, Notification, Approve/Reject FoodRequest).
3. **API Test (Kiểm thử hợp đồng & luồng API):**
   - **Backend:** Supertest + Express App + `mongodb-memory-server` (`backend/tests/api/*.test.js`) kiểm thử HTTP status, RBAC, IDOR, validation đầu vào dương/âm/biên trên toàn bộ 14 nhóm route.
   - **AI Service:** Pytest + FastAPI `TestClient` (`ai_service/test_main.py`) kiểm thử `/health`, `/predict` (JPG hợp lệ, MIME không hỗ trợ 415, ảnh lỗi 400), kết hợp bước kiểm tra model ONNX (`best_model.onnx` & `classes.json`) trong CI.
4. **E2E/UI Test (Kiểm thử giao diện đầu cuối):**
   - **Frontend:** Playwright (`frontend/e2e/*.spec.js`) kiểm thử các luồng giao diện User, Guest và Admin bằng API mock độc lập trong CI, cùng `live-backend.smoke.spec.js` kiểm tra thủ công với backend thật.
5. **Kiểm thử phi chức năng & Phân tích tĩnh (Performance / Security / Quality / Rate-limit):**
   - **Kiểm thử tải & hiệu năng (`npm run test:perf`):** Script đo latency (`p50`, `p95`, `p99`) và throughput (`req/s`) cho 3 API chính (`POST /api/auth/login`, `POST /api/food/scan`, `GET /api/food/meal-logs`) tại `backend/tests/performance/load-benchmark.js`, kèm script `k6` tại `backend/tests/performance/load.k6.js`.
   - Quét lỗ hổng phụ thuộc tự động trong CI (`npm audit` cho Frontend/Backend, `pip-audit` cho AI Service).
   - Quét rò rỉ bí mật (`gitleaks`) và phân tích tĩnh (`ESLint`, `Ruff`) lưu tại `docs/quality-reports/`.
   - Kiểm thử giới hạn tần suất (Rate-limiting HTTP 429) ở tầng Integration (`otpService.integration.test.js`, `weightController.integration.test.js`).

---

## 2. Môi trường và Cô lập dữ liệu kiểm thử

| Tầng | Công cụ / Môi trường | Cách cô lập dữ liệu |
|---|---|---|
| **Unit** | Jest, `node:test` | Không kết nối DB/mạng; mock thời gian và dịch vụ ngoài (mailer, storage). |
| **Integration** | Jest, `mongodb-memory-server` | DB in-memory riêng cho từng suite; xóa sạch collection sau mỗi test (`clearTestDatabase`). |
| **API** | Supertest, Express, `mongodb-memory-server` | Tạo user/admin/token riêng cho từng test case; không dùng dữ liệu production. |
| **AI Service** | Pytest, FastAPI `TestClient`, ONNX stub | Stub `onnxruntime.InferenceSession` trong bộ unit/contract; kiểm tra model thật ở bước CI riêng. |
| **E2E/UI** | Playwright, Vite dev server | Mock API qua `page.route('**/api/**')` trong CI; smoke test thật dùng tiền tố `e2e-` trên DB test riêng. |

---

## 3. Tỷ lệ tự động hóa & Bao phủ ca Dương / Âm / Biên

- **Tổng số test tự động hiện có:**
  - Backend Unit (Jest): **164** tests (9 suites) + Node test: **3** tests
  - Backend Integration (Jest): **73** tests (7 suites)
  - Backend API (Jest + Supertest): **79** tests (6 suites, đã gồm `UC18`, `UC59`, `UC63`, `UC98`)
  - AI Service (Pytest): **2** tests
  - Frontend Unit (`node:test`): **6** tests
  - Frontend E2E/UI (Playwright): **38** tests trong CI (10 files, gồm `UC18`, `UC42`, `UC48` mới bổ sung) + **1** smoke test chạy tay (`live-backend.smoke.spec.js`)
  - **Tổng cộng:** **365** test tự động / **366** tổng test ghi nhận (**~99,7% tự động hóa**, vượt ngưỡng ≥ 70%).
- **Bao phủ ca Âm & Biên:** Các test đều gắn nhãn rõ `[Dương]`, `[Âm]`, `[Biên]` kiểm tra đầu vào rỗng/sai định dạng, vượt ngưỡng (chiều cao 100–250 cm, cân nặng 20–300 kg, thời lượng ≤ 1440 phút, MET ≤ 30, tệp > 5 MB/sai MIME), chống IDOR (HTTP 403/404), khóa tài khoản, hết hạn OTP và giới hạn tần suất (HTTP 429).

---

## 4. Ma trận truy vết đầy đủ 103 Use Cases (`UC01`–`UC103`)

### Nhóm 1: Xác thực & Tài khoản (`UC01`–`UC09`)

| UC ID | Tên Use Case | AC ID | Test Case tiêu biểu (Dương / Âm / Biên) | Tầng | Vị trí file test |
|---|---|---|---|---|---|
| **UC01** | Đăng ký tài khoản bằng Email | AC-AUTH-01 | `TC-AUTH-POS-002`, `TC-AUTH-NEG-003`, `E2E-AUTH-005`, `E2E-AUTH-006` | Unit, API, E2E | `backend/tests/api/auth.test.js`, `frontend/e2e/auth.spec.js` |
| **UC02** | Xác thực Email bằng mã OTP | AC-AUTH-02 | `verify-otp & resend-otp`, `TC-INT-OTP-001..014` | Unit, Int, API | `backend/tests/integration/otpService.integration.test.js`, `backend/tests/api/remaining-routes.test.js` |
| **UC03** | Đăng ký tài khoản bằng Google | AC-AUTH-03 | `TC-AUTH-008`, `TC-AUTH-009` | Int | `backend/tests/integration/authController.integration.test.js` |
| **UC04** | Đăng nhập bằng Email | AC-AUTH-04 | `TC-AUTH-POS-001`, `TC-AUTH-LOCK-001`, `E2E-AUTH-001`, `E2E-AUTH-002` | Unit, API, E2E | `backend/tests/api/auth.test.js`, `frontend/e2e/auth.spec.js` |
| **UC05** | Đăng nhập bằng Google | AC-AUTH-05 | `TC-AUTH-008`, `TC-AUTH-009` | Int | `backend/tests/integration/authController.integration.test.js` |
| **UC06** | Đăng xuất | AC-AUTH-06 | `rotates refresh token... logout revokes`, `TC-FE-003` | Unit, API | `backend/tests/api/extended-flows.test.js`, `frontend/test/authSlice.test.js` |
| **UC07** | Yêu cầu khôi phục mật khẩu | AC-AUTH-07 | `TC-AUTH-006`, `TC-AUTH-006/007`, `E2E-FP-001` | Int, API, E2E | `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/forgot-password.spec.js` |
| **UC08** | Xác thực OTP khôi phục mật khẩu | AC-AUTH-08 | `TC-AUTH-006/007`, `E2E-FP-001`, `E2E-FP-002` | Int, API, E2E | `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/forgot-password.spec.js` |
| **UC09** | Đặt lại mật khẩu mới | AC-AUTH-09 | `TC-AUTH-007`, `TC-AUTH-006/007`, `E2E-FP-001` | Int, API, E2E | `backend/tests/integration/authController.integration.test.js`, `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/forgot-password.spec.js` |

### Nhóm 2: Hồ sơ sức khỏe, Mục tiêu dinh dưỡng & Cân nặng (`UC10`–`UC18`)

| UC ID | Tên Use Case | AC ID | Test Case tiêu biểu (Dương / Âm / Biên) | Tầng | Vị trí file test |
|---|---|---|---|---|---|
| **UC10** | Xem hồ sơ cá nhân và sức khỏe | AC-PROF-01 | `TC-PROFILE-POS-002`, `TC-PROFILE-NEG-001` | API, E2E | `backend/tests/api/profile-authz.test.js`, `frontend/e2e/profile.spec.js` |
| **UC11** | Cập nhật hồ sơ cá nhân và sức khỏe | AC-PROF-02 | `TC-PROFILE-POS-001`, `TC-PROFILE-NEG-002`, `TC-PROFILE-BOUND-001..003`, `E2E-PROFILE-001..003` | Unit, API, E2E | `backend/tests/api/profile-authz.test.js`, `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/profile.spec.js` |
| **UC12** | Xem chỉ số sức khỏe và đề xuất dinh dưỡng | AC-PROF-03 | `healthMetrics.test.js`, `nutritionGoalUtils.test.js`, `nutrition-goal/proposal` | Unit, API | `backend/tests/unit/healthMetrics.test.js`, `backend/tests/api/remaining-routes.test.js` |
| **UC13** | Chọn mục tiêu dinh dưỡng theo đề xuất | AC-PROF-04 | `nutritionGoalUtils.test.js`, `PUT /api/profile/nutrition-goal` | Unit, API | `backend/tests/unit/nutritionGoalUtils.test.js`, `backend/tests/api/remaining-routes.test.js` |
| **UC14** | Tùy chỉnh mục tiêu dinh dưỡng thủ công | AC-PROF-05 | `calorieValidator.test.js`, `nutritionGoalUtils.test.js`, `PUT /api/profile/nutrition-goal` | Unit, API | `backend/tests/unit/calorieValidator.test.js`, `frontend/test/utils.test.js`, `backend/tests/api/remaining-routes.test.js` |
| **UC15** | Xem lịch sử và biểu đồ cân nặng | AC-WGT-01 | `TC-WEIGHT-POS-001`, `getWeightLogs`, `E2E-WEIGHT-001` | Int, API, E2E | `backend/tests/integration/weightController.integration.test.js`, `backend/tests/api/profile-authz.test.js`, `frontend/e2e/weight-tracker.spec.js` |
| **UC16** | Ghi nhận và cập nhật cân nặng | AC-WGT-02 | `TC-WEIGHT-POS-001`, `TC-WEIGHT-NEG-001`, `TC-WEIGHT-BOUND-001..002`, `saveWeightLog`, `E2E-WEIGHT-001..002` | Unit, Int, API, E2E | `backend/tests/integration/weightController.integration.test.js`, `backend/tests/api/profile-authz.test.js`, `frontend/e2e/weight-tracker.spec.js` |
| **UC17** | Xóa bản ghi cân nặng | AC-WGT-03 | `TC-WEIGHT-NEG-002`, `deleteWeightLog` | Int, API | `backend/tests/integration/weightController.integration.test.js`, `backend/tests/api/profile-authz.test.js` |
| **UC18** | Thiết lập mốc cân nặng mới (chu kỳ 14 ngày) | AC-WGT-04 | `TC-WB-032`, `applyMilestoneWeight`, `TC-WEIGHT-MS-001..005`, `E2E-WEIGHT-003` | Unit, Int, API, E2E | `backend/tests/unit/weightBaselineUtils.test.js`, `backend/tests/integration/weightController.integration.test.js`, `backend/tests/api/profile-authz.test.js`, `frontend/e2e/weight-tracker.spec.js` |

### Nhóm 3: Thông báo & Quản trị người dùng (`UC19`–`UC25`)

| UC ID | Tên Use Case | AC ID | Test Case tiêu biểu (Dương / Âm / Biên) | Tầng | Vị trí file test |
|---|---|---|---|---|---|
| **UC19** | Xem danh sách và chi tiết thông báo | AC-NOTIF-01 | `notificationService.integration.test.js`, `remaining-routes.test.js`, `E2E-NOTIF-001` | Int, API, E2E | `backend/tests/integration/notificationService.integration.test.js`, `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/notifications.spec.js` |
| **UC20** | Đánh dấu thông báo đã đọc | AC-NOTIF-02 | `PATCH /api/notifications/:id/read`, `E2E-NOTIF-001` | API, E2E | `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/notifications.spec.js` |
| **UC21** | Đánh dấu tất cả thông báo đã đọc | AC-NOTIF-03 | `PATCH /api/notifications/read-all`, `E2E-NOTIF-001` | API, E2E | `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/notifications.spec.js` |
| **UC22** | Tra cứu và xem chi tiết tài khoản người dùng | AC-ADM-01 | `coverage-gaps.test.js`, `E2E-ADMIN-001`, `E2E-ADMIN-002` | API, E2E | `backend/tests/api/coverage-gaps.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC23** | Khóa tài khoản người dùng | AC-ADM-02 | `adminLock.test.js`, `TC-ADMIN-001/002` | Unit, API | `backend/tests/unit/adminLock.test.js`, `backend/tests/api/extended-flows.test.js` |
| **UC24** | Mở khóa tài khoản người dùng | AC-ADM-03 | `TC-ADMIN-001/002`, `coverage-gaps.test.js` (thiếu/sai minh chứng) | API | `backend/tests/api/extended-flows.test.js`, `backend/tests/api/coverage-gaps.test.js` |
| **UC25** | Tra cứu và xem chi tiết lịch sử thao tác | AC-ADM-04 | `GET /api/admin/users/action-logs` | API | `backend/tests/api/coverage-gaps.test.js` |

### Nhóm 4: Nhận diện AI, Bữa ăn & Yêu cầu món ăn (`UC26`–`UC35`)

| UC ID | Tên Use Case | AC ID | Test Case tiêu biểu (Dương / Âm / Biên) | Tầng | Vị trí file test |
|---|---|---|---|---|---|
| **UC26** | Nhận diện và xác nhận món ăn bằng hình ảnh | AC-FOOD-01 | `test_health_and_valid_jpeg_prediction`, `test_rejects_unsupported...`, `extended-flows.test.js`, `E2E-SCAN-001`, `E2E-SCAN-002` | API (AI+BE), E2E | `ai_service/test_main.py`, `backend/tests/api/extended-flows.test.js`, `frontend/e2e/food-scan.spec.js` |
| **UC27** | Tìm kiếm và chọn món ăn thủ công | AC-FOOD-02 | `GET /api/food/search` (active vs hidden) | API | `backend/tests/api/remaining-routes.test.js` |
| **UC28** | Ghi nhận bữa ăn vào nhật ký | AC-MEAL-01 | `TC-MEAL-POS-001`, `E2E-MEAL-001` | API, E2E | `backend/tests/api/exercise-meal.test.js`, `frontend/e2e/meal-exercise.spec.js` |
| **UC29** | Xem và lọc nhật ký bữa ăn | AC-MEAL-02 | `TC-MEAL-POS-002`, `TC-MEAL-NEG-002`, `E2E-MEAL-001`, `E2E-MEAL-002` | API, E2E | `backend/tests/api/exercise-meal.test.js`, `frontend/e2e/meal-exercise.spec.js` |
| **UC30** | Chỉnh sửa bản ghi bữa ăn | AC-MEAL-03 | `TC-MEAL-POS-002`, `TC-MEAL-NEG-004`, `E2E-MEAL-003` | API, E2E | `backend/tests/api/exercise-meal.test.js`, `frontend/e2e/meal-exercise.spec.js` |
| **UC31** | Xóa bản ghi bữa ăn | AC-MEAL-04 | `TC-MEAL-POS-002`, `TC-MEAL-NEG-001`, `E2E-MEAL-003` | API, E2E | `backend/tests/api/exercise-meal.test.js`, `frontend/e2e/meal-exercise.spec.js` |
| **UC32** | Gửi yêu cầu bổ sung món ăn mới | AC-REQ-01 | `foodRequestImageStorage.test.js`, `POST /api/food/requests` | Unit, API | `backend/test/foodRequestImageStorage.test.js`, `backend/tests/api/remaining-routes.test.js` |
| **UC33** | Gửi yêu cầu mở lại món ăn bị ẩn | AC-REQ-02 | `user gửi yêu cầu reopen` | API | `backend/tests/api/coverage-gaps.test.js` |
| **UC34** | Theo dõi danh sách yêu cầu món ăn đã gửi | AC-REQ-03 | `GET /api/food/requests` | API | `backend/tests/api/remaining-routes.test.js` |
| **UC35** | Chỉnh sửa và xóa yêu cầu bổ sung món ăn | AC-REQ-04 | `PATCH/DELETE /api/food/requests/:id` + chống IDOR | API | `backend/tests/api/remaining-routes.test.js` |

### Nhóm 5: Admin Quản lý món ăn, Nhóm món ăn & Duyệt yêu cầu (`UC36`–`UC48`)

| UC ID | Tên Use Case | AC ID | Test Case tiêu biểu (Dương / Âm / Biên) | Tầng | Vị trí file test |
|---|---|---|---|---|---|
| **UC36** | Tra cứu và xem chi tiết danh mục món ăn | AC-AFD-01 | `coverage-gaps.test.js`, `E2E-ADMIN-001` | API, E2E | `backend/tests/api/coverage-gaps.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC37** | Thêm món ăn mới | AC-AFD-02 | `TC-ADMIN-002/003/004`, `coverage-gaps.test.js` | API | `backend/tests/api/extended-flows.test.js`, `backend/tests/api/coverage-gaps.test.js` |
| **UC38** | Cập nhật thông tin món ăn | AC-AFD-03 | `TC-ADMIN-002/003/004` | API | `backend/tests/api/extended-flows.test.js` |
| **UC39** | Ẩn và hiển thị lại món ăn | AC-AFD-04 | `TC-ADMIN-002/003/004` | API | `backend/tests/api/extended-flows.test.js` |
| **UC40** | Xóa món ăn | AC-AFD-05 | `coverage-gaps.test.js` (chặn xóa món đang có MealLog) | API | `backend/tests/api/coverage-gaps.test.js` |
| **UC41** | Xem danh sách nhóm món ăn | AC-AGRP-01 | `GET /api/admin/foods/groups` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC42** | Thêm nhóm món ăn mới | AC-AGRP-02 | `POST /api/admin/foods/groups`, `E2E-ADMIN-008` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC43** | Cập nhật nhóm món ăn | AC-AGRP-03 | `PUT /api/admin/foods/groups/:id` | API | `backend/tests/api/extended-flows.test.js` |
| **UC44** | Xóa nhóm và chuyển món ăn sang nhóm đích | AC-AGRP-04 | `DELETE /api/admin/foods/groups/:id` | API | `backend/tests/api/extended-flows.test.js` |
| **UC45** | Tra cứu và xem chi tiết yêu cầu món ăn | AC-AREQ-01 | `adminFoodRequestRead.integration.test.js`, `E2E-ADMIN-001` | Int, E2E | `backend/tests/integration/adminFoodRequestRead.integration.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC46** | Duyệt yêu cầu bổ sung món ăn mới | AC-AREQ-02 | `approveFoodRequest.integration.test.js` (10 cases) | Int | `backend/tests/integration/approveFoodRequest.integration.test.js` |
| **UC47** | Duyệt yêu cầu mở lại món ăn bị ẩn | AC-AREQ-03 | `TC-INT-AFR-002`, `coverage-gaps.test.js` | Int, API | `backend/tests/integration/approveFoodRequest.integration.test.js`, `backend/tests/api/coverage-gaps.test.js` |
| **UC48** | Từ chối yêu cầu món ăn | AC-AREQ-04 | `rejectFoodRequest.integration.test.js` (5 cases), `E2E-ADMIN-009` | Int, E2E | `backend/tests/integration/rejectFoodRequest.integration.test.js`, `frontend/e2e/admin-surfaces.spec.js` |

### Nhóm 6: Bài tập, Nhật ký luyện tập & Admin Bài tập (`UC49`–`UC63`)

| UC ID | Tên Use Case | AC ID | Test Case tiêu biểu (Dương / Âm / Biên) | Tầng | Vị trí file test |
|---|---|---|---|---|---|
| **UC49** | Chọn bài tập và tính calories | AC-EX-01 | `POST /api/exercises/calculate` (cả thời lượng 0) | API | `backend/tests/api/remaining-routes.test.js` |
| **UC50** | Lưu nhật ký luyện tập | AC-EX-02 | `TC-EXERCISE-POS-001`, `coverage-gaps.test.js` (>24h/tương lai), `E2E-EXERCISE-003` | API, E2E | `backend/tests/api/exercise-meal.test.js`, `backend/tests/api/coverage-gaps.test.js`, `frontend/e2e/meal-exercise.spec.js` |
| **UC51** | Xem và lọc lịch sử tập luyện | AC-EX-03 | `TC-EXERCISE-POS-002`, `TC-EXERCISE-NEG-002`, `E2E-EXERCISE-003` | API, E2E | `backend/tests/api/exercise-meal.test.js`, `frontend/e2e/meal-exercise.spec.js` |
| **UC52** | Sửa bản ghi tập luyện | AC-EX-04 | `TC-EXERCISE-POS-002`, `TC-EXERCISE-NEG-003` | API | `backend/tests/api/exercise-meal.test.js` |
| **UC53** | Xóa bản ghi tập luyện | AC-EX-05 | `TC-EXERCISE-POS-002` | API | `backend/tests/api/exercise-meal.test.js` |
| **UC54** | Xem, tìm kiếm, lọc và sắp xếp danh sách bài tập | AC-EX-06 | `GET /api/exercises`, `E2E-EXERCISE-001`, `E2E-EXERCISE-002` | API, E2E | `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/meal-exercise.spec.js` |
| **UC55** | Xem thông tin bài tập và video hướng dẫn nếu có | AC-EX-07 | `GET /api/exercises` (trả metadata & videoUrl) | API | `backend/tests/api/remaining-routes.test.js` |
| **UC56** | Tạo bài tập cá nhân | AC-EX-08 | `POST /api/exercises/custom`, `coverage-gaps.test.js` (trùng tên), `E2E-EXERCISE-004` | API, E2E | `backend/tests/api/remaining-routes.test.js`, `backend/tests/api/coverage-gaps.test.js`, `frontend/e2e/meal-exercise.spec.js` |
| **UC57** | Xem danh sách bài tập cá nhân | AC-EX-09 | `GET /api/exercises`, `E2E-EXERCISE-004` | API, E2E | `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/meal-exercise.spec.js` |
| **UC58** | Xóa bài tập cá nhân | AC-EX-10 | `DELETE /api/exercises/custom/:id` (xóa cứng hoặc ẩn nếu đã có log) | API | `backend/tests/api/remaining-routes.test.js` |
| **UC59** | Admin xem, tìm/lọc và xem chi tiết bài tập hệ thống | AC-AEX-01 | `TC-ADMIN-005/006`, `UC59 [Dương] GET /api/admin/exercises`, `E2E-ADMIN-001` | API, E2E | `backend/tests/api/extended-flows.test.js`, `backend/tests/api/coverage-gaps.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC60** | Admin thêm bài tập hệ thống | AC-AEX-02 | `TC-ADMIN-005/006` (validate MET), `E2E-ADMIN-006` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC61** | Admin chỉnh sửa bài tập hệ thống | AC-AEX-03 | `TC-ADMIN-005/006` | API | `backend/tests/api/extended-flows.test.js` |
| **UC62** | Admin ẩn hoặc hiển thị lại bài tập hệ thống | AC-AEX-04 | `TC-ADMIN-005/006` | API | `backend/tests/api/extended-flows.test.js` |
| **UC63** | Admin xóa bài tập hệ thống | AC-AEX-05 | `TC-ADMIN-005/006`, `UC63 [Âm] chặn xóa bài tập đã có ExerciseLog` | API | `backend/tests/api/extended-flows.test.js`, `backend/tests/api/coverage-gaps.test.js` |

### Nhóm 7: Cộng đồng — Community (`UC64`–`UC80`)

| UC ID | Tên Use Case | AC ID | Test Case tiêu biểu (Dương / Âm / Biên) | Tầng | Vị trí file test |
|---|---|---|---|---|---|
| **UC64** | Tạo và đăng bài Community | AC-COM-01 | `TC-COM-001/002`, `E2E-COM-003` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC65** | Thêm bình luận | AC-COM-02 | `TC-COM-001/002`, `E2E-COM-003` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC66** | Sửa bình luận của mình | AC-COM-03 | `PUT /api/community/posts/:postId/comments/:commentId` + chống IDOR | API | `backend/tests/api/remaining-routes.test.js` |
| **UC67** | Xóa bình luận | AC-COM-04 | `DELETE /api/community/posts/:postId/comments/:commentId` + chống IDOR | API | `backend/tests/api/remaining-routes.test.js` |
| **UC68** | Thay đổi trạng thái thích bài đăng | AC-COM-05 | `TC-COM-001/002`, `TC-COM-003`, `E2E-COM-003` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC69** | Tìm kiếm, lọc chủ đề và sắp xếp bảng tin Community | AC-COM-06 | `TC-COM-007`, `E2E-COM-002` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC70** | Gửi báo cáo bài đăng Community | AC-COM-07 | `TC-COM-004` (ngăn report trùng) | API | `backend/tests/api/extended-flows.test.js` |
| **UC71** | Admin tải danh sách kiểm duyệt, lọc & xem chi tiết báo cáo | AC-ACOM-01 | `coverage-gaps.test.js`, `E2E-ADMIN-004` | API, E2E | `backend/tests/api/coverage-gaps.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC72** | Admin giữ bài đăng sau khi xem xét báo cáo | AC-ACOM-02 | `TC-COM-004` (keep) | API | `backend/tests/api/extended-flows.test.js` |
| **UC73** | Admin ẩn hoặc khôi phục bài đăng Community | AC-ACOM-03 | `TC-COM-005`, `TC-COM-004` (restore) | API | `backend/tests/api/extended-flows.test.js` |
| **UC74** | Xem danh sách bài đăng cá nhân | AC-COM-08 | `GET /api/community/posts?onlyMine=true`, `E2E-COM-002` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC75** | Chỉnh sửa bài đăng cá nhân | AC-COM-09 | `TC-COM-001/002`, `TC-COM-003` (IDOR) | API | `backend/tests/api/extended-flows.test.js` |
| **UC76** | Xóa bài đăng cá nhân | AC-COM-10 | `TC-COM-001/002`, `TC-COM-003` (IDOR) | API | `backend/tests/api/extended-flows.test.js` |
| **UC77** | User tải bảng tin công khai & xem thẻ bài đăng | AC-COM-11 | `E2E-COM-002`, `TC-COM-007` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC78** | Guest tải bảng tin công khai & xem thẻ bài đăng | AC-COM-12 | `TC-COM-007`, `E2E-COM-001`, `live-backend.smoke.spec.js` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC79** | User tìm kiếm, lọc chủ đề và sắp xếp bảng tin | AC-COM-06 | `E2E-COM-002` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC80** | Guest tìm kiếm, lọc chủ đề và sắp xếp bảng tin Community | AC-COM-13 | `E2E-COM-001` | E2E | `frontend/e2e/community-articles-trends.spec.js` |

### Nhóm 8: Blog Y khoa (`UC81`–`UC95`)

| UC ID | Tên Use Case | AC ID | Test Case tiêu biểu (Dương / Âm / Biên) | Tầng | Vị trí file test |
|---|---|---|---|---|---|
| **UC81** | User xem danh sách Blog công khai | AC-BLG-01 | `TC-BLOG-001/003/004`, `E2E-BLOG-001` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC82** | Guest xem danh sách Blog công khai | AC-BLG-02 | `TC-BLOG-001/003/004`, `live-backend.smoke.spec.js` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/live-backend.smoke.spec.js` |
| **UC83** | User mở và đọc nội dung chi tiết Blog | AC-BLG-03 | `POST /api/blog/:id/view`, `E2E-BLOG-001` | API, E2E | `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC84** | Guest mở và đọc nội dung chi tiết Blog | AC-BLG-04 | `TC-BLOG-001/003/004` (draft trả 404) | API | `backend/tests/api/extended-flows.test.js` |
| **UC85** | User tìm kiếm, lọc và sắp xếp bài viết Blog | AC-BLG-05 | `E2E-BLOG-001` | E2E | `frontend/e2e/community-articles-trends.spec.js` |
| **UC86** | Guest tìm kiếm, lọc và sắp xếp bài viết Blog | AC-BLG-06 | `GET /api/blog` (lọc/tìm kiếm public) | API | `backend/tests/api/extended-flows.test.js` |
| **UC87** | Admin xem, tìm/lọc và mở chi tiết bài viết Blog | AC-ABLG-01 | `TC-BLOG-001/003/004`, `E2E-ADMIN-001` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC88** | Admin tạo bài viết Blog và lưu nháp | AC-ABLG-02 | `TC-BLOG-001/003/004`, `E2E-ADMIN-003` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC89** | Admin tạo hoặc cập nhật bài viết Blog và xuất bản | AC-ABLG-03 | `TC-BLOG-002`, `E2E-ADMIN-007` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC90** | Admin ẩn, hiển thị lại hoặc khôi phục bài viết Blog | AC-ABLG-04 | `PATCH /api/admin/blog/:id/status` | API | `backend/tests/api/extended-flows.test.js` |
| **UC91** | Admin xóa bài viết Blog | AC-ABLG-05 | `TC-BLOG-002` (xóa mềm) | API | `backend/tests/api/extended-flows.test.js` |
| **UC92** | Admin cập nhật trạng thái bài viết Blog hàng loạt | AC-ABLG-06 | `coverage-gaps.test.js` (`bulk-status`), `E2E-ADMIN-007` | API, E2E | `backend/tests/api/coverage-gaps.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC93** | Thay đổi trạng thái yêu thích bài viết Blog | AC-BLG-07 | `POST /api/blog/:id/favorite`, `E2E-BLOG-001` | API, E2E | `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC94** | Tải và xem danh sách bài viết Blog yêu thích | AC-BLG-08 | `E2E-BLOG-001` (`/articles/favorites`) | E2E | `frontend/e2e/community-articles-trends.spec.js` |
| **UC95** | Mở bài viết từ danh sách yêu thích | AC-BLG-09 | `E2E-BLOG-001` | E2E | `frontend/e2e/community-articles-trends.spec.js` |

### Nhóm 9: Dashboard & Thống kê (`UC96`–`UC103`)

| UC ID | Tên Use Case | AC ID | Test Case tiêu biểu (Dương / Âm / Biên) | Tầng | Vị trí file test |
|---|---|---|---|---|---|
| **UC96** | Xem Dashboard theo ngày (User) | AC-STAT-01 | `GET /api/profile/dashboard-stats`, `E2E-AUTH-001` | API, E2E | `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/auth.spec.js` |
| **UC97** | Xem thống kê "Chỉ số & Xu hướng" (User) | AC-STAT-02 | `TC-AN-002` (7d, period lạ), `E2E-TRENDS-001` | API, E2E | `backend/tests/api/extended-flows.test.js`, `frontend/e2e/community-articles-trends.spec.js` |
| **UC98** | Xem Dashboard quản trị trong ngày (Admin) | AC-ASTAT-01 | `UC98 [Dương/Âm] tổng hợp dữ liệu trong ngày`, `E2E-AUTH-004`, `E2E-ADMIN-001` | API, E2E | `backend/tests/api/coverage-gaps.test.js`, `frontend/e2e/auth.spec.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC99** | Xem thống kê người dùng (Admin) | AC-ASTAT-02 | `remaining-routes.test.js`, `E2E-ADMIN-005` | API, E2E | `backend/tests/api/remaining-routes.test.js`, `frontend/e2e/admin-surfaces.spec.js` |
| **UC100** | Xem thống kê món ăn (Admin) | AC-ASTAT-03 | `TC-AN-001/003` (validate ngày sai) | API | `backend/tests/api/extended-flows.test.js` |
| **UC101** | Xem thống kê bài tập (Admin) | AC-ASTAT-04 | `GET /api/admin/exercises/analytics` | API | `backend/tests/api/remaining-routes.test.js` |
| **UC102** | Xem thống kê Blog (Admin) | AC-ASTAT-05 | `GET /api/admin/blog/analytics` | API | `backend/tests/api/remaining-routes.test.js` |
| **UC103** | Xem thống kê Community (Admin) | AC-ASTAT-06 | `GET /api/admin/community/analytics` | API | `backend/tests/api/remaining-routes.test.js` |

---

## 5. Tổng hợp kết quả kiểm thử & Độ phủ mã nguồn

- **Backend Coverage (`npm run test:coverage:all` tại `backend/`):**
  - Phạm vi đo (`collectCoverageFrom` trong `backend/jest.config.js`): Nhóm mô-đun cốt lõi (`src/utils/**` trừ `mailer.js` và `aiService.js`, `otpService.js`, `notificationService.js`, `adminFoodRequestController.js`, `weightController.js`, `authController.js`).
  - Kết quả: **Statements 81.87%**, **Branches 73.85%**, **Functions 86.48%**, **Lines 83.37%** (22/22 suites, **316/316** tests pass — đều vượt ngưỡng ≥ 70%).
  - Báo cáo HTML/LCOV được xuất tại `backend/coverage/all/index.html` và upload artifact trên GitHub Actions.
- **Lưu ý để hoàn tất hồ sơ bảo vệ:**
  - Cập nhật đường dẫn run GitHub Actions xanh 100% của commit cuối cùng vào `CI_CD_STAGING_VALIDATION.md`.
