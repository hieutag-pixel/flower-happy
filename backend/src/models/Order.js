// Bảng ĐƠN HÀNG (đơn mua sản phẩm có sẵn) + CHI TIẾT ĐƠN HÀNG (nhúng vào mảng items)
// Đơn khách tự chọn kiểu dáng + loại hoa nằm ở bảng riêng: CustomOrder (Đơn theo yêu cầu)
const mongoose = require('mongoose');

// Loại hoa khách đã chỉnh số cành - lưu lại tên + giá cành tại thời điểm mua
const stemChangeSchema = new mongoose.Schema(
  {
    flowerType: { type: mongoose.Schema.Types.ObjectId, ref: 'FlowerType', required: true }, // mã loại hoa
    flowerName: { type: String, required: true }, // tên loại hoa lúc mua
    defaultStems: { type: Number, required: true }, // số cành mặc định
    stems: { type: Number, required: true }, // số cành khách chọn
    pricePerStem: { type: Number, default: 0 }, // giá mỗi cành lúc mua
  },
  { _id: false }
);

const orderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true }, // mã sản phẩm
  name: { type: String, required: true }, // tên sản phẩm tại thời điểm mua
  thumbnail: { type: String },
  price: { type: Number, required: true }, // giá bán (chưa tính chỉnh số cành)
  stemChanges: [stemChangeSchema], // các loại hoa đã tăng/giảm số cành
  adjustAmount: { type: Number, default: 0 }, // tiền chênh lệch do chỉnh số cành / 1 sản phẩm (có thể âm)
  quantity: { type: Number, required: true, min: 1 }, // số lượng
});

const ORDER_STATUS = ['pending', 'confirmed', 'shipping', 'completed', 'cancelled'];

const orderSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true }, // mã đơn FH-<ngày><tháng><năm>-<STT trong ngày>, ví dụ FH-14112026-003
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // mã người dùng
    discount: { type: mongoose.Schema.Types.ObjectId, ref: 'Discount', default: null }, // mã giảm giá
    discountCode: { type: String, default: '' },
    receiverName: { type: String, required: [true, 'Thiếu tên người nhận'] },
    receiverPhone: { type: String, required: [true, 'Thiếu SĐT người nhận'] },
    shippingAddress: { type: String, required: [true, 'Thiếu địa chỉ giao hàng'] },
    deliveryDate: { type: Date }, // ngày giao
    deliveryTimeSlot: { type: String, default: '' }, // khung giờ giao
    cardMessage: { type: String, default: '' }, // lời nhắn trên thiệp
    items: { type: [orderItemSchema], validate: [(v) => v.length > 0, 'Đơn hàng trống'] },
    subTotal: { type: Number, required: true }, // tạm tính
    shippingFee: { type: Number, default: 0 }, // phí giao hàng
    discountAmount: { type: Number, default: 0 }, // tiền giảm
    total: { type: Number, required: true }, // tổng tiền = subTotal + shippingFee - discountAmount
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
    status: { type: String, enum: ORDER_STATUS, default: 'pending' }, // trạng thái đơn
    cancelReason: { type: String, default: '' }, // lý do huỷ đơn
    note: { type: String, default: '' }, // ghi chú
  },
  { timestamps: true }
);

orderSchema.statics.STATUS = ORDER_STATUS;

module.exports = mongoose.model('Order', orderSchema);
