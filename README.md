# NutriLens - Hệ thống theo dõi sức khỏe và dinh dưỡng dựa trên công nghệ nhận diện hình ảnh món ăn


## 📖 Giới thiệu dự án
NutriLens là một ứng dụng web giúp người dùng theo dõi sức khỏe, quản lý dinh dưỡng và ghi nhận hoạt động thể chất. Điểm nổi bật của hệ thống là khả năng tự động nhận diện món ăn từ hình ảnh thông qua mô hình học sâu (Deep Learning/CNN), từ đó ước tính lượng calo và thành phần dinh dưỡng (Protein, Carb, Fat) một cách nhanh chóng[cite: 5].


## 👥 Đội ngũ phát triển
*   **Sinh viên thực hiện:** 
    *   Nguyễn Thị Hoàng Kim (MSSV: 23110248)
    *   Trần Hồ Phương Nguyên (MSSV: 23110271)


## 🛠 Công nghệ sử dụng
Hệ thống được thiết kế với kiến trúc phân tách rõ ràng giữa Frontend, Backend và AI Service:
*   **Frontend:** React.js
*   **Backend (API Server):** Node.js / Express.js
*   **Cơ sở dữ liệu:** MongoDB (Thiết kế 18 collections với cơ chế lưu trữ snapshot và tham chiếu)
*   **AI Service:** Python / FastAPI kết hợp mô hình Mạng nơ-ron tích chập (CNN)


## ✨ Tính năng nổi bật
### 👤 Đối với Người dùng (User)
*   Đăng ký, đăng nhập bảo mật bằng Email/Mật khẩu hoặc Google OAuth2
*   Thiết lập hồ sơ sức khỏe và tự động tính toán các chỉ số: BMI, BMR, TDEE
*   Tải lên hoặc chụp ảnh món ăn để AI tự động nhận diện, trả về thông tin dinh dưỡng
*   Ghi nhật ký bữa ăn hàng ngày theo định lượng khẩu phần thực tế
*   Ghi nhận hoạt động tập luyện thể chất và ước tính lượng calo tiêu hao
*   Xem biểu đồ thống kê sức khỏe, dinh dưỡng và tiến độ tập luyện theo Ngày/Tuần/Tháng
*   Tham gia tương tác trên Community (Đăng bài, Bình luận) và đọc bài viết Blog


### 👑 Đối với Quản trị viên (Admin)
*   Quản lý danh sách tài khoản người dùng, thực hiện khóa hoặc mở khóa tài khoản
*   Quản lý danh mục món ăn chuẩn và duyệt các yêu cầu thêm món ăn mới từ người dùng
*   Quản lý danh mục bài tập (Exercise)
*   Kiểm duyệt bài đăng trên Community và quản lý nội dung xuất bản trên Blog
*   Theo dõi Dashboard tổng quan về các số liệu thống kê hoạt động của hệ thống


## 🗄 Cấu trúc Cơ sở dữ liệu
Hệ thống sử dụng MongoDB với 18 collections, được tổ chức thành 5 nhóm module chính
1.  **Nhóm Tài khoản & Hồ sơ:** User, UserProfile, WeightLog, NutritionGoal, RefreshToken
2.  **Nhóm Món ăn & AI:** FoodItem, FoodRequest, MealLog, AIRecognitionLog
3.  **Nhóm Tập luyện:** Exercise, ExerciseLog
4.  **Nhóm Cộng đồng & Blog:** Post, Comment, Like, Report, BlogPost
5.  **Nhóm Hệ thống chung:** Notification, AdminActionLog

## 🖼 Lưu trữ ảnh
Ảnh blog và ảnh món ăn mới được lưu dạng nhị phân ngay trong document `blogposts` hoặc `foods` ở MongoDB Atlas (`imageData`, `imageContentType`). Các trường `imageUrl` giữ đường dẫn API để tải ảnh; luồng này không dùng GridFS hay lưu ảnh lên ổ đĩa backend. Ảnh blog và ảnh món ăn tối đa 5 MB.

Ảnh đại diện người dùng được lưu trong GridFS trên MongoDB Atlas và tham chiếu bằng URL `/api/media/:id`, tránh phụ thuộc vào ổ đĩa tạm của máy chủ triển khai. Ảnh đại diện cũ còn trong `uploads/avatars` sẽ được chuyển sang GridFS khi người dùng mở hồ sơ; nếu tệp cũ đã bị máy chủ xóa thì cần tải ảnh lên lại.

Các ảnh Cloudinary cũ trong blog có thể được chuyển vào document tương ứng bằng lệnh sau từ thư mục `backend`:

```bash
npm run migrate:blog-images-to-mongo
```

Lệnh tải từng ảnh Cloudinary công khai rồi cập nhật document `blogposts`; nó không xóa ảnh trên Cloudinary. Ảnh người dùng gửi trong yêu cầu thêm món và một số luồng tải lên chưa chuyển sang MongoDB vẫn dùng Cloudinary, cần `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` và `CLOUDINARY_API_SECRET` trong `backend/.env`.

Để chuyển ảnh món ăn cũ từ Cloudinary vào document `foods`, chạy lệnh này từ thư mục `backend`:

```bash
npm run migrate:food-images-to-mongo
```

Ảnh món ăn mới tải lên từ trang quản lý Food được lưu vào MongoDB khi lưu món ăn. Ảnh người dùng gửi trong yêu cầu thêm món vẫn được lưu trên Cloudinary; khi yêu cầu được duyệt, ảnh được sao chép vào document Food.

Để chuyển ảnh local còn được tham chiếu và ảnh GridFS cũ của các phần khác sang Cloudinary, cập nhật credentials rồi chạy lệnh từ thư mục `backend`:

```bash
npm run migrate:uploads-to-cloudinary
```

Lệnh cập nhật URL trong MongoDB và giữ các file local. Nếu thiếu file local, URL đó được giữ nguyên và script báo đường dẫn cần khôi phục. Các file GridFS cũ chỉ bị xóa sau khi URL thay thế đã được lưu thành công; bucket chỉ được dọn khi không còn file GridFS nào.
