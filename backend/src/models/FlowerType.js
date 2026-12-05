// Bảng LOẠI HOA (Hoa hồng, Cúc tana, Lavender...)
const mongoose = require('mongoose');
const Color = require('./Color');

const flowerTypeSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Thiếu tên loại hoa'], trim: true, unique: true },
    color: { type: String }, // màu sắc
    image: { type: String }, // ảnh
    pricePerStem: { type: Number, default: 0, min: [0, 'Giá mỗi cành không được âm'] }, // giá mỗi cành (dùng khi khách tăng/giảm số cành)
    // Số cành còn trong kho, dùng cho đơn đặt theo yêu cầu: đặt đơn thì trừ, huỷ đơn thì cộng lại
    stemStock: {
      type: Number, default: 0, min: [0, 'Số cành tồn không được âm'],
      validate: { validator: Number.isInteger, message: 'Số cành tồn phải là số nguyên' },
    },
    status: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Màu nhập trùng tên màu đã có (khác hoa/thường) thì dùng đúng tên trong bảng Màu sắc: "đỏ" -> "Đỏ"
flowerTypeSchema.pre('validate', async function () {
  if (!this.color || !this.isModified('color')) return;
  // Lỡ gửi mã (_id) của màu thay cho tên màu: đổi sang tên màu, không sinh màu tên là chuỗi mã
  if (/^[a-f0-9]{24}$/i.test(String(this.color).trim())) {
    const byId = await Color.findById(String(this.color).trim());
    if (!byId) { this.invalidate('color', 'Màu sắc không hợp lệ'); return; }
    this.color = byId.name;
    return;
  }
  const found = await Color.findOne({ name: new RegExp(`^${this.color.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
  if (found) this.color = found.name;
});

// Lưu loại hoa thành công rồi mới tạo màu mới (nếu chưa có) trong bảng Màu sắc
flowerTypeSchema.post('save', async function (doc) {
  if (doc.color) await Color.ensure(doc.color);
});

module.exports = mongoose.model('FlowerType', flowerTypeSchema);
