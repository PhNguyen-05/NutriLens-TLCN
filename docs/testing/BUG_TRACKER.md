# Bug Tracker — NutriLens

## Trạng thái kiểm kê

- **Critical/Blocker đang được ghi nhận trong tracker này: 0.** Đây là số lỗi đã được ghi nhận và phân loại trong repo, không thay cho xác nhận triage toàn hệ thống từ nhóm/Issue tracker.
- **Nguồn kiểm tra:** mã nguồn và test trong repo; chưa có export GitHub Issues/Jira để đối chiếu lỗi bên ngoài repo.
- **Bằng chứng CI gần nhất đã xác minh:** GitHub Actions run **#13**, commit **`5b6a364`**, trạng thái **Success**. Artifacts: Backend **16 suites / 237 tests pass**, AI **2 passed**, Frontend **13 passed / 0 failed**. Các test case bổ sung sau run này đã pass local (API 53 tests, frontend unit 5 tests); cần push để có run CI mới bao gồm chúng. URL đầy đủ chưa được cung cấp.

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
| BUG-TEST-001 | Lỗi test harness: mock Google verifier không trả Promise/reject nên credential sai tạo TypeError `ticket.getPayload`; cập nhật mock để reject `invalid Google credential` và xác nhận nhánh HTTP 401. Không phải lỗi production đã xác nhận. | Low (test tooling) | Regression Verified | `TC-AUTH-009` — `backend/tests/integration/authController.integration.test.js` | `npm run test:coverage`: 16 suites, 237 tests pass; coverage 80.21% statements / 70.53% branches / 81.61% lines. CI run #13, commit `5b6a364`: Success; artifacts backend, AI và E2E đều có kết quả pass. |

Các test hồi quy chức năng đã có nhưng **không được ghi là lỗi production đã sửa nếu chưa có bug report tương ứng**:

| Hành vi được bảo vệ | Regression test |
|---|---|
| Reset password từ chối token sai, đổi password hợp lệ và thu hồi refresh sessions | `TC-AUTH-007` — `backend/tests/integration/authController.integration.test.js` |
| Từ chối Google credential sai, chấp nhận luồng Google hợp lệ theo chính sách disclaimer | `TC-AUTH-008`, `TC-AUTH-009` — `backend/tests/integration/authController.integration.test.js` |
| Từ chối weight date sai, future date và bước nhảy cân nặng bất thường | các test `saveWeightLog [Âm/Biên]` — `backend/tests/integration/weightController.integration.test.js` |
| Giới hạn số lần ghi đè weight log trong ngày | `saveWeightLog [Biên] chặn lần cập nhật vượt quá giới hạn trong ngày` — `backend/tests/integration/weightController.integration.test.js` |

## Bằng chứng CI cuối

- Workflow: `.github/workflows/ci.yml`
- GitHub Actions run: **#13**, commit **`5b6a364`** (ảnh do người dùng cung cấp; điền URL đầy đủ từ thanh địa chỉ nếu cần liên kết trực tiếp).
- Kết quả gần nhất đã xác minh: **Success**; Backend **16 suites / 237 tests**, AI **2 tests**, Frontend **13 E2E tests** đều pass. Run này trước phần test bổ sung mới.
- Artifacts đã tải và kiểm tra: backend có log và coverage HTML; AI có pytest log + JUnit XML; frontend có Playwright log + HTML report.
- Test mới hiện pass local: Backend API **53 tests**, Frontend unit **5 tests**. Workflow đã được cập nhật để chạy frontend unit; cần push và chạy CI lại trước khi ghi bằng chứng cuối cho các test này.
- Còn lại để chốt tracker: nhóm xác nhận triage `0 Critical/Blocker` và thêm URL đầy đủ của CI run mới.
