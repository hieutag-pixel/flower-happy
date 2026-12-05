# 🌸 Flowers Happy – Website kinh doanh hoa tươi (Dự án tốt nghiệp)

Công nghệ: **Node.js + Express** (backend API) · **MongoDB + Mongoose** (cơ sở dữ liệu) · **ReactJS** (giao diện, Vite + React Router, thư mục `client`; build xong do chính Express phục vụ).
Chỉ cần chạy **một lệnh** là có cả web khách hàng, trang quản trị và API.

---

## 1. Cần cài gì trước (chỉ làm 1 lần)

| Phần mềm | Dùng để | Tải ở đâu | Kiểm tra đã cài chưa |
|---|---|---|---|
| **Node.js bản LTS** | Chạy server | nodejs.org | Mở terminal gõ `node -v` và `npm -v` |
| **MongoDB Community Server** | Cơ sở dữ liệu chạy trên máy | mongodb.com → Products → Community Server | Cài xong chọn "Install as a Service" để tự chạy |
| **MongoDB Compass** | Xem dữ liệu bằng giao diện | (thường cài kèm Community Server) | Mở Compass → Connect `mongodb://127.0.0.1:27017` |
| **VS Code** | Viết code | code.visualstudio.com | — |

> Không muốn cài MongoDB lên máy? Dùng **MongoDB Atlas** (miễn phí, trên mạng): tạo cluster → lấy chuỗi kết nối `mongodb+srv://...` → dán vào `MONGODB_URI` trong file `.env`.

Khi mở thư mục này bằng VS Code, VS Code sẽ gợi ý cài các extension có ích (MongoDB, Prettier, ESLint, REST Client) – bấm **Install**.

---

## 2. Chạy dự án lần đầu (từng bước)

