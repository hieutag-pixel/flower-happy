// Bảng HOA: tên giống hoa (Hoa hồng, Cúc tana, Hướng dương...). Mỗi loại hoa = một hoa + một màu,
// nên "Hoa hồng" chỉ ghi một lần dù có hồng đỏ, hồng trắng, hồng tím...
const mongoose = require('mongoose');

const flowerSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Thiếu tên hoa'], trim: true, unique: true, maxlength: [60, 'Tên hoa quá dài'] },
    status: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const nameRegex = (n) => new RegExp(`^${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');

// "hoa hồng" và "Hoa hồng" là một hoa
flowerSchema.pre('validate', async function () {
  if (!this.isModified('name') || !this.name) return;
  const dup = await this.constructor.findOne({ name: nameRegex(this.name.trim()), _id: { $ne: this._id } });
  if (dup) this.invalidate('name', `Hoa "${dup.name}" đã có`);
});

// Đổi tên hoa thì cập nhật tên hiển thị của các loại hoa thuộc hoa này (VD "Hoa hồng đỏ")
flowerSchema.pre('save', function () { this.$locals.renamed = !this.isNew && this.isModified('name'); });
flowerSchema.post('save', async function (doc) {
  if (!doc.$locals.renamed) return;
  const FlowerType = mongoose.model('FlowerType');
  const types = await FlowerType.find({ flower: doc._id });
  for (const t of types) await t.save(); // eslint-disable-line no-await-in-loop
});

// Lấy hoa theo tên, chưa có thì tạo (dùng khi chuyển dữ liệu cũ và khi seed)
flowerSchema.statics.ensure = async function ensure(name) {
  const n = String(name || '').trim();
  if (!n) return null;
  return (await this.findOne({ name: nameRegex(n) })) || this.create({ name: n });
};

module.exports = mongoose.model('Flower', flowerSchema);
