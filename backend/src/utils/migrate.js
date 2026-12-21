// Chuyển dữ liệu cũ khi máy chủ khởi động (chạy nhiều lần cũng không sao, không cần "npm run seed").
const Color = require('../models/Color');
const Flower = require('../models/Flower');
const FlowerType = require('../models/FlowerType');
const Banner = require('../models/Banner');

// Từ 08/12/2026 bảng Loại hoa không còn ô "tên loại hoa" nhập tay mà là mã hoa (bảng Hoa) + mã màu (bảng Màu sắc).
// Loại hoa cũ:
// - chưa có mã hoa: lấy tên cũ, bỏ chữ màu ở cuối ("Hoa hồng đỏ" -> hoa "Hoa hồng"), tạo hoa nếu chưa có rồi gắn vào;
// - còn lưu tên màu ("Đỏ"): đổi sang mã màu của màu đó (chưa có thì tạo).
// Xong thì lưu lại để máy chủ ghép tên hiển thị "tên hoa + màu".
async function migrateFlowerTypes() {
  const raw = await FlowerType.collection.find({
    $or: [{ flower: { $exists: false } }, { flower: null }, { color: { $type: 'string' } }],
  }).toArray();
  for (const t of raw) {
    const set = {};
    const colorName = typeof t.color === 'string' ? t.color.trim() : '';
    if (typeof t.color === 'string') {
      // eslint-disable-next-line no-await-in-loop
      const c = colorName ? await Color.ensure(colorName) : null;
      set.color = c ? c._id : null;
    }
    if (!t.flower) {
      let base = String(t.name || '').trim();
      if (colorName && base.toLowerCase().endsWith(` ${colorName.toLowerCase()}`)) base = base.slice(0, -(colorName.length + 1)).trim();
      // eslint-disable-next-line no-await-in-loop
      if (base) set.flower = (await Flower.ensure(base))._id;
    }
    // eslint-disable-next-line no-await-in-loop
    await FlowerType.collection.updateOne({ _id: t._id }, { $set: set });
    // eslint-disable-next-line no-await-in-loop
    const doc = await FlowerType.findById(t._id);
    // eslint-disable-next-line no-await-in-loop
    try { await doc.save(); console.log(`   Loại hoa "${t.name}" -> "${doc.name}"`); } catch (e) { console.warn(`⚠️  Loại hoa "${t.name}": ${e.message}`); }
  }
  // Bỏ ràng buộc "tên loại hoa không trùng" cũ: giờ chặn trùng theo cặp hoa + màu
  const indexes = await FlowerType.collection.indexes().catch(() => []);
  if (indexes.some((i) => i.name === 'name_1')) await FlowerType.collection.dropIndex('name_1').catch(() => {});
  await FlowerType.syncIndexes().catch((e) => console.warn('⚠️  Chưa tạo được chỉ mục hoa + màu:', e.message));
}

// Từ 21/12/2026 trang chủ có slider 3 banner: bảng Banner còn trống thì tạo 3 banner mặc định
// (ảnh thiết kế sẵn trong client/public/images/banners). Đã có thì giữ nguyên ảnh admin đã đổi.
async function ensureBanners() {
  if (await Banner.estimatedDocumentCount()) return;
  await Banner.insertMany(Banner.DEFAULTS);
  console.log('   Đã tạo 3 banner mặc định cho trang chủ');
}

module.exports = async function migrate() {
  try {
    await migrateFlowerTypes();
  } catch (e) {
    console.error('⚠️  Lỗi khi chuyển dữ liệu loại hoa:', e.message);
  }
  try {
    await ensureBanners();
  } catch (e) {
    console.error('⚠️  Lỗi khi tạo banner mặc định:', e.message);
  }
};
