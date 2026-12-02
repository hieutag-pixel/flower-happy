// Bảng MÀU SẮC: màu của từng loại hoa và các tông màu khách chọn ở trang "Đặt hoa theo yêu cầu".
// Loại hoa lưu tên màu (FlowerType.color = Color.name). Màu nào chưa có thì server tự thêm khi lưu loại hoa.
const mongoose = require('mongoose');

const colorSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Thiếu tên màu'], trim: true, unique: true },
    hex: { type: String, default: '#c9b8a8', match: [/^#[0-9a-f]{6}$/i, 'Mã màu phải có dạng #RRGGBB'] }, // màu chấm tròn hiện cho khách
    status: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Lấy màu theo tên, chưa có thì tạo mới (màu xám be mặc định, admin sửa lại ở mục Màu sắc)
colorSchema.statics.ensure = async function ensure(name) {
  const n = String(name || '').trim();
  if (!n) return null;
  return (await this.findOne({ name: n })) || this.create({ name: n });
};

module.exports = mongoose.model('Color', colorSchema);
