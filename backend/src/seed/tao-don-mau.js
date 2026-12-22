// Tạo ĐƠN MẪU lùi ngày cho trang thống kê: từ ngày bắt đầu làm dự án đến hôm nay, mỗi ngày 2–4 đơn
// (tính cả đơn thật đã có trong ngày, ngày nào đủ rồi thì bỏ qua). Không xoá hay sửa đơn thật nào.
//
//   npm run don-mau -- --xem          xem trước sẽ tạo bao nhiêu đơn, không ghi gì vào DB
//   npm run don-mau                   tạo đơn mẫu
//   npm run don-mau -- --xoa          xoá toàn bộ đơn mẫu đã tạo (trả lại số "đã bán" của sản phẩm)
//   npm run don-mau -- --tu 2026-11-07   đổi ngày bắt đầu (mặc định 07/11/2026)
//
// Đơn mẫu được đánh dấu bằng trường ẩn `sample: true` trong DB (giao diện không hiện), nhờ vậy xoá được sạch.
// Đơn mẫu không trừ tồn kho; đơn mẫu đã hoàn thành có cộng vào "đã bán" để mục Top bán chạy khớp.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Address = require('../models/Address');
const Category = require('../models/Category');
const FlowerType = require('../models/FlowerType');
require('../models/Color');
require('../models/Flower');
const Product = require('../models/Product');
const Order = require('../models/Order');
const CustomOrder = require('../models/CustomOrder');
const { orderCodePrefix, orderCode, calcShipping, TIME_SLOTS } = require('../utils/helpers');

const VN = 7 * 36e5; // giờ Việt Nam = UTC+7
const DAY = 864e5;

// ===== Ngẫu nhiên =====
const rnd = Math.random;
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const pickMany = (arr, n) => [...arr].sort(() => rnd() - 0.5).slice(0, Math.min(n, arr.length));
// weighted([['completed', 88], ['cancelled', 12]]) -> 'completed' hoặc 'cancelled' theo tỉ lệ
const weighted = (pairs) => {
  let r = rnd() * pairs.reduce((s, [, w]) => s + w, 0);
  for (const [v, w] of pairs) { r -= w; if (r < 0) return v; }
  return pairs[pairs.length - 1][0];
};

const CARD = ['', '', 'Chúc mừng sinh nhật!', 'Chúc em luôn xinh đẹp và hạnh phúc', 'Mừng khai trương, hồng phát!',
  'Cảm ơn mẹ vì tất cả', 'Kỷ niệm ngày yêu nhau', 'Chúc mừng tốt nghiệp!', 'Chúc sức khoẻ và bình an', 'Happy anniversary!'];
const CANCEL = ['Khách đổi ý', 'Khách đặt nhầm mẫu', 'Không liên lạc được người nhận', 'Khách muốn đổi ngày giao quá xa'];
const NOTE = ['', '', '', 'Gọi trước khi giao', 'Giao giờ hành chính', 'Gói giấy màu kem', 'Để ở bảo vệ nếu vắng nhà'];
const CUSTOM_NOTE = ['', 'Giấy gói màu kem, thêm nơ lụa', 'Phong cách nhẹ nhàng', 'Tông pastel', 'Thêm thiệp nhỏ', 'Bó tròn, không quá to'];

// Trạng thái theo độ cũ của đơn (số ngày trước hôm nay): đơn cũ phần lớn đã xong, đơn hôm nay đang chờ
function statusFor(age, custom) {
  if (age >= 4) return weighted([['completed', 88], ['cancelled', 12]]);
  if (age >= 2) return weighted([['completed', 50], ['shipping', 20], [custom ? 'making' : 'confirmed', 20], ['cancelled', 10]]);
  if (age === 1) return weighted([['confirmed', 35], [custom ? 'making' : 'shipping', 30], ['pending', 25], ['completed', 10]]);
  return weighted([['pending', 70], ['confirmed', 30]]);
}

// Thanh toán khớp với trạng thái (giống luật của trang quản trị)
function payment(method, status, createdAt) {
  const out = { paymentMethod: method, paymentStatus: 'unpaid', refundStatus: 'none' };
  const paidVnpay = method === 'VNPAY';
  if (paidVnpay) {
    const at = new Date(createdAt.getTime() + int(1, 6) * 60e3);
    Object.assign(out, {
      paymentStatus: 'paid', paidAt: at,
      vnpay: { txnRef: '', transactionNo: String(int(14000000, 14999999)), bankCode: pick(['NCB', 'VCB', 'TCB', 'VNPAYQR']), payDate: '', responseCode: '00', simulated: true },
    });
  } else if (status === 'completed' || (method === 'BANKING' && ['confirmed', 'making', 'shipping'].includes(status))) {
    out.paymentStatus = 'paid';
  }
  if (status === 'cancelled' && out.paymentStatus === 'paid') out.refundStatus = 'done';
  if (status === 'cancelled' && !paidVnpay) out.paymentStatus = 'unpaid';
  return out;
}

