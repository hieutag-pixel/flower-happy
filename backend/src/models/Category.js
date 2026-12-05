// Bảng LOẠI SẢN PHẨM (thẻ). Quan hệ n-n với Sản phẩm qua mảng product.categories
// (thay cho bảng trung gian SẢN PHẨM - LOẠI trong ERD)
const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Thiếu tên thẻ'], trim: true }, // tên thẻ
    slug: { type: String, required: [true, 'Thiếu tên thẻ'], unique: true },
    // loại thẻ: occasion = Dịp tặng (Sinh nhật, Tình yêu...), style = Kiểu dáng (Bó, Giỏ, Bình...)
    type: { type: String, enum: ['occasion', 'style'], default: 'occasion' },
    // Phí kiểu dáng (giấy gói, giỏ, bình, hộp...) - chỉ dùng cho thẻ Kiểu dáng ở trang "Đặt hoa theo yêu cầu"
    basePrice: { type: Number, default: 0, min: [0, 'Phí kiểu dáng không được âm'] },
    description: { type: String, default: '' }, // mô tả ngắn kiểu dáng hiện cho khách khi đặt theo yêu cầu
    image: { type: String, default: '' }, // ảnh minh hoạ kiểu dáng (hiện sẵn ở trang Đặt hoa theo yêu cầu)
    status: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Không cho hai thẻ cùng nhóm (dịp tặng / kiểu dáng) trùng tên, không phân biệt hoa/thường và khoảng trắng thừa
const nameRegex = (n) => new RegExp(`^\\s*${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i');
categorySchema.pre('validate', async function () {
  if (!this.name || !(this.isModified('name') || this.isModified('type'))) return;
  this.name = this.name.trim();
  const dup = await this.constructor.findOne({ name: nameRegex(this.name), type: this.type, _id: { $ne: this._id } });
  if (dup) this.invalidate('name', `${this.type === 'style' ? 'Kiểu dáng' : 'Dịp tặng'} "${dup.name}" đã có`);
});

module.exports = mongoose.model('Category', categorySchema);
