// Bảng ĐƠN THEO YÊU CẦU: khách tự chọn kiểu dáng (bó, giỏ, bình, hộp...) và từng loại hoa + số cành
// ở trang "Đặt hoa theo yêu cầu". Giá tính ngay khi đặt nên không còn bước báo giá:
//   tiền hoa = Σ số cành × giá mỗi cành;  tổng = phí kiểu dáng + tiền hoa + phí giao hàng
const mongoose = require('mongoose');

// Loại hoa khách chọn - lưu tên + giá cành tại thời điểm đặt
const customFlowerSchema = new mongoose.Schema(
  {
    flowerType: { type: mongoose.Schema.Types.ObjectId, ref: 'FlowerType', required: true }, // mã loại hoa
    flowerName: { type: String, required: true }, // tên loại hoa lúc đặt
    color: { type: String, default: '' },
    stems: { type: Number, required: true, min: 1 }, // số cành
    pricePerStem: { type: Number, required: true, min: 0 }, // giá mỗi cành lúc đặt
  },
  { _id: false }
);

// pending: chờ xác nhận | confirmed: đã xác nhận | making: đang cắm hoa | shipping: đang giao | completed | cancelled
const CUSTOM_STATUS = ['pending', 'confirmed', 'making', 'shipping', 'completed', 'cancelled'];

const customOrderSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true }, // YC-<ngày><tháng><năm>-<STT trong ngày>, ví dụ YC-20112026-001
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // mã người dùng
    style: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true }, // kiểu dáng (thẻ loại style)
    styleName: { type: String, required: true }, // tên kiểu dáng lúc đặt
    stylePrice: { type: Number, default: 0 }, // phí kiểu dáng lúc đặt
    flowers: { type: [customFlowerSchema], validate: [(v) => v.length > 0, 'Chưa chọn loại hoa nào'] },
    colorTone: { type: String, default: '' }, // màu hoa của đơn, server tự ghi từ màu các loại hoa (vd: "Trắng, Hồng")
    note: { type: String, default: '' }, // mô tả thêm (giấy gói, nơ, phong cách...)
    receiverName: { type: String, required: [true, 'Thiếu tên người nhận'] },
    receiverPhone: { type: String, required: [true, 'Thiếu SĐT người nhận'] },
    shippingAddress: { type: String, required: [true, 'Thiếu địa chỉ giao hàng'] },
    deliveryDate: { type: Date, required: [true, 'Thiếu ngày giao'] },
    deliveryTimeSlot: { type: String, default: '' },
    cardMessage: { type: String, default: '' }, // lời nhắn trên thiệp
    flowerTotal: { type: Number, required: true }, // tiền hoa
    subTotal: { type: Number, required: true }, // phí kiểu dáng + tiền hoa
    shippingFee: { type: Number, default: 0 },
    total: { type: Number, required: true }, // subTotal + shippingFee
    paymentMethod: { type: String, enum: ['COD', 'BANKING', 'VNPAY'], default: 'COD' },
    paymentStatus: { type: String, enum: ['unpaid', 'paid'], default: 'unpaid' },
    paidAt: { type: Date }, // lúc VNPay báo thanh toán thành công
    // Hoàn tiền cho đơn đã thanh toán rồi bị huỷ: none = không cần, pending = cửa hàng chưa hoàn, done = đã hoàn
    refundStatus: { type: String, enum: ['none', 'pending', 'done'], default: 'none' },
    refundedAt: { type: Date },
    // Thông tin giao dịch VNPay (chỉ có ở đơn chọn VNPay). simulated: thanh toán ở trang VNPay giả lập
    vnpay: {
      txnRef: String,
      transactionNo: String,
      bankCode: String,
      payDate: String,
      responseCode: String,
      simulated: Boolean,
    },
    status: { type: String, enum: CUSTOM_STATUS, default: 'pending' },
    adminNote: { type: String, default: '' }, // lời nhắn của cửa hàng cho khách (ví dụ: đổi tông hoa vì hết hàng)
    cancelReason: { type: String, default: '' },
    // true: lúc đặt đã trừ số cành trong kho loại hoa -> huỷ đơn thì cộng lại.
    // Đơn tạo trước khi có tồn kho cành để false nên huỷ không cộng nhầm.
    stockDeducted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

customOrderSchema.statics.STATUS = CUSTOM_STATUS;

module.exports = mongoose.model('CustomOrder', customOrderSchema);