// Mã giao dịch VNPay giống đơn thật: mã đơn + giờ phút giây (giờ Việt Nam)
const txnRef = (code, d) => `${code}-${new Date(d.getTime() + VN).toISOString().slice(11, 19).replace(/:/g, '')}`;
const vnDateKey = (d) => new Date(d.getTime() + VN).toISOString().slice(0, 10); // '2026-11-07'
const startOfVnDay = (key) => new Date(new Date(`${key}T00:00:00Z`).getTime() - VN);

async function main() {
  const args = process.argv.slice(2);
  const preview = args.includes('--xem');
  const fromArg = args[args.indexOf('--tu') + 1];
  const fromKey = args.includes('--tu') && /^\d{4}-\d{2}-\d{2}$/.test(fromArg) ? fromArg : '2026-11-07';

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Đã kết nối', mongoose.connection.name);

  if (args.includes('--xoa')) return removeSamples();

  const [products, users, styles, flowerTypes] = await Promise.all([
    Product.find({ deleted: false, status: true }).lean(),
    User.find({ role: 'client', status: true }).lean(),
    Category.find({ type: 'style', status: true }).lean(),
    FlowerType.find({ status: true, pricePerStem: { $gt: 0 } }).populate('color', 'name').lean(),
  ]);
  if (!products.length || !users.length) throw new Error('Cần có ít nhất 1 sản phẩm đang bán và 1 tài khoản khách');
  const addresses = await Address.find({ user: { $in: users.map((u) => u._id) } }).lean();
  const addrOf = (u) => {
    const list = addresses.filter((a) => String(a.user) === String(u._id));
    const a = list.find((x) => x.isDefault) || list[0];
    return a
      ? { receiverName: a.receiverName, receiverPhone: a.receiverPhone, shippingAddress: [a.detail, a.ward, a.province].filter(Boolean).join(', ') }
      : { receiverName: u.fullName, receiverPhone: u.phone || '0901234567', shippingAddress: '25 Nguyễn Ảnh Thủ, Phường Trung Mỹ Tây, TP. Hồ Chí Minh' };
  };
  const priceOf = (p) => (p.salePrice != null && p.salePrice < p.originalPrice ? p.salePrice : p.originalPrice);
  const canCustom = styles.length && flowerTypes.length >= 2;

  // Đơn thật đã có theo từng ngày, và số thứ tự lớn nhất trong ngày (để mã đơn mẫu không trùng)
  const now = new Date();
  const from = startOfVnDay(fromKey);
  const existing = {};
  const seq = {};
  for (const [Model, head] of [[Order, 'FH'], [CustomOrder, 'YC']]) {
    const rows = await Model.find({ createdAt: { $gte: from } }).select('code createdAt').lean();
    rows.forEach((o) => {
      const k = vnDateKey(o.createdAt);
      existing[k] = (existing[k] || 0) + 1;
      const n = Number(String(o.code).split('-').pop()) || 0;
      seq[`${head}${k}`] = Math.max(seq[`${head}${k}`] || 0, n);
    });
  }

  const shopDocs = [];
  const customDocs = [];
  const soldAdd = {}; // productId -> số lượng (đơn mẫu đã hoàn thành)
  const todayKey = vnDateKey(now);
  for (let day = from; vnDateKey(day) <= todayKey; day = new Date(day.getTime() + DAY)) {
    const key = vnDateKey(day);
    const age = Math.round((startOfVnDay(todayKey) - startOfVnDay(key)) / DAY);
    const need = int(2, 4) - (existing[key] || 0);
    if (need <= 0) continue;
    // Giờ đặt trong ngày 8h–21h, sắp xếp tăng dần; hôm nay thì không vượt quá giờ hiện tại
    const latest = key === todayKey ? Math.min(21 * 60, Math.floor((now - startOfVnDay(key)) / 60e3) - 5) : 21 * 60;
    if (latest < 8 * 60) continue;
    const minutes = Array.from({ length: need }, () => int(8 * 60, latest)).sort((a, b) => a - b);
    for (const m of minutes) {
      const createdAt = new Date(startOfVnDay(key).getTime() + m * 60e3 + int(0, 59) * 1e3);
      const custom = canCustom && rnd() < 0.2;
      const user = pick(users.filter((u) => new Date(u.createdAt) <= createdAt).length ? users.filter((u) => new Date(u.createdAt) <= createdAt) : users);
      const status = statusFor(age, custom);
      const method = weighted([['COD', 50], ['BANKING', 25], ['VNPAY', 25]]);
      const deliveryDate = startOfVnDay(vnDateKey(new Date(createdAt.getTime() + int(0, 2) * DAY)));
      // Lúc cập nhật cuối: đơn xong / huỷ thì vài giờ đến 2 ngày sau, đơn đang xử lý thì sau vài giờ (không quá hiện tại)
      const updatedAt = new Date(Math.min(now.getTime(), createdAt.getTime() + (status === 'completed' ? int(4, 48) : int(1, 6)) * 36e5));
      const common = {
        user: user._id, ...addrOf(user), deliveryDate, deliveryTimeSlot: pick(TIME_SLOTS), cardMessage: pick(CARD),
        status, cancelReason: status === 'cancelled' ? pick(CANCEL) : '', ...payment(method, status, createdAt),
      };
      if (!custom) {
        const items = pickMany(products, weighted([[1, 60], [2, 30], [3, 10]])).map((p) => ({
          product: p._id, name: p.name, thumbnail: Product.mainImageUrl(p.images), price: priceOf(p), stemChanges: [], adjustAmount: 0,
          quantity: weighted([[1, 80], [2, 20]]),
        }));
        const subTotal = items.reduce((s, it) => s + it.price * it.quantity, 0);
        const shippingFee = calcShipping(subTotal);
        const n = (seq[`FH${key}`] = (seq[`FH${key}`] || 0) + 1);
        const doc = new Order({ ...common, code: orderCode(createdAt, n), items, subTotal, shippingFee, discountAmount: 0, total: subTotal + shippingFee, note: pick(NOTE) });
        if (method === 'VNPAY') doc.vnpay.txnRef = txnRef(doc.code, createdAt);
        const err = doc.validateSync();
        if (err) throw err;
        shopDocs.push({ ...doc.toObject(), createdAt, updatedAt, sample: true });
        if (status === 'completed') items.forEach((it) => { soldAdd[it.product] = (soldAdd[it.product] || 0) + it.quantity; });
      } else {
        const style = pick(styles);
        const flowers = pickMany(flowerTypes, int(2, 3)).map((f) => ({
          flowerType: f._id, flowerName: f.name, color: f.color?.name || '', stems: int(5, 20), pricePerStem: f.pricePerStem,
        }));
        const flowerTotal = flowers.reduce((s, f) => s + f.stems * f.pricePerStem, 0);
        const subTotal = (style.basePrice || 0) + flowerTotal;
        const shippingFee = calcShipping(subTotal);
        const n = (seq[`YC${key}`] = (seq[`YC${key}`] || 0) + 1);
        const doc = new CustomOrder({
          ...common, code: orderCode(createdAt, n, 'YC'), style: style._id, styleName: style.name, stylePrice: style.basePrice || 0,
          flowers, colorTone: [...new Set(flowers.map((f) => f.color).filter(Boolean))].join(', '), note: pick(CUSTOM_NOTE),
          flowerTotal, subTotal, shippingFee, total: subTotal + shippingFee, stockDeducted: false,
        });
        if (method === 'VNPAY') doc.vnpay.txnRef = txnRef(doc.code, createdAt);
        const err = doc.validateSync();
        if (err) throw err;
        customDocs.push({ ...doc.toObject(), createdAt, updatedAt, sample: true });
      }
    }
  }

  const all = [...shopDocs, ...customDocs];
  const done = all.filter((d) => d.status === 'completed');
  console.log(`Từ ${fromKey.split('-').reverse().join('/')} đến hôm nay: ${shopDocs.length} đơn chính + ${customDocs.length} đơn theo yêu cầu`);
  console.log(`  hoàn thành ${done.length}, huỷ ${all.filter((d) => d.status === 'cancelled').length}, đang xử lý ${all.length - done.length - all.filter((d) => d.status === 'cancelled').length}`);
  console.log(`  doanh thu thêm (đơn hoàn thành): ${done.reduce((s, d) => s + d.total, 0).toLocaleString('vi-VN')}đ`);
  if (!all.length) { console.log('Không có ngày nào cần thêm đơn.'); return; }
  if (preview) { console.log('(Chỉ xem trước, chưa ghi gì. Chạy "npm run don-mau" để tạo.)'); return; }

  // Ghi thẳng vào collection để giữ đúng ngày tạo cũ (Mongoose tự đặt createdAt = bây giờ nếu ghi qua model)
  if (shopDocs.length) await Order.collection.insertMany(shopDocs);
  if (customDocs.length) await CustomOrder.collection.insertMany(customDocs);
  await Promise.all(Object.entries(soldAdd).map(([id, q]) => Product.updateOne({ _id: id }, { $inc: { sold: q } })));
  console.log(`✅ Đã tạo ${all.length} đơn mẫu. Muốn xoá: npm run don-mau -- --xoa`);
}

// Xoá đơn mẫu, trừ lại số "đã bán" đã cộng
async function removeSamples() {
  const done = await Order.collection.find({ sample: true, status: 'completed' }, { projection: { items: 1 } }).toArray();
  const sold = {};
  done.forEach((o) => o.items.forEach((it) => { sold[it.product] = (sold[it.product] || 0) + it.quantity; }));
  await Promise.all(Object.entries(sold).map(([id, q]) => Product.updateOne({ _id: id }, [{ $set: { sold: { $max: [0, { $subtract: ['$sold', q] }] } } }])));
  const [a, b] = await Promise.all([Order.collection.deleteMany({ sample: true }), CustomOrder.collection.deleteMany({ sample: true })]);
  console.log(`🗑️  Đã xoá ${a.deletedCount} đơn chính và ${b.deletedCount} đơn theo yêu cầu mẫu. Đơn thật giữ nguyên.`);
}

main()
  .catch((e) => { console.error('❌', e.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
