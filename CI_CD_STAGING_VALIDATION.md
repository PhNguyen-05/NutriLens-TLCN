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
