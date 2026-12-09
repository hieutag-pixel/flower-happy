// Bảng MÀU SẮC: màu của từng loại hoa và các tông màu khách chọn ở trang "Đặt hoa theo yêu cầu".
// Loại hoa lưu mã màu (FlowerType.color = Color._id). Màu mới thêm ở mục Màu sắc rồi mới chọn được cho loại hoa.
const mongoose = require('mongoose');

const colorSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Thiếu tên màu'], trim: true, unique: true },
    hex: { type: String, default: '#c9b8a8', match: [/^#[0-9a-f]{6}$/i, 'Mã màu phải có dạng #RRGGBB'] }, // màu chấm tròn hiện cho khách
    status: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// So tên màu không phân biệt hoa/thường ("Đỏ" và "đỏ" là một màu)
const nameRegex = (n) => new RegExp(`^${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
colorSchema.pre('validate', async function () {
  if (!this.isModified('name') || !this.name) return;
  // Tên màu là chuỗi mã 24 ký tự (VD 6b1186d4aafc43cab35ea9cb) là dữ liệu lỗi, không nhận
  if (/^[a-f0-9]{24}$/i.test(this.name.trim())) { this.invalidate('name', 'Tên màu không hợp lệ'); return; }
  const dup = await this.constructor.findOne({ name: nameRegex(this.name.trim()), _id: { $ne: this._id } });
  if (dup) this.invalidate('name', `Màu "${dup.name}" đã có`);
});

// Đổi tên màu thì ghép lại tên hiển thị của các loại hoa dùng màu này ("Hoa hồng đỏ" -> "Hoa hồng đỏ tươi")
colorSchema.pre('save', function () { this.$locals.renamed = !this.isNew && this.isModified('name'); });
colorSchema.post('save', async function (doc) {
  if (!doc.$locals.renamed) return;
  const types = await mongoose.model('FlowerType').find({ color: doc._id });
  for (const t of types) await t.save(); // eslint-disable-line no-await-in-loop
});

// Lấy màu theo tên, chưa có thì tạo mới (màu xám be mặc định, admin sửa lại ở mục Màu sắc)
colorSchema.statics.ensure = async function ensure(name) {
  const n = String(name || '').trim();
  if (!n) return null;
  return (await this.findOne({ name: nameRegex(n) })) || this.create({ name: n });
};

module.exports = mongoose.model('Color', colorSchema);
