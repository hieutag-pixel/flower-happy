// Đường dẫn ảnh trong API là đường dẫn tuyệt đối: BASE_URL (khai báo trong .env) + đường dẫn ảnh.
//   Trong DB vẫn lưu đường dẫn tương đối (/images/products/a.jpg, /uploads/123.jpg) để đổi domain chỉ cần sửa .env.
//   - Trả về (res.json): mọi trường ảnh có đường dẫn tương đối -> thêm BASE_URL phía trước
//   - Nhận vào (req.body): admin gửi lại link tuyệt đối của chính máy chủ này -> bỏ BASE_URL, lưu tương đối
// Trường ảnh: thumbnail, image, images (mảng chuỗi hoặc mảng { url }). Link ảnh vừa upload đổi riêng ở route /upload.
// Không đổi mọi trường tên "url" vì link thanh toán VNPay cũng tên url.

// BASE_URL, ví dụ http://localhost:5000 hoặc https://flowershappy.vn (không có dấu / ở cuối)
const baseUrl = () => (process.env.BASE_URL || `http://localhost:${process.env.PORT || 5000}`).trim().replace(/\/+$/, '');

const IMAGE_KEYS = new Set(['thumbnail', 'image']);

// '/images/a.jpg' -> 'http://localhost:5000/images/a.jpg'. Link ngoài (https://...), chuỗi rỗng giữ nguyên
const toAbsolute = (v) => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? `${baseUrl()}${v}` : v);
// 'http://localhost:5000/images/a.jpg' -> '/images/a.jpg'. Link của nơi khác giữ nguyên
const toRelative = (v) => {
  if (typeof v !== 'string') return v;
  const base = baseUrl();
  return v.startsWith(`${base}/`) ? v.slice(base.length) : v;
};

// Đi qua toàn bộ dữ liệu, đổi các trường ảnh bằng hàm fn
function mapImages(value, fn, depth = 0) {
  if (depth > 12 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((x) => mapImages(x, fn, depth + 1));
  if (value instanceof Date) return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (IMAGE_KEYS.has(k) && typeof v === 'string') out[k] = fn(v);
    else if (k === 'images' && Array.isArray(v)) {
      // images: mảng chuỗi, hoặc mảng { url, isMain } như ảnh sản phẩm
      out[k] = v.map((x) => (typeof x === 'string' ? fn(x) : x && typeof x === 'object' ? { ...mapImages(x, fn, depth + 1), ...(typeof x.url === 'string' ? { url: fn(x.url) } : {}) } : x));
    }
    else out[k] = mapImages(v, fn, depth + 1);
  }
  return out;
}

// Middleware gắn trước các route API
function absoluteImageUrls(req, res, next) {
  if (req.body && typeof req.body === 'object') req.body = mapImages(req.body, toRelative);
  const json = res.json.bind(res);
  res.json = (body) => {
    // toJSON của Mongoose chạy trước (qua stringify/parse) rồi mới đổi đường dẫn
    const plain = body && typeof body === 'object' ? JSON.parse(JSON.stringify(body)) : body;
    return json(mapImages(plain, toAbsolute));
  };
  next();
}

module.exports = { absoluteImageUrls, toAbsolute, toRelative, baseUrl };
