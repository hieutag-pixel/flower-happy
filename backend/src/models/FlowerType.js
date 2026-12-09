// Bảng LOẠI HOA = một HOA (mã hoa) + một MÀU (mã màu), VD Hoa hồng + Đỏ, Hoa hồng + Trắng.
// Tên hiển thị (name) không nhập tay: máy chủ tự ghép "tên hoa + màu" mỗi lần lưu ("Hoa hồng đỏ"),
// để các chỗ khác (giỏ hàng, sản phẩm, đơn hàng) vẫn đọc được tên mà không phải tra thêm bảng Hoa.
const mongoose = require('mongoose');
const Color = require('./Color');
const Flower = require('./Flower');

const flowerTypeSchema = new mongoose.Schema(
  {
    flower: { type: mongoose.Schema.Types.ObjectId, ref: 'Flower', required: [true, 'Chưa chọn hoa'] }, // mã hoa
    color: { type: mongoose.Schema.Types.ObjectId, ref: 'Color', required: [true, 'Chưa chọn màu'] }, // mã màu
    name: { type: String, trim: true }, // tên hiển thị, tự ghép từ tên hoa + màu
    image: { type: String }, // ảnh
    pricePerStem: { type: Number, default: 0, min: [0, 'Giá mỗi cành không được âm'] }, // giá mỗi cành (dùng khi khách tăng/giảm số cành)
    // Số cành còn trong kho, dùng cho đơn đặt theo yêu cầu: đặt đơn thì trừ, huỷ đơn thì cộng lại
    stemStock: {
      type: Number, default: 0, min: [0, 'Số cành tồn không được âm'],
      validate: { validator: Number.isInteger, message: 'Số cành tồn phải là số nguyên' },
    },
    status: { type: Boolean, default: true },
  },
  // Chỉ mục tạo trong utils/migrate.js sau khi chuyển dữ liệu cũ (dữ liệu cũ chưa có mã hoa sẽ làm hỏng chỉ mục trùng)
  { timestamps: true, autoIndex: false }
);

// Mỗi hoa chỉ có một loại cho mỗi màu
flowerTypeSchema.index({ flower: 1, color: 1 }, { unique: true });

// Trước khi lưu: kiểm tra hoa và màu có thật, chặn trùng hoa + màu, ghép tên hiển thị "tên hoa + tên màu"
flowerTypeSchema.pre('validate', async function () {
  if (!this.flower || !this.color) return; // báo "Chưa chọn hoa" / "Chưa chọn màu"
  const [flower, color] = await Promise.all([Flower.findById(this.flower), Color.findById(this.color)]);
  if (!flower) { this.invalidate('flower', 'Hoa không tồn tại'); return; }
  if (!color) { this.invalidate('color', 'Màu sắc không tồn tại'); return; }
  const dup = await this.constructor.findOne({ flower: flower._id, color: color._id, _id: { $ne: this._id } });
  if (dup) { this.invalidate('color', `Đã có loại "${dup.name}", không thêm trùng hoa và màu`); return; }
  this.name = `${flower.name} ${color.name.toLowerCase()}`;
});

module.exports = mongoose.model('FlowerType', flowerTypeSchema);