Mở VS Code → **File > Open Folder** → chọn `E:\Tailieuhoctap\DATN1` → mở Terminal (**Ctrl + `**).

```bash
# Bước 1: vào thư mục backend
cd backend

# Bước 2: cài thư viện (tạo thư mục node_modules, mất 1-2 phút)
npm install

# Bước 3: tạo file cấu hình .env từ file mẫu
copy .env.example .env

# Bước 4: nạp dữ liệu mẫu vào MongoDB (20 sản phẩm, đơn hàng, mã giảm giá, bài viết...)
npm run seed

# Bước 5: cài và build giao diện React (tạo thư mục client/dist)
cd ../client
npm install
npm run build

# Bước 6: chạy server
cd ../backend
npm run dev
```

Thấy dòng `🌸 Flower Happy đang chạy tại: http://localhost:5000` là thành công. Mở trình duyệt:

- Web khách hàng: **http://localhost:5000** (đăng nhập tại `/dang-nhap`)
- Trang quản trị: **http://localhost:5000/admin/dang-nhap** (trang đăng nhập riêng, chỉ nhận tài khoản admin; có link nhỏ "Quản trị" ở chân trang web)

> Phiên đăng nhập khách và phiên quản trị **tách riêng** (localStorage `fh_token`/`fh_user` cho khách, `fh_admin_token`/`fh_admin_user` cho admin). Cùng một trình duyệt có thể mở tab 1 đăng nhập khách, tab 2 đăng nhập admin mà không ảnh hưởng nhau; đăng xuất bên nào chỉ thoát bên đó.

### Tài khoản dùng thử (do `npm run seed` tạo)

| Vai trò | Email | Mật khẩu |
|---|---|---|
| Admin | admin@flowerhappy.vn | Admin@123 |
| Khách hàng | khach@flowerhappy.vn | Khach@123 |

Mã giảm giá mẫu dùng chung: `WELCOME10` (giảm 10%, đơn từ 300k), `GIAM50K` (đơn từ 500k), `VALENTINE` (15%, đơn từ 800k).
Mã cấp riêng theo tài khoản (số lượt giới hạn): `AN30K` (khach@), `BINH15` (binh@), `CHAU20K` (chau@), `VIP100K` (khach@ và binh@). Trang thanh toán tự gợi ý mã dùng được và mã cần mua thêm bao nhiêu để dùng.

> ⚠️ `npm run seed` **xoá sạch** dữ liệu cũ rồi tạo lại. Chỉ chạy khi muốn làm mới database.

### Lỗi hay gặp

| Thông báo | Nguyên nhân / cách sửa |
|---|---|
| `'node' is not recognized` | Chưa cài Node.js, hoặc cài xong chưa mở lại VS Code |
| `Kết nối MongoDB thất bại ... ECONNREFUSED` | MongoDB chưa chạy. Mở **Services** của Windows → tìm *MongoDB Server* → Start. Hoặc thử kết nối bằng Compass |
| `Thiếu JWT_SECRET` / `Thiếu MONGODB_URI` | Chưa tạo file `.env` (bước 3) |
| `EADDRINUSE :5000` | Đã có server khác chạy cổng 5000 → tắt terminal cũ hoặc đổi `PORT` trong `.env` |
| Trang web trống, báo "Không tải được dữ liệu" | Chưa chạy `npm run seed` hoặc server đang tắt |
| Trang báo "Chưa có giao diện" | Chưa build giao diện: `cd client` → `npm install` → `npm run build` |
| Sửa code React mà cổng 5000 không đổi | Chạy lại `npm run build` trong `client` (hoặc dùng chế độ dev ở mục dưới) |

### Sửa giao diện (chế độ dev, thư mục `client/`)

Khi sửa giao diện React, chạy **hai terminal** để trang tự cập nhật ngay mỗi lần lưu file, không cần build lại:

```bash
# Terminal 1: backend
cd backend
npm run dev

# Terminal 2: giao diện React
cd client
npm run dev
```

Mở **http://localhost:5173**. Vite tự chuyển `/api` và `/uploads` (ảnh admin tải lên) sang Express ở cổng 5000, nên backend phải đang chạy. Ảnh có sẵn (logo, sản phẩm, loại hoa) nằm ở `client/public/images`. Sửa xong chạy `npm run build` để cổng 5000 có bản mới.

Đường dẫn trang: `/san-pham`, `/san-pham/<slug>`, `/so-sanh`, `/gio-hang`, `/thanh-toan`, `/dat-theo-yeu-cau`, `/don-hang`, `/tai-khoan`, `/bai-viet`, `/dang-nhap`, `/dang-ky`, quản trị ở `/admin` (`/admin/dang-nhap`, `/admin/don-hang`, `/admin/san-pham`...). Link `.html` của bản HTML cũ (ví dụ `/product.html?slug=...`) và `/admin/#orders` tự chuyển sang đường dẫn mới.

---

## 3. Cấu trúc thư mục

```
DATN1/
├── client/                   ← giao diện ReactJS (Vite + React Router)
│   ├── package.json          ← npm run dev (cổng 5173) / npm run build (tạo dist/)
│   ├── vite.config.js        ← proxy /api, /uploads về localhost:5000 khi dev
│   ├── index.html
│   ├── public/images/        ← logo, ảnh sản phẩm, ảnh loại hoa
│   └── src/
│       ├── App.jsx           ← danh sách trang (React Router)
│       ├── paths.js          ← đường dẫn các trang + chuyển link .html cũ
│       ├── pages/            ← mỗi trang một file: Home, Products, ProductDetail, Cart, Checkout,
│       │                       CustomOrder, Orders, Account, Posts, Login, NotFound...
│       ├── components/       ← header, footer, thẻ sản phẩm, phân trang, toast...
│       ├── context/          ← giỏ hàng (số lượng ở header), so sánh sản phẩm
│       ├── lib/              ← gọi API, phiên đăng nhập, định dạng tiền/ngày
│       ├── styles/style.css  ← CSS web khách
│       └── admin/            ← trang quản trị (tải riêng): AdminLayout, AdminLogin, pages/, admin.css
└── backend/
    ├── .env.example          ← mẫu cấu hình (copy thành .env)
    ├── api-test.http         ← thử API ngay trong VS Code (extension REST Client)
    ├── package.json
    ├── uploads/              ← ảnh admin tải lên
    └── src/
        ├── server.js         ← điểm khởi động
        ├── config/db.js      ← kết nối MongoDB
        ├── models/           ← cấu trúc dữ liệu (theo ERD cấp 2)
        ├── controllers/      ← xử lý nghiệp vụ
        ├── routes/index.js   ← danh sách toàn bộ API
        ├── middleware/       ← kiểm tra đăng nhập, phân quyền, xử lý lỗi
        ├── utils/helpers.js  ← hàm dùng chung (tạo slug, phân trang...)
        └── seed/             ← dữ liệu mẫu + script nạp dữ liệu
```

### Mô hình dữ liệu (đối chiếu ERD cấp 2)

| Bảng trong ERD | Collection MongoDB | Ghi chú |
|---|---|---|
| Người dùng | `users` | Mật khẩu được mã hoá bcrypt |
| Địa chỉ | `addresses` | 1 người dùng – nhiều địa chỉ, có địa chỉ mặc định |
| Sản phẩm + Ảnh sản phẩm + Thành phần sản phẩm | `products` | Ảnh và thành phần **nhúng** trong sản phẩm (cách làm chuẩn của MongoDB) |
| Loại sản phẩm + Sản phẩm–Loại | `categories` + mảng `product.categories` | Quan hệ n-n không cần bảng trung gian |
| Loại hoa | `flowertypes` | Có `pricePerStem` (giá mỗi cành), `image` (ảnh ở trang Đặt hoa theo yêu cầu), `color` là tên một màu trong `colors` |
| *(chưa có trong ERD)* | `colors` | Màu sắc: tên + mã màu `hex`. Lưu loại hoa với màu chưa có thì server tự thêm màu đó |
| Giỏ hàng | `carts` | Mỗi người 1 giỏ, nhiều dòng sản phẩm; mỗi dòng có `stemChanges`, `adjustAmount` |
| Đơn hàng + Chi tiết đơn hàng | `orders` | Chi tiết **nhúng** trong đơn, lưu tên + giá + số cành + giá mỗi cành tại thời điểm mua |
| *(chưa có trong ERD)* | `customorders` | Đơn theo yêu cầu: kiểu dáng + danh sách loại hoa và số cành (nhúng), mã `YC-...` |
| Mã giảm giá | `discounts` | |
| Bài viết | `posts` | |
| *(chưa có trong ERD)* | `reviews` | Đánh giá/bình luận – use case có nhưng ERD thiếu |

---

## 4. Chức năng đã làm (theo Use Case)

**Khách chưa đăng nhập:** xem, tìm kiếm, lọc, so sánh sản phẩm, chỉnh thử số cành và chọn thử ở trang Đặt hoa theo yêu cầu để xem giá. Muốn thêm vào giỏ, đặt hàng, gửi đơn theo yêu cầu hay viết đánh giá thì phải đăng nhập (các nút đổi thành "Đăng nhập để..."). Lựa chọn ở trang Đặt hoa theo yêu cầu được giữ lại sau khi đăng nhập.

**Khách hàng:** đăng ký, đăng nhập/đăng xuất, quản lý tài khoản (sửa thông tin, đổi mật khẩu, sổ địa chỉ), tìm kiếm – lọc theo dịp/kiểu/giá – sắp xếp – phân trang sản phẩm, xem chi tiết (thành phần hoa, ảnh), **tăng/giảm số cành từng loại hoa** (giá cập nhật ngay), **đặt hoa theo yêu cầu** (tự chọn kiểu dáng, loại hoa, số cành, giá hiện ngay), giỏ hàng (đổi số lượng, xoá), áp mã giảm giá, đặt hàng (ngày giao, khung giờ, lời nhắn thiệp), lịch sử đơn (tách Đơn mua sẵn / Đơn theo yêu cầu) + huỷ đơn khi đang chờ xác nhận, tab **Đánh giá** trong Đơn hàng của tôi (chỉ hiện đơn đã hoàn thành, đánh giá và sửa đánh giá ngay tại đó), mã giảm giá ở trang thanh toán hiện thành dải cuộn ngang, xem bài viết, so sánh tối đa 4 sản phẩm.

**Admin:** thống kê doanh thu theo ngày/tháng/năm, đếm đơn theo trạng thái, top bán chạy, sắp hết hàng; quản lý **2 loại đơn** ở 2 mục riêng: *Đơn hàng chính* và *Đơn theo yêu cầu* (mỗi mục hiện số đơn chờ xác nhận; lọc theo trạng thái / thanh toán, sắp xếp **đặt trước xử lý trước** (mặc định) hoặc mới nhất trước, đơn "Chờ xác nhận" được tô nổi bật, cập nhật trạng thái theo luồng Chờ xác nhận → Đã xác nhận → Đang giao → Hoàn thành (đơn theo yêu cầu có thêm bước Đang cắm hoa), huỷ đơn chính tự hoàn kho); loại sản phẩm có **phí kiểu dáng** cho thẻ Kiểu dáng; quản lý sản phẩm (thêm/sửa/xoá mềm/ẩn hiện, upload ảnh, thành phần hoa với số cành Min/Max và "Cho tăng giảm"); loại sản phẩm; loại hoa (có giá mỗi cành); mã giảm giá (thêm, sửa); người dùng (xem, khoá, tìm kiếm, phân trang); bài viết.

### Tăng/giảm số cành

- Mỗi thành phần sản phẩm có `stems` (số cành mặc định), `minStems`, `maxStems`, `adjustable` (cho tăng giảm). Mỗi loại hoa có `pricePerStem`.
- Ở trang chi tiết, khách bấm − / + trong khoảng Min–Max. Giá = giá sản phẩm + Σ (số cành chọn − số cành mặc định) × giá mỗi cành (tăng thì cộng, giảm thì trừ).
- Client chỉ gửi `{ flowerType, stems }`. **Server tự tính lại tiền từ database** và kiểm tra min/max ở giỏ hàng và khi đặt hàng (không tin giá client gửi). Không còn phụ thu cố định `SWAP_FEE`.

### Đặt hoa theo yêu cầu (menu chính)

Thay cho luồng "Yêu cầu của khách hàng + báo giá" cũ (đã bỏ).

1. Khách vào menu **Đặt hoa theo yêu cầu** (`/dat-theo-yeu-cau`): chọn 1 kiểu dáng (thẻ loại *Kiểu dáng*: bó, giỏ, bình, hộp, hoa khô; mỗi kiểu có ảnh minh hoạ hiện sẵn, admin đổi ảnh ở mục Loại sản phẩm), chọn loại hoa và số cành (tối đa 8 loại, 150 cành), mô tả thêm (không có bước chọn tông màu riêng: màu bó hoa chính là màu các loại hoa đã chọn, hiện thành chấm màu cạnh từng loại hoa và trong khung *Đơn của bạn*, màu lấy từ bảng `colors`; server tự ghi màu hoa vào `colorTone` của đơn), thông tin giao hàng. Ngày giao sớm nhất là ngày mai.
2. Giá hiện ngay: **Tổng = Phí kiểu dáng + Σ (số cành × giá mỗi cành) + Phí ship** (miễn ship từ 500.000đ). Server tính lại từ database khi đặt, không tin giá client gửi, không có phụ thu sau.
3. Đơn lưu ở collection riêng `customorders`, mã `YC-<ngày><tháng><năm>-<STT>`. Luồng: Chờ xác nhận → Đã xác nhận → Đang cắm hoa → Đang giao → Hoàn thành; huỷ được ở các bước chưa hoàn thành (khách tự huỷ khi còn Chờ xác nhận).
4. Admin xử lý ở mục **Đơn theo yêu cầu**, có ô *Lời nhắn cho khách* (ví dụ báo đổi loại hoa vì hết hàng). Doanh thu ở trang thống kê cộng cả hai loại đơn.

API: `GET /api/custom-orders/options`, `POST /api/custom-orders/preview`, `POST /api/custom-orders`, `GET /api/custom-orders/my`, `PUT /api/custom-orders/:id/cancel`; admin: `GET /api/custom-orders`, `GET /api/custom-orders/:id`, `PUT /api/custom-orders/:id/status`.

---

### Mã đơn hàng

Mã đơn có dạng `FH-<ngày><tháng><năm>-<STT>`, ví dụ `FH-14112026-003`:

- `FH`: viết tắt Flower Happy.
- `14112026`: ngày đặt 14/11/2026 (giờ Việt Nam).
- `003`: đơn thứ 3 đặt trong ngày đó, mỗi ngày đếm lại từ 001.
- Đơn theo yêu cầu dùng đầu mã `YC` và đánh số riêng, ví dụ `YC-20112026-001`.

## 5. ⚠️ Những điểm còn thiếu / cần bạn quyết định

1. **ERD và Use Case chưa khớp nhau** (nên sửa lại sơ đồ trước khi bảo vệ):
   - **"Quản lý Thương hiệu"**: thầy đồng ý cửa hàng không cần thương hiệu (5/12) → đã **bỏ** khỏi sơ đồ use case, web không làm.
   - Use case có **"Quản lý danh mục bài viết"** nhưng ERD không có bảng → chưa làm. Đề xuất bỏ, hoặc thêm bảng *Danh mục bài viết* vào ERD.
   - Use case có **"Bình luận"** và **"Đánh giá đơn hàng"** nhưng ERD thiếu bảng → đã **thêm bảng `reviews`**, cần vẽ bổ sung vào ERD.
   - Bảng Sản phẩm có cả "mã danh mục" lẫn bảng n-n "Sản phẩm – Loại" (trùng ý) → đã gộp thành 1 quan hệ n-n, loại thẻ phân biệt *Dịp tặng* / *Kiểu dáng*.
2. **Thanh toán online VNPay** – đã có (bước 80). Chưa điền `VNP_TMNCODE`, `VNP_HASHSECRET` trong `.env` thì web dùng **trang VNPay giả lập** (`/thanh-toan/vnpay-gia-lap`): khách bấm *Thanh toán thành công* hoặc *Huỷ thanh toán*, máy chủ ký kết quả và ghi nhận giống hệt VNPay thật. Muốn chạy sandbox thật: đăng ký tại https://sandbox.vnpayment.vn/devreg, điền 2 khoá vào `.env`, khởi động lại backend. Đơn VNPay chưa trả có nút **Thanh toán VNPay** ở trang Đơn hàng của tôi; đơn đã trả online thì khách không tự huỷ được (gọi cửa hàng để hoàn tiền). MoMo chưa làm.
3. **Dữ liệu mẫu là giả**: giá, tồn kho, mô tả sản phẩm, thông tin liên hệ ở chân trang ("cập nhật") – hãy sửa lại cho đúng.
4. Chưa có: quên mật khẩu qua email, gửi email xác nhận đơn, đưa web lên hosting (deploy). Có thể làm tiếp nếu giảng viên yêu cầu.

---

## 6. Cách làm việc với Claude cho hiệu quả

- **Mỗi lần một việc nhỏ, nói rõ kết quả mong muốn.** Ví dụ: *"Thêm chức năng quên mật khẩu gửi mã qua email"* thay vì *"làm tiếp web"*.
- **Khi lỗi, gửi nguyên văn thông báo lỗi** (copy toàn bộ chữ đỏ trong terminal hoặc tab Console của trình duyệt – F12) + bạn đang làm bước nào.
- **Kết nối thư mục `E:\Tailieuhoctap\DATN1`** khi bắt đầu cuộc trò chuyện để Claude đọc và sửa code trực tiếp.
- **Nhờ giải thích để hiểu code** – hội đồng sẽ hỏi: *"Giải thích luồng đặt hàng trong orderController.js"*, *"Tại sao dùng JWT?"*.
- **Dùng Git** (`git init`, `git commit`) trước mỗi thay đổi lớn để quay lại được khi cần.
- Có thể nhờ viết tiếp **báo cáo đồ án** (chương phân tích thiết kế, mô tả API, kịch bản kiểm thử) dựa trên code này.
