# NutriLens - CI/CD Staging Validation

## 1. Mục tiêu

Ghi nhận quá trình kiểm thử tự động CI/CD của NutriLens trên môi trường Staging.

## 2. Pipeline

| Stage | Nội dung |
|---|---|
| 1 | Frontend - Lint and Build |
| 2 | Backend - Unit Tests and Coverage |
| 3 | AI Service - Model Validation |
| 4 | Dependency Security Scan |
| 5 | Docker Build - Backend, Frontend, AI Service |
| 6 | Deploy Staging |
| 7 | Staging Health Check |

## 3. Staging Services

| Service | URL |
|---|---|
| Backend | https://nutrilens-backend-staging.onrender.com |
| AI Service | https://nutrilens-ai-staging.onrender.com |

## 4. Lịch sử kiểm thử

| Lượt | Commit | GitHub Event | Render Trigger | Backend | AI Service | Pipeline |
|---|---|---|---|---|---|---|
| 1 | d3884fe | Push | API | Deployed | Deployed | 7/7 Passed |
| 2 | 1ede0b5 | Push | API | Deployed | Deployed | 7/7 Passed |
| 3 | a666110 | Push | API | Deployed | Deployed | 7/7 Passed |
| 4 | 8efcc53 | Push | API | Deployed | Deployed | 7/7 Passed |
| 5 | 356ab7d | Push | API | Deployed | Deployed | 7/7 Passed |

## 5. Tiêu chí xác nhận

- Các giai đoạn CI và Docker Build phải thành công.
- Backend và AI Service được triển khai qua Render API.
- Render xác nhận deploy ở trạng thái Live.
- Hai endpoint /health trả HTTP 200.
- Phản hồi JSON có trường status bằng ok.

## 6. Ghi chú

Các lượt kiểm thử tiếp theo sẽ được ghi nhận sau khi hoàn thành thực tế trên GitHub Actions và Render.

## 7. Cấu hình sau hợp nhất

Sơ đồ dưới đây mô tả luồng chức năng của workflow sau khi hợp nhất.

![Sơ đồ pipeline NutriLens](docs/testing/ci-pipeline.svg)

### Phạm vi

Frontend chạy unit, E2E, lint và build. Backend chạy unit, integration, API và Node test, sau đó tạo báo cáo coverage. AI Service chạy pytest và kiểm tra model.

Docker Build tạo image cho ba thành phần. Deploy Staging chỉ áp dụng cho nhánh staging và kích hoạt Backend cùng AI Service trên Render theo commit. Health Check kiểm tra hai dịch vụ sau khi triển khai. Workflow không chuyển image từ job build sang Render.

Các test lưu trữ riêng đã được bỏ theo lựa chọn phạm vi kiểm thử. Bộ Node còn lại kiểm tra luồng lưu trữ ảnh yêu cầu món ăn bằng mock.

### Xác minh cục bộ

Đã kiểm tra khóa YAML không trùng và các quan hệ phụ thuộc giữa job hợp lệ. Đã chạy chọn lọc 127 test Jest chức năng trong bản cài tạm, 3 test Node dùng chung, 4 test tiện ích frontend và 2 test pytest AI. Các test đã chọn đều thành công. Pytest có một cảnh báo từ thư viện TestClient.

Đây là kết quả kiểm tra cục bộ. Chưa có lần chạy GitHub Actions mới, chưa xác minh toàn bộ integration, API, E2E, Docker Build hay deploy và health trên staging. Giữ các kết quả cũ ở phần lịch sử. Bổ sung liên kết, commit và kết quả thực tế khi có lần chạy CI mới.

Backend health hiện trả trạng thái dịch vụ và chưa kiểm tra lại kết nối MongoDB ở mỗi lần gọi. Lint frontend hiện được cấu hình không chặn pipeline khi thất bại.

## 8. Đối chiếu mốc kiểm thử Nguyễn

Mốc lịch sử được lưu tại [nguyen-test-baseline.json](docs/testing/nguyen-test-baseline.json). Số lượng test lấy từ ma trận truy vết ở commit 3495aba. Các tỷ lệ và số dòng coverage lấy từ HTML ở commit 5b6a364. Tài liệu cũ không ghi ID lần chạy GitHub Actions.

CI thu kết quả máy đọc được của từng nhóm và so sánh với các chỉ số lịch sử đã có. Nếu có sai lệch hoặc thiếu kết quả, job đối chiếu thất bại và các chặng phụ thuộc không tiếp tục. Báo cáo đối chiếu được lưu trong artifact tương ứng.

Coverage gốc ghi Statements 80,21% (677/844), Branches 70,53% (572/811), Functions 86,48% (64/74) và Lines 81,61% (648/794). Tỷ lệ Functions trong HTML dùng cách hiển thị 86,48%.

Phiên bản Node 22 và Python 3.11 của các job kiểm thử được chọn theo workflow cũ của Nguyễn. Image Docker vẫn dùng phiên bản khai báo trong Dockerfile. Phiên bản dependency và một số mã thiết lập đã thay đổi nên cần lần chạy CI thực tế để biết có khớp hoàn toàn hay không.

Thời gian chạy và số liệu Node test riêng không có mốc được ghi trong báo cáo cũ. Chúng không được dùng làm điều kiện so sánh. Các chỉ số chưa được ghi trong báo cáo cũ không được suy đoán.
