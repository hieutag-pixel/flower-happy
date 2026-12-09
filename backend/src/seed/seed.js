// Nạp dữ liệu mẫu vào MongoDB:  npm run seed
// CẢNH BÁO: script này XOÁ SẠCH dữ liệu cũ trong database rồi tạo lại.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');

const User = require('../models/User');
const Address = require('../models/Address');
const Category = require('../models/Category');
const Flower = require('../models/Flower');
const FlowerType = require('../models/FlowerType');
const Color = require('../models/Color');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const CustomOrder = require('../models/CustomOrder');
const Discount = require('../models/Discount');
const Post = require('../models/Post');
const Review = require('../models/Review');
const { slugify, orderCodePrefix, orderCode } = require('../utils/helpers');
const data = require('./data');

const IMG = (f) => `/images/products/${f}`;

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Đã kết nối', mongoose.connection.name, '- bắt đầu xoá dữ liệu cũ...');
    await Promise.all(
      [User, Address, Category, Color, Flower, FlowerType, Product, Cart, Order, CustomOrder, Discount, Post, Review].map((M) => M.deleteMany({}))
    );

    // 1. Người dùng
    const admin = await User.create(data.users.admin);
    const clients = [];
    for (const u of data.users.clients) clients.push(await User.create(u));
    await Address.create({ user: clients[0]._id, ...data.address, isDefault: true });

    // 2. Loại sản phẩm (thẻ) & loại hoa
    const cats = await Category.insertMany(data.categories.map((c) => ({ ...c, slug: slugify(c.name) })));
    const catBySlug = Object.fromEntries(cats.map((c) => [c.slug, c._id]));
    // Màu sắc: lấy từ data.colors, loại hoa nào có màu chưa khai báo thì tạo thêm
    await Color.insertMany(data.colors);
    // Bảng Hoa (Hoa hồng, Cúc tana...), rồi loại hoa = hoa + màu. Tạo từng cái để máy chủ tự ghép tên hiển thị
    const flowers = [];
    for (const { flower, color, ...f } of data.flowerTypes) {
      const base = await Flower.ensure(flower);
      const c = await Color.ensure(color);
      const doc = await FlowerType.create({ ...f, flower: base._id, color: c._id });
      doc.colorName = c.name; // tên màu để ghi vào đơn mẫu bên dưới
      flowers.push(doc);
    }
    await FlowerType.syncIndexes(); // chỉ mục chặn trùng hoa + màu
    const flowerByName = Object.fromEntries(flowers.map((f) => [f.name, f._id]));

    // 3. Sản phẩm
    const products = await Product.insertMany(
      data.products.map((p, idx) => ({
        name: p.name,
        slug: slugify(p.name),
        description: p.description,
        originalPrice: p.originalPrice,
        salePrice: p.salePrice || null,
        stock: p.stock,
        sold: 0,
        thumbnail: IMG(p.images[0]),
        images: p.images.map((f, i) => ({ url: IMG(f), isMain: i === 0 })),
        categories: p.categories.map((s) => catBySlug[s]).filter(Boolean),
        components: p.components.map(([name, stems, adjustable, min, max]) => ({
          flowerType: flowerByName[name],
          stems,
          adjustable,
          minStems: min ?? (adjustable ? Math.max(1, Math.ceil(stems / 2)) : stems),
          maxStems: max ?? (adjustable ? stems * 2 : stems),
        })),
        createdAt: new Date(Date.now() - idx * 36e5),
      }))
    );

    // 4. Mã giảm giá
    const now = Date.now();
    const discounts = await Discount.insertMany(
      data.discounts.map(({ for: emails = [], ...d }) => ({
        ...d,
        assignedUsers: clients.filter((c) => emails.includes(c.email)).map((c) => c._id), // mã riêng theo tài khoản
        startDate: new Date(now - 30 * 864e5),
        endDate: new Date(now + (d.days || 90) * 864e5),
      }))
    );

    // 5. Bài viết
    await Post.insertMany(
      data.posts.map((p, i) => ({ ...p, slug: slugify(p.title), author: admin._id, createdAt: new Date(now - i * 3 * 864e5) }))
    );

    // 6. Đơn hàng mẫu trong 30 ngày gần đây (để trang thống kê có số liệu)
    const statuses = ['completed', 'completed', 'completed', 'completed', 'shipping', 'confirmed', 'pending', 'cancelled'];
    const slots = ['08:00 - 10:00', '10:00 - 12:00', '14:00 - 16:00', '16:00 - 18:00'];
    const orders = [];
    for (let i = 0; i < 24; i++) {
      const user = clients[i % clients.length];
      const picks = [products[(i * 7) % products.length], products[(i * 3 + 5) % products.length]].slice(0, (i % 2) + 1);
      const status = statuses[i % statuses.length];
      const items = picks.map((p, k) => {
        const item = {
          product: p._id,
          name: p.name,
          thumbnail: p.thumbnail,
          price: p.price,
          stemChanges: [],
          adjustAmount: 0,
          quantity: k === 0 ? 1 + (i % 2) : 1,
        };
        // Vài đơn mẫu có tăng số cành để demo tiền chênh lệch
        const comp = p.components.find((c) => c.adjustable && c.maxStems > c.stems);
        if (k === 0 && comp && i % 5 === 2) {
          const f = flowers.find((x) => x._id.equals(comp.flowerType));
          const stems = Math.min(comp.stems + 2, comp.maxStems);
          item.stemChanges = [{ flowerType: f._id, flowerName: f.name, defaultStems: comp.stems, stems, pricePerStem: f.pricePerStem }];
          item.adjustAmount = (stems - comp.stems) * f.pricePerStem;
        }
        return item;
      });
      const subTotal = items.reduce((s, it) => s + (it.price + it.adjustAmount) * it.quantity, 0);
      const shippingFee = subTotal >= 500000 ? 0 : 30000;
      const createdAt = new Date(now - (i * 1.2 + 0.5) * 864e5);
      orders.push({
        code: '', // gán bên dưới theo thứ tự thời gian đặt
        user: user._id,
        receiverName: user.fullName,
        receiverPhone: user.phone,
        shippingAddress: '12 Nguyễn Huệ, Phường Sài Gòn, TP. Hồ Chí Minh',
        deliveryDate: new Date(createdAt.getTime() + 864e5),
        deliveryTimeSlot: slots[i % slots.length],
        cardMessage: i % 3 === 0 ? 'Chúc mừng sinh nhật! Luôn vui vẻ nhé ❤' : '',
        items,
        subTotal,
        shippingFee,
        discountAmount: 0,
        total: subTotal + shippingFee,
        paymentMethod: 'COD',
        paymentStatus: status === 'completed' ? 'paid' : 'unpaid',
        status,
        cancelReason: status === 'cancelled' ? 'Khách đổi ý' : '',
        createdAt,
        updatedAt: createdAt,
      });
    }
    // Mã đơn FH-<ngày><tháng><năm>-<STT trong ngày>: đánh số theo thứ tự đặt trong từng ngày
    const seqByDay = {};
    [...orders]
      .sort((a, b) => a.createdAt - b.createdAt)
      .forEach((o) => {
        const day = orderCodePrefix(o.createdAt);
        seqByDay[day] = (seqByDay[day] || 0) + 1;
        o.code = orderCode(o.createdAt, seqByDay[day]);
      });
    await Order.insertMany(orders, { timestamps: false });

    // 6b. Đơn theo yêu cầu mẫu (khách tự chọn kiểu dáng + loại hoa), mã YC-<ngày>-<STT>
    const shipOf = (sub) => (sub >= Number(process.env.FREE_SHIP_FROM || 500000) ? 0 : Number(process.env.SHIPPING_FEE || 30000));
    const customOrders = data.customOrders.map(([styleSlug, picks, note, status], i) => {
      const style = cats.find((c) => c.slug === styleSlug);
      const fl = picks.map(([name, stems]) => {
        const f = flowers.find((x) => x.name === name);
        return { flowerType: f._id, flowerName: f.name, color: f.colorName, stems, pricePerStem: f.pricePerStem };
      });
      const flowerTotal = fl.reduce((s, f) => s + f.stems * f.pricePerStem, 0);
      // Màu hoa của đơn: màu các loại hoa, màu nhiều cành nhất trước (giống server khi khách đặt)
      const stemsByColor = {};
      fl.forEach((f) => { stemsByColor[f.color] = (stemsByColor[f.color] || 0) + f.stems; });
      const colorTone = Object.keys(stemsByColor).sort((a, b) => stemsByColor[b] - stemsByColor[a]).join(', ');
      const subTotal = style.basePrice + flowerTotal;
      const shippingFee = shipOf(subTotal);
      const user = clients[i % clients.length];
      const createdAt = new Date(now - (i * 3 + 1) * 864e5);
      return {
        code: '',
        user: user._id,
        style: style._id,
        styleName: style.name,
        stylePrice: style.basePrice,
        flowers: fl,
        colorTone,
        note,
        receiverName: user.fullName,
        receiverPhone: user.phone,
        shippingAddress: '12 Nguyễn Huệ, Phường Sài Gòn, TP. Hồ Chí Minh',
        deliveryDate: new Date(createdAt.getTime() + 2 * 864e5),
        deliveryTimeSlot: slots[i % slots.length],
        cardMessage: i % 2 ? '' : 'Gửi người thương ❤',
        flowerTotal,
        subTotal,
        shippingFee,
        total: subTotal + shippingFee,
        paymentMethod: i % 3 === 1 ? 'BANKING' : 'COD',
        paymentStatus: status === 'completed' ? 'paid' : 'unpaid',
        status,
        adminNote: status === 'making' ? 'Cửa hàng đang cắm hoa, giao đúng hẹn' : '',
        cancelReason: status === 'cancelled' ? 'Khách đổi ý' : '',
        createdAt,
        updatedAt: createdAt,
      };
    });
    const customSeq = {};
    [...customOrders].sort((a, b) => a.createdAt - b.createdAt).forEach((o) => {
      const day = orderCodePrefix(o.createdAt, 'YC');
      customSeq[day] = (customSeq[day] || 0) + 1;
      o.code = orderCode(o.createdAt, customSeq[day], 'YC');
    });
    await CustomOrder.insertMany(customOrders, { timestamps: false });

    // Cập nhật "đã bán" và tồn kho theo các đơn không bị huỷ
    for (const o of orders.filter((x) => x.status !== 'cancelled')) {
      for (const it of o.items) {
        await Product.updateOne({ _id: it.product }, { $inc: { sold: it.quantity, stock: -it.quantity } });
      }
    }

    // 7. Đánh giá mẫu (từ các đơn đã hoàn thành)
    const reviewed = new Set();
    const reviews = [];
    orders
      .filter((o) => o.status === 'completed')
      .forEach((o, i) => {
        const key = `${o.user}-${o.items[0].product}`;
        if (reviewed.has(key)) return;
        reviewed.add(key);
        reviews.push({
          user: o.user,
          product: o.items[0].product,
          rating: i % 4 === 0 ? 4 : 5,
          comment: data.reviewComments[i % data.reviewComments.length],
        });
      });
    await Review.insertMany(reviews);

    console.log('✅ Seed xong:');
    console.log(`   ${cats.length} loại sản phẩm, ${await Color.countDocuments()} màu, ${flowers.length} loại hoa, ${products.length} sản phẩm`);
    console.log(`   ${discounts.length} mã giảm giá, ${data.posts.length} bài viết, ${orders.length} đơn hàng, ${customOrders.length} đơn theo yêu cầu, ${reviews.length} đánh giá`);
    console.log('   Tài khoản admin :', data.users.admin.email, '/', data.users.admin.password);
    console.log('   Tài khoản khách :', data.users.clients[0].email, '/', data.users.clients[0].password);
  } catch (err) {
    console.error('❌ Seed lỗi:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
