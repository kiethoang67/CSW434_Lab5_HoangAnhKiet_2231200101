# Taking-Note — CSW 434 Practice Assignment 6 (Lab 6)

Ứng dụng ghi chú cá nhân và đặt lịch nhắc hẹn trên **React Native (Android)** tích hợp đầy đủ:
- **Firebase Authentication**: Đăng ký, Đăng nhập Email/Password, Quên mật khẩu và **Google Sign-In**.
- **Cloud Firestore**: Quản lý ghi chú riêng biệt theo từng người dùng (`userId`), phân quyền bảo mật qua `firestore.rules`.
- **Scheduled Reminders & FCM**: Đặt/chỉnh sửa/xóa giờ nhắc hẹn, hiển thị danh sách nhắc hẹn sắp tới trên màn hình chính, nút **Snooze (+5 phút)** / **Dismiss**, kết hợp **Firebase Cloud Functions v2** (`notifyOnNewNote` & `sendDueReminders`) và cơ chế hẹn giờ dự phòng ngay trên ứng dụng.

---

## 1. Cấu trúc thư mục dự án

```text
Lab5/
├── App.js                        # Điều hướng tự động theo trạng thái đăng nhập + xử lý FCM
├── index.js                      # Đăng ký AppRegistry & Background FCM handler
├── screens/
│   ├── LoginScreen.js            # Màn hình đăng nhập Email/Password & Google Sign-In
│   ├── HomeScreen.js             # Danh sách ghi chú cá nhân, Upcoming Reminders, thêm nhanh
│   └── NoteDetailScreen.js       # Xem/sửa ghi chú, đặt/sửa/xóa giờ nhắc hẹn, Snooze/Dismiss
├── src/
│   ├── config/firebaseConfig.js  # Cấu hình Web Client ID & tên Collections
│   └── services/
│       ├── authService.js        # Xử lý Firebase Auth, Google Sign-In & lưu fcmToken
│       └── noteService.js        # CRUD Firestore notes, lọc theo userId, xử lý nhắc hẹn
├── functions/
│   ├── index.js                  # Cloud Functions v2: notifyOnNewNote & sendDueReminders
│   └── package.json              # Thư viện firebase-functions & firebase-admin
├── firestore.rules               # Quy tắc bảo mật cô lập dữ liệu từng người dùng
├── firestore.indexes.json        # Cấu hình Composite Index cho truy vấn nhắc hẹn
└── android/app/google-services.json # Cấu hình Firebase project `eiucsw434`
```

---

## 2. Kiểm tra trên Firebase Console trước khi chạy

Project Firebase được kết nối sẵn là **`eiucsw434`** (package `com.kiet.firebasegooglelab` đã có sẵn SHA-1 debug & Google OAuth trong `google-services.json`). Hãy đảm bảo trên [Firebase Console](https://console.firebase.google.com/project/eiucsw434):
1. **Authentication → Sign-in method**: Đã bật (**Enabled**) cả **Email/Password** và **Google**.
2. **Firestore Database**: Đã tạo cơ sở dữ liệu Firestore và cập nhật nội dung từ file `firestore.rules` vào mục **Rules** (bấm *Publish*).

---

## 3. Cách chạy ứng dụng trên máy ảo / điện thoại Android

Mở Terminal tại thư mục `e:\CSE434\Lab5`:

```bash
# 1. Cài đặt thư viện (nếu chưa cài)
npm install

# 2. Khởi động máy ảo Android (có Google Play Services) hoặc cắm cáp điện thoại thật, sau đó chạy:
npm run android
```

---

## 4. Triển khai Firebase Cloud Functions (Tùy chọn gói Blaze)

Thư mục `functions/` đã viết đầy đủ 2 hàm `notifyOnNewNote` và `sendDueReminders`:
- Nếu tài khoản Firebase `eiucsw434` đã nâng cấp gói **Blaze**:
  ```bash
  cd functions && npm install && cd ..
  npx firebase-tools login
  npx firebase-tools deploy --only functions,firestore:rules,firestore:indexes
  ```
- **Nếu chưa nâng cấp gói Blaze (đang dùng gói Spark miễn phí)**: Ứng dụng vẫn hoạt động trơn tru và tự động kiểm tra + bật thông báo nhắc hẹn đúng giờ kèm nút **Snooze (+5m)** / **Dismiss** ngay khi mở app để bạn quay video demo đầy đủ yêu cầu.

---

## 5. Kịch bản quay Video Demo (3–5 phút) đạt trọn điểm

1. **Đăng ký & Đăng nhập (Phần 1):**
   - Mở app → Hiện `LoginScreen` → Bấm *Don't have an account? Register* tạo tài khoản A bằng Email/Password.
   - Thêm 1–2 ghi chú → Nhận thông báo *New Note Added*.
   - Bấm **Logout** → Đăng nhập bằng **Google Sign-In** (Tài khoản B) → Chứng minh danh sách trống, không thấy ghi chú của Tài khoản A.
2. **Đặt lịch, Nhận thông báo, Chỉnh sửa & Xóa Nhắc hẹn (Phần 2):**
   - Tạo ghi chú mới và chọn chip **`+1m`** (nhắc sau 1 phút) → Ghi chú xuất hiện trong khung vàng **Upcoming Reminders** ở đầu màn hình chính.
   - Đợi đúng 1 phút → Thông báo **Reminder** bật lên → Bấm **Snooze (+5m)** để lùi lịch nhắc hẹn.
   - Chạm vào ghi chú mở màn hình **Note Details & Reminder** → Sửa lại giờ nhắc hoặc bấm **Remove Reminder** để xóa nhắc hẹn → Bấm **Delete** xóa ghi chú.
