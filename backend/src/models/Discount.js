// Bảng MÃ GIẢM GIÁ
const mongoose = require('mongoose');

const discountSchema = new mongoose.Schema(
  {
    code: { type: String, required: [true, 'Thiếu mã khuyến mãi'], unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ['percentage', 'fixed'], required: true }, // loại giảm: % hoặc số tiền
    value: { type: Number, required: true, min: 0 }, // giá trị giảm
    maxDiscount: { type: Number, default: null }, // giảm tối đa (cho loại %)
    minOrder: { type: Number, default: 0 }, // đơn tối thiểu
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    maxUsage: { type: Number, default: 100 }, // số lượt tối đa
    usedCount: { type: Number, default: 0 }, // số lượt đã dùng
    status: { type: Boolean, default: true },
    description: { type: String, default: '' }, // mô tả ngắn hiện cho khách (VD: "Tri ân khách quen")
    // Mã riêng theo tài khoản: để trống = mọi tài khoản đều dùng được; có danh sách = chỉ những tài khoản này
    assignedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    perUserLimit: { type: Number, default: 1, min: 1 }, // mỗi tài khoản được dùng tối đa bao nhiêu lần
  },
  { timestamps: true }
);

// Kiểm tra dữ liệu khi admin thêm/sửa mã: % không quá 100, giá trị > 0, ngày kết thúc không trước ngày bắt đầu
discountSchema.pre('validate', function () {
  if (!(this.value > 0)) this.invalidate('value', 'Giá trị giảm phải lớn hơn 0');
  else if (this.type === 'percentage' && this.value > 100) this.invalidate('value', 'Giảm theo % không được quá 100%');
  if (this.startDate && this.endDate && this.endDate < this.startDate)
    this.invalidate('endDate', 'Ngày kết thúc phải sau hoặc bằng ngày bắt đầu');
  if (this.maxUsage != null && this.maxUsage < 1) this.invalidate('maxUsage', 'Số lượt tối đa phải từ 1 trở lên');
});

// Kiểm tra mã có dùng được cho đơn có tạm tính subTotal không. Trả về số tiền giảm.
discountSchema.methods.calculate = function (subTotal) {
  const now = new Date();
  if (!this.status) throw new Error('Mã giảm giá đã bị vô hiệu');
  if (now < this.startDate) throw new Error('Mã giảm giá chưa đến thời gian áp dụng');
  if (now > this.endDate) throw new Error('Mã giảm giá đã hết hạn');
  if (this.usedCount >= this.maxUsage) throw new Error('Mã giảm giá đã hết lượt sử dụng');
  if (subTotal < this.minOrder)
    throw new Error(`Mã này dùng cho đơn từ ${this.minOrder.toLocaleString('vi-VN')}đ. Bạn cần mua thêm ${(this.minOrder - subTotal).toLocaleString('vi-VN')}đ`);

  let amount = this.type === 'percentage' ? Math.round((subTotal * this.value) / 100) : this.value;
  if (this.type === 'percentage' && this.maxDiscount) amount = Math.min(amount, this.maxDiscount);
  return Math.min(amount, subTotal);
};

// Mã này có dành cho tài khoản userId không
discountSchema.methods.isForUser = function (userId) {
  return !this.assignedUsers.length || this.assignedUsers.some((u) => String(u) === String(userId));
};

// Số tiền giảm nhiều nhất có thể nhận khi vừa đủ điều kiện đơn tối thiểu (để gợi ý "mua thêm ... để giảm ...")
discountSchema.methods.potential = function (subTotal) {
  const base = Math.max(subTotal, this.minOrder);
  let amount = this.type === 'percentage' ? Math.round((base * this.value) / 100) : this.value;
  if (this.type === 'percentage' && this.maxDiscount) amount = Math.min(amount, this.maxDiscount);
  return Math.min(amount, base);
};

module.exports = mongoose.model('Discount', discountSchema);
