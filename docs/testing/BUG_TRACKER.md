# Bug Tracker — NutriLens

## Trạng thái kiểm kê

- **Critical/Blocker đang được ghi nhận trong tracker này: 0.** Đây là số lỗi đã được ghi nhận và phân loại trong repo, không thay cho xác nhận triage toàn hệ thống từ nhóm/Issue tracker.
- **Nguồn kiểm tra:** mã nguồn và test trong repo; chưa có export GitHub Issues/Jira để đối chiếu lỗi bên ngoài repo.
- **Bằng chứng test mới nhất được cung cấp:** Backend unit **164/164**, integration **73/73**, API **62/62**, coverage **237/237**; AI **2/2**; Frontend unit **6/6**, E2E **19/19**. Các gói có log, JUnit/Playwright report và backend HTML coverage. ZIP không chứa số run hoặc URL Actions; bổ sung link run cụ thể để truy vết CI trực tiếp.

## Vòng đời lỗi

`Reported → Triaged → In Progress → Fixed → Regression Verified → Closed`

1. **Reported:** tạo mã BUG duy nhất, ghi cách tái hiện, môi trường, kết quả thực tế và mong đợi.
2. **Triaged:** xác định severity, priority, module, owner và test case tái hiện; rà ảnh hưởng dữ liệu/bảo mật.
3. **In Progress:** liên kết nhánh/commit hoặc PR đang sửa.
4. **Fixed:** ghi commit/PR chứa bản sửa; chưa đóng lỗi ở bước này.
5. **Regression Verified:** chạy test hồi quy liên kết và bộ CI liên quan; lưu run URL/artifact.
6. **Closed:** owner xác nhận bản sửa trên đúng môi trường và bằng chứng pass được đính kèm.

Severity:

- **Critical:** mất dữ liệu, lộ dữ liệu/chiếm quyền nghiêm trọng, hoặc hệ thống chính ngừng hoạt động diện rộng.
- **Blocker:** không thể dùng luồng trọng yếu hoặc không thể phát hành/kiểm thử, chưa có workaround.
- **High / Medium / Low:** giảm dần theo ảnh hưởng, phạm vi và workaround.

## Danh sách lỗi

| ID | Loại / mô tả | Severity | Trạng thái | Regression test | Bằng chứng sửa/xác minh |
|---|---|---|---|---|---|
| BUG-TEST-001 | Lỗi test harness: mock Google verifier không trả Promise/reject nên credential sai tạo TypeError `ticket.getPayload`; cập nhật mock để reject `invalid Google credential` và xác nhận nhánh HTTP 401. Không phải lỗi production đã xác nhận. | Low (test tooling) | Regression Verified | `TC-AUTH-009` — `backend/tests/integration/authController.integration.test.js` | Backend coverage 16 suites/237 tests pass; 80.21% statements / 70.53% branches / 81.61% lines. Evidence ZIP mới nhất tiếp tục ghi backend, AI và frontend pass. |

Các test hồi quy chức năng đã có nhưng **không được ghi là lỗi production đã sửa nếu chưa có bug report tương ứng**:

| Hành vi được bảo vệ | Regression test |
|---|---|
| Reset password từ chối token sai, đổi password hợp lệ và thu hồi refresh sessions | `TC-AUTH-007` — `backend/tests/integration/authController.integration.test.js` |
| Từ chối Google credential sai, chấp nhận luồng Google hợp lệ theo chính sách disclaimer | `TC-AUTH-008`, `TC-AUTH-009` — `backend/tests/integration/authController.integration.test.js` |
| Từ chối weight date sai, future date và bước nhảy cân nặng bất thường | các test `saveWeightLog [Âm/Biên]` — `backend/tests/integration/weightController.integration.test.js` |
| Giới hạn số lần ghi đè weight log trong ngày | `saveWeightLog [Biên] chặn lần cập nhật vượt quá giới hạn trong ngày` — `backend/tests/integration/weightController.integration.test.js` |

## Bằng chứng CI cuối

- Workflow: `.github/workflows/ci.yml`
- Evidence ZIP mới nhất được kiểm tra: backend unit **164**, integration **73**, API **62**, coverage **237** test pass; AI **2** test pass; frontend unit **6** và E2E **19** test pass.
- Artifacts gồm backend log + coverage HTML, AI pytest log + JUnit XML, frontend unit/E2E log + Playwright HTML report.
- ZIP không ghi số run, commit SHA hoặc URL Actions. Cần dán URL run cuối vào đây để bằng chứng truy vết hoàn chỉnh.
- Tracker ghi nhận `0 Critical/Blocker`; nhóm vẫn cần xác nhận số này với Issue tracker ngoài repo nếu có.
