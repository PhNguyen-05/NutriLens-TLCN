# Bug Tracker — NutriLens

## 1. Trạng thái kiểm kê tại thời điểm bảo vệ

- **Critical / Blocker còn tồn tại:** **0**
- **High / Medium còn tồn tại:** **0**
- **Low / Test tooling:** **0** (đã xác minh sửa và pass regression test)
- **Nguồn kiểm tra:** Mã nguồn, bộ kiểm thử tự động trong repository (`backend/tests/`, `backend/test/`, `frontend/test/`, `frontend/e2e/`, `ai_service/test_main.py`), báo cáo phân tích tĩnh (`docs/quality-reports/`), và CI workflow (`.github/workflows/ci.yml`).

---

## 2. Vòng đời xử lý lỗi (Defect Lifecycle)

`Reported → Triaged → In Progress → Fixed → Regression Verified → Closed`

1. **Reported:** Ghi nhận mã lỗi (`BUG-...`), môi trường, bước tái hiện, kết quả thực tế và kết quả mong đợi.
2. **Triaged:** Phân loại mức độ nghiêm trọng (**Blocker / Critical / High / Medium / Low**), xác định module, người phụ trách và phạm vi ảnh hưởng dữ liệu/bảo mật.
3. **In Progress:** Tạo nhánh/commit sửa lỗi và bổ sung test case tái hiện lỗi (nếu chưa có).
4. **Fixed:** Hoàn tất bản sửa lỗi trên nhánh làm việc; không đóng lỗi ở bước này.
5. **Regression Verified:** Chạy lại test hồi quy liên kết và toàn bộ bộ test tự động liên quan để xác nhận không phát sinh lỗi mới.
6. **Closed:** Xác nhận lỗi đã được xử lý triệt để, bằng chứng pass đầy đủ.

### Quy ước mức độ nghiêm trọng (Severity)

- **Blocker:** Không thể sử dụng luồng trọng yếu, không thể build/deploy/kiểm thử và chưa có cách khắc phục tạm thời.
- **Critical:** Mất dữ liệu, rò rỉ dữ liệu nhạy cảm, vượt quyền truy cập (IDOR/Auth bypass) hoặc sập dịch vụ diện rộng.
- **High:** Chức năng chính sai nghiệp vụ nhưng có hướng xử lý tạm thời hoặc chỉ ảnh hưởng một nhánh cụ thể.
- **Medium / Low:** Lỗi giao diện nhỏ, thông báo chưa tối ưu hoặc lỗi công cụ kiểm thử (test harness).

---

## 3. Danh sách lỗi đã ghi nhận và xử lý

| ID | Mô tả lỗi & nguyên nhân | Severity | Trạng thái | Commit / PR sửa | Regression Test | Bằng chứng xác minh |
|---|---|---|---|---|---|---|
| **BUG-001** | Trong `authController.integration.test.js`, mock Google OAuth verifier không trả về Promise reject khi credential sai, gây `TypeError: ticket.getPayload` thay vì nhánh HTTP 401. | Low (Test tooling) | **Closed** | `3495aba` / `0b63648` | `TC-AUTH-009` — `backend/tests/integration/authController.integration.test.js` | Bộ integration & coverage backend pass 100%. |
| **BUG-002** | Mock API ở một số luồng E2E chưa khớp hoàn toàn cấu trúc response của frontend (`admin-surfaces` / `community`), dẫn tới sai lệch trạng thái hiển thị khi chạy Playwright. | Medium | **Closed** | `0b63648` | `E2E-ADMIN-001..007`, `E2E-COM-001..003` — `frontend/e2e/` | Toàn bộ Playwright E2E pass 100%. |
| **BUG-003** | Bổ sung kiểm thử cho các nhánh xử lý lỗi ở `exerciseController.js` (thời lượng > 24h, ngày tương lai, trùng tên bài tập cá nhân không phân biệt hoa thường) phát hiện thiếu guard chuẩn hóa/validation ở một số nhánh biên. | High | **Closed** | `750dde5` | `backend/tests/api/coverage-gaps.test.js` (các test `exerciseController`) | `coverage-gaps.test.js` (9/9) và `test:coverage:all` pass 100%. |

---

## 4. Danh sách Regression Test bảo vệ các luồng trọng yếu

| Hành vi trọng yếu được bảo vệ | Regression Test | Tầng |
|---|---|---|
| Reset password từ chối token sai, đổi mật khẩu hợp lệ và thu hồi toàn bộ refresh sessions cũ | `TC-AUTH-007` — `backend/tests/integration/authController.integration.test.js` | Integration |
| Google OAuth từ chối credential sai (HTTP 401), xử lý đúng chính sách health disclaimer | `TC-AUTH-008`, `TC-AUTH-009` — `backend/tests/integration/authController.integration.test.js` | Integration |
| Chặn đăng nhập khi tài khoản bị khóa và xoay vòng refresh token chống replay | `TC-AUTH-LOCK-001`, `extended-flows.test.js` — `backend/tests/api/` | API |
| Chống IDOR trên Profile, MealLog, ExerciseLog, WeightLog, FoodRequest, Community Comment/Post, Notification | `profile-authz.test.js`, `exercise-meal.test.js`, `remaining-routes.test.js`, `extended-flows.test.js` | API |
| Validate cân nặng 20–300 kg, chặn ngày tương lai, bước nhảy bất thường, giới hạn 5 lần/ngày và chu kỳ mốc 14 ngày (`UC18`) | `weightController.integration.test.js`, `profile-authz.test.js` (`TC-WEIGHT-MS-001..005`), `weight-tracker.spec.js` (`E2E-WEIGHT-001..003`) | Integration / API / E2E |
| Rollback/bảo toàn dữ liệu khi duyệt hoặc từ chối Food Request, không cho xóa món đang có MealLog | `approveFoodRequest.integration.test.js`, `rejectFoodRequest.integration.test.js`, `coverage-gaps.test.js` | Integration / API |
| AI Service từ chối MIME không hỗ trợ (HTTP 415), ảnh hỏng (HTTP 400) và backend xử lý lỗi kết nối AI (HTTP 502) | `ai_service/test_main.py`, `extended-flows.test.js`, `food-scan.spec.js` (`E2E-SCAN-002`) | API / E2E |
