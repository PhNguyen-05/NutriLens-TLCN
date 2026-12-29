CODING CONVENTION – NUTRILENS
1. Mục đích và nguyên tắc chung
- Thống nhất cách trình bày mã nguồn giữa các thành phần của NutriLens.
- Ưu tiên tính rõ ràng, dễ bảo trì và nhất quán với kiến trúc hiện tại.
- Không thay đổi logic nghiệp vụ, hợp đồng API hoặc dữ liệu chỉ để làm sạch cảnh báo của công cụ.
- Không tự động sửa hàng loạt bằng formatter hoặc linter nếu chưa xem xét diff và tác động.
- Không sửa hoặc xóa kiểm thử chỉ nhằm làm giảm số lượng cảnh báo.
2. Quy tắc định dạng chung – EditorConfig
Các quy tắc được khai báo trong .editorconfig ở thư mục gốc:
- Encoding UTF-8; không tự ý đổi encoding của file đang có.
- Kiểu xuống dòng CRLF theo cấu hình repository hiện tại.
- File có newline ở cuối.
- Loại bỏ khoảng trắng thừa cuối dòng; Markdown được giữ trailing whitespace theo cấu hình riêng.
- JavaScript, JSX, CJS, MJS và JSON: thụt lề 2 dấu cách.
- YAML/YML: thụt lề 2 dấu cách.
- Python: thụt lề 4 dấu cách.
- Không chạy công cụ chuyển newline hoặc format toàn bộ repository khi chưa kiểm tra diff.
3. JavaScript và React – Frontend
- Dùng ESLint hiện có trong frontend/eslint.config.js; chạy kiểm tra bằng npm run lint tại thư mục frontend.
- Tên biến và hàm dùng camelCase; component React và class dùng PascalCase; hằng số cấu hình cố định có thể dùng UPPER_SNAKE_CASE.
- Component nên có trách nhiệm rõ ràng; tránh gom nhiều luồng giao diện không liên quan vào một component.
- Tuân thủ Rules of Hooks: gọi Hooks ở cấp cao nhất của component/custom hook, không gọi có điều kiện hoặc trong vòng lặp.
- Khai báo dependency của useEffect, useMemo và useCallback có chủ đích; không bỏ dependency chỉ để làm ESLint hết cảnh báo.
- Không dùng eslint --fix trên toàn dự án nếu chưa xem trước tác động và diff.
- Không thay đổi các file test hoặc cấu hình Playwright chỉ để xử lý cảnh báo lint.
4. JavaScript – Backend Node.js/Express
- Backend hiện sử dụng CommonJS (type: commonjs); dùng require/module.exports nhất quán với cấu trúc hiện tại.
- Tên biến và hàm dùng camelCase; class/model constructor dùng PascalCase; hằng số cấu hình phù hợp dùng UPPER_SNAKE_CASE.
- Tôn trọng cách phân lớp hiện hữu của dự án, gồm routes, controllers, middleware, models và utils ở những vị trí đã có.
- Route ánh xạ endpoint và middleware; controller điều phối request/response; model chịu trách nhiệm truy cập dữ liệu theo schema hiện tại; utility chứa logic dùng chung phù hợp.
- Kiểm tra đầu vào và xử lý lỗi theo cơ chế hiện có; không trả stack trace hoặc thông tin bí mật cho client.
- Không đổi tên API, cấu trúc response, quy tắc xác thực hoặc thao tác dữ liệu để xử lý cảnh báo mà chưa đánh giá tương thích.
- ESLint Backend sử dụng backend/eslint.config.cjs; script npm run lint chạy eslint src, giới hạn ở backend/src/**/*.js.
- Cấu hình hiện tại không đưa backend/tests, backend/scripts hoặc cấu hình Jest vào phạm vi ESLint.
5. Python – AI Service FastAPI
- Phiên bản mục tiêu của dự án là Python 3.12.
- Tên module, hàm và biến dùng snake_case; class dùng PascalCase; hằng số dùng UPPER_SNAKE_CASE.
- Thụt lề 4 dấu cách; line length 88 ký tự theo ai_service/ruff.toml.
- Sắp xếp import theo Ruff; hạn chế import không dùng và biến không dùng.
- Dùng type hint khi giúp làm rõ dữ liệu vào/ra và giao diện hàm.
- Xử lý lỗi endpoint bằng cơ chế exception phù hợp FastAPI; không làm lộ đường dẫn nội bộ, stack trace hoặc secret.
- Không thay đổi preprocessing ảnh, ngưỡng nhận diện, thứ tự lớp, hợp đồng endpoint hoặc cấu hình ONNX chỉ nhằm xử lý format/lint.
- Ruff được ghim trong ai_service/requirements-dev.txt; công cụ phát triển nên chạy trong môi trường riêng, không cài đè vào môi trường .venv phục vụ runtime AI Service.
- Lệnh kiểm tra: ruff check ai_service và ruff format --check ai_service. Chỉ chạy formatter sau khi đã rà soát diff và được nhóm chấp thuận.
6. Kiểm thử
- Giữ riêng các lớp kiểm thử hiện có: Unit Test, Integration Test, API Test và kiểm thử E2E theo từng thành phần.
- Backend dùng các script Jest hiện có trong backend/package.json, gồm test:unit, test:integration, test:api và các script coverage.
- Frontend dùng script kiểm thử hiện có, gồm unit test và Playwright E2E theo cấu hình repository.
- AI Service dùng pytest với file kiểm thử hiện có, bao gồm ai_service/test_main.py.
- Không sửa, xóa, đổi tên hoặc bỏ qua test để làm cho lint/format đạt trạng thái xanh.
- Khi thay đổi logic nghiệp vụ, chạy các lớp test liên quan và kiểm tra ảnh hưởng tới API, luồng người dùng và dữ liệu.
7. Quản lý secret và biến môi trường
- Không commit .env, .env.local, .env.production, .env.docker.staging hoặc file chứa credential thật.
- Chỉ commit .env.example với giá trị minh họa không thể dùng làm credential.
- Secret triển khai được quản lý qua biến môi trường của nền tảng triển khai hoặc GitHub Actions Secrets khi cần; không ghi giá trị secret vào source, log, báo cáo hoặc ảnh chụp minh chứng.
- Chạy Gitleaks với chế độ redact khi tạo báo cáo; không sao chép nội dung Secret hoặc Match vào tài liệu.
- Mỗi ngoại lệ Gitleaks phải có phạm vi hẹp, có lý do và được xác minh; không dùng allowlist rộng theo rule để che toàn bộ phát hiện.
- Khi nghi ngờ credential thật đã bị commit, thực hiện quy trình đánh giá và luân chuyển credential theo phê duyệt của người quản trị; không tự ý sửa lịch sử Git hoặc thay secret môi trường đang chạy.
8. Quy trình trước khi commit và review
- Chạy các lệnh kiểm tra phù hợp với phần mã nguồn đã thay đổi.
- Xem git status --short, git diff --check và toàn bộ staged diff.
- Xác nhận không đưa file môi trường, secret, dữ liệu thật, model hoặc artifact không cần thiết vào commit.
- Không commit file test của thành viên khác nếu thay đổi không thuộc phạm vi được thống nhất.
- Ghi nhận các cảnh báo còn tồn tại thay vì tắt rule hoặc làm sai lệch báo cáo.
9. Công cụ và vị trí cấu hình
| Công cụ | Vị trí cấu hình | Cách sử dụng |
|---|---|---|
| EditorConfig | `.editorconfig` | Quy định encoding, kiểu xuống dòng và thụt lề thống nhất |
| ESLint Frontend | `frontend/eslint.config.js` | Chạy `npm run lint` tại thư mục `frontend` |
| ESLint Backend | `backend/eslint.config.cjs` | Chạy `npm run lint` tại thư mục `backend` |
| Ruff | `ai_service/ruff.toml`, `ai_service/requirements-dev.txt` | Chạy `ruff check ai_service` và `ruff format --check ai_service` |
| Gitleaks | `gitleaks.toml` | Quét working tree và lịch sử Git; sử dụng chế độ `--redact` để che giá trị secret trong báo cáo |