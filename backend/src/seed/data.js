// Dữ liệu mẫu. Giá, tồn kho, mô tả là DỮ LIỆU GIẢ để demo - hãy sửa lại cho đúng thực tế.
module.exports = {
  users: {
    admin: { fullName: 'Quản trị viên', email: 'admin@flowerhappy.vn', password: 'Admin@123', phone: '0900000000', role: 'admin' },
    clients: [
      { fullName: 'Nguyễn Văn An', email: 'khach@flowerhappy.vn', password: 'Khach@123', phone: '0911111111' },
      { fullName: 'Trần Thị Bình', email: 'binh@flowerhappy.vn', password: 'Khach@123', phone: '0922222222' },
      { fullName: 'Lê Minh Châu', email: 'chau@flowerhappy.vn', password: 'Khach@123', phone: '0933333333' },
    ],
  },

  address: {
    receiverName: 'Nguyễn Văn An',
    receiverPhone: '0911111111',
    province: 'TP. Hồ Chí Minh',
    ward: 'Phường Sài Gòn',
    detail: '12 Nguyễn Huệ',
  },

  // type: occasion = Dịp tặng, style = Kiểu dáng
  // basePrice: phí kiểu dáng (giấy gói, giỏ, bình, hộp) dùng ở trang "Đặt hoa theo yêu cầu"
  categories: [
    { name: 'Sinh nhật', type: 'occasion' },
    { name: 'Tình yêu', type: 'occasion' },
    { name: 'Chúc mừng', type: 'occasion' },
    { name: 'Kỷ niệm', type: 'occasion' },
    { name: 'Khai trương', type: 'occasion' },
    // image: ảnh minh hoạ kiểu dáng, lấy từ ảnh sản phẩm cùng kiểu
    { name: 'Bó hoa', type: 'style', basePrice: 50000, description: 'Giấy gói Hàn Quốc, nơ lụa', image: '/images/products/may-hong-nhe-nhang-1.jpg' },
    { name: 'Giỏ hoa', type: 'style', basePrice: 120000, description: 'Giỏ mây đan tay, xốp cắm giữ nước', image: '/images/products/gio-cuc-tana-mini-1.jpg' },
    { name: 'Bình hoa', type: 'style', basePrice: 150000, description: 'Bình gốm hoặc thuỷ tinh, khách giữ lại bình', image: '/images/products/cosmic-glow-1.jpg' },
    { name: 'Hộp hoa', type: 'style', basePrice: 180000, description: 'Hộp giấy cứng hoặc mica, rêu giữ ẩm', image: '/images/products/lux-mica-flower-1.jpg' },
    { name: 'Hoa khô', type: 'style', basePrice: 60000, description: 'Bó nhỏ gói giấy kraft, để được lâu', image: '/images/products/bo-hoa-lavender-kho-1.png' },
  ],

  // Màu sắc: hex là chấm màu cạnh từng loại hoa ở trang Đặt hoa theo yêu cầu, lấy theo màu cánh hoa thật
  colors: [
    { name: 'Đỏ', hex: '#a3122a' }, // hồng đỏ
    { name: 'Hồng', hex: '#e48aa3' }, // cẩm tú cầu, hồng phấn, cẩm chướng
    { name: 'Trắng', hex: '#f7f5ee' }, // hồng trắng, cúc tana, hoa baby
    { name: 'Vàng', hex: '#e6b80f' }, // hướng dương, đồng tiền
    { name: 'Tím', hex: '#8e6fb8' }, // hồng tím, lavender
    { name: 'Xanh', hex: '#8fa89a' }, // lá bạc
  ],

  // pricePerStem: giá mỗi cành (VND) - dùng khi khách tăng/giảm số cành
  // image: ảnh từng loại hoa (client/public/images/flowers), hiện ở trang Đặt hoa theo yêu cầu
  // stemStock: số cành còn trong kho cho đơn đặt theo yêu cầu (đặt đơn trừ, huỷ đơn cộng lại)
  // Loại hoa = hoa + màu. Tên hiển thị máy chủ tự ghép: "Hoa hồng" + "Đỏ" -> "Hoa hồng đỏ".
  // Sản phẩm và đơn mẫu bên dưới gọi loại hoa theo tên hiển thị đó.
  flowerTypes: [
    { flower: 'Hoa hồng', color: 'Đỏ', pricePerStem: 25000, stemStock: 300, image: '/images/flowers/hoa-hong-do.jpg' },
    { flower: 'Hoa hồng', color: 'Hồng', pricePerStem: 25000, stemStock: 250, image: '/images/flowers/hoa-hong-hong.jpg' },
    { flower: 'Hoa hồng', color: 'Trắng', pricePerStem: 28000, stemStock: 200, image: '/images/flowers/hoa-hong-trang.jpg' },
    { flower: 'Hoa hồng', color: 'Tím', pricePerStem: 30000, stemStock: 150, image: '/images/flowers/hoa-hong-tim.jpg' },
    { flower: 'Cẩm tú cầu', color: 'Hồng', pricePerStem: 80000, stemStock: 60, image: '/images/flowers/cam-tu-cau.jpg' },
    { flower: 'Lan hồ điệp', color: 'Hồng', pricePerStem: 120000, stemStock: 40, image: '/images/flowers/lan-ho-diep.jpg' },
    { flower: 'Cúc tana', color: 'Trắng', pricePerStem: 8000, stemStock: 400, image: '/images/flowers/cuc-tana.jpg' },
    { flower: 'Hướng dương', color: 'Vàng', pricePerStem: 35000, stemStock: 120, image: '/images/flowers/huong-duong.jpg' },
    { flower: 'Đồng tiền', color: 'Vàng', pricePerStem: 12000, stemStock: 200, image: '/images/flowers/dong-tien.jpg' },
    { flower: 'Lavender khô', color: 'Tím', pricePerStem: 5000, stemStock: 500, image: '/images/flowers/lavender-kho.jpg' },
    { flower: 'Cẩm chướng', color: 'Hồng', pricePerStem: 15000, stemStock: 250, image: '/images/flowers/cam-chuong.jpg' },
    { flower: 'Hoa baby', color: 'Trắng', pricePerStem: 20000, stemStock: 150, image: '/images/flowers/hoa-baby.jpg' },
    { flower: 'Lá bạc', color: 'Xanh', pricePerStem: 10000, stemStock: 300, image: '/images/flowers/la-bac.jpg' },
  ],

  // Đơn theo yêu cầu mẫu: [kiểu dáng (slug), [[tên loại hoa, số cành]...], ghi chú, trạng thái]
  // Màu hoa của đơn do seed tự tính từ màu các loại hoa
  customOrders: [
    ['bo-hoa', [['Hoa hồng đỏ', 20], ['Hoa baby trắng', 3]], 'Giấy gói đen, nơ đỏ', 'completed'],
    ['gio-hoa', [['Hướng dương vàng', 5], ['Cúc tana trắng', 15], ['Lá bạc xanh', 4]], 'Giỏ to để chúc mừng khai trương', 'completed'],
    ['hop-hoa', [['Hoa hồng hồng', 15], ['Cẩm chướng hồng', 6]], '', 'making'],
    ['binh-hoa', [['Cẩm tú cầu hồng', 2], ['Hoa hồng trắng', 10]], 'Bình thuỷ tinh trong', 'confirmed'],
    ['bo-hoa', [['Hoa hồng tím', 12], ['Lavender khô tím', 20]], 'Thêm thiệp lớn', 'pending'],
    ['hoa-kho', [['Lavender khô tím', 30]], '', 'cancelled'],
  ],

  // components: [tên loại hoa, số cành mặc định, cho tăng giảm, (min cành), (max cành)]
  // Không ghi min/max: loại cho tăng giảm lấy min = 1/2 số cành, max = gấp đôi; loại cố định thì min = max = số cành
  // Ảnh sản phẩm chỉ chụp hoa, không có người. Ảnh do AI tạo (thầy hướng dẫn cho phép), dùng để minh hoạ.
  products: [
    // 3 sản phẩm thêm ngày 01/12/2026 (ảnh tạo bằng Figma AI)
    {
      name: 'Bình Hồng Phấn',
      images: ['binh-hong-phan-1.jpg', 'binh-hong-phan-2.jpg'],
      originalPrice: 850000, salePrice: 790000, stock: 15,
      categories: ['binh-hoa', 'sinh-nhat', 'tinh-yeu'],
      components: [['Hoa hồng hồng', 15, true], ['Hoa baby trắng', 3, true], ['Lá bạc xanh', 4, true]],
      description: 'Bình gốm trắng tròn cắm hồng phấn xen hoa baby và lá bạc, tông hồng dịu dàng cho sinh nhật hay lời chúc gửi người thương.',
    },
    {
      name: 'Hộp Quà Sinh Nhật',
      images: ['hop-qua-sinh-nhat-1.jpg', 'hop-qua-sinh-nhat-2.jpg'],
      originalPrice: 690000, stock: 18,
      categories: ['hop-hoa', 'sinh-nhat', 'chuc-mung'],
      components: [['Hoa hồng hồng', 15, true], ['Hoa baby trắng', 3, true]],
      description: 'Hộp tròn hồng pastel xếp hồng phấn, hồng đào xen hoa baby, thắt nơ vàng và kèm thiệp, gọn gàng để tặng sinh nhật.',
    },
    {
      name: 'Hộp Mica Hướng Dương',
      images: ['hop-mica-huong-duong-1.jpg', 'hop-mica-huong-duong-2.jpg'],
      originalPrice: 780000, salePrice: 720000, stock: 14,
      categories: ['hop-hoa', 'khai-truong', 'chuc-mung'],
      components: [['Hướng dương vàng', 6, true], ['Cúc tana trắng', 10, true], ['Lá bạc xanh', 4, true]],
      description: 'Hộp mica trong suốt cắm hướng dương và cúc tana trắng, buộc nơ vàng, tươi sáng cho ngày khai trương hay chúc mừng thành công.',
    },
    // 4 sản phẩm Hoa khô / Hộp hoa thêm ngày 01/12/2026 (ảnh 1 tạo bằng Canva AI, ảnh 2 bằng Figma AI)
    {
      name: 'Mộc Lavender',
      images: ['moc-lavender-1.jpg', 'moc-lavender-2.jpg'],
      originalPrice: 450000, salePrice: 399000, stock: 20,
      categories: ['hoa-kho', 'ky-niem', 'chuc-mung'],
      components: [['Lavender khô tím', 60, true]],
      description: 'Bình gốm mộc cắm bó lavender khô dày, giữ được nhiều tháng, hợp trang trí phòng khách hay làm quà tân gia.',
    },
    {
      name: 'Lavender & Baby Khô',
      images: ['lavender-baby-kho-1.jpg', 'lavender-baby-kho-2.jpg'],
      originalPrice: 380000, stock: 18,
      categories: ['hoa-kho', 'bo-hoa', 'sinh-nhat', 'ky-niem'],
      components: [['Lavender khô tím', 30, true], ['Hoa baby trắng', 5, true]],
      description: 'Bó lavender khô xen hoa baby khô, gói giấy kraft buộc dây cói, nhẹ nhàng và để được lâu.',
    },
    {
      name: 'Hộp Hoa Khô Vintage',
      images: ['hop-hoa-kho-vintage-1.jpg', 'hop-hoa-kho-vintage-2.jpg'],
      originalPrice: 520000, stock: 15,
      categories: ['hoa-kho', 'hop-hoa', 'ky-niem', 'tinh-yeu'],
      components: [['Lavender khô tím', 25, true], ['Hoa baby trắng', 4, true], ['Lá bạc xanh', 6, true]],
      description: 'Hộp gỗ mộc cắm lavender khô, hoa baby và lá bạc theo phong cách vintage, món quà lưu niệm bền màu.',
    },
    {
      name: 'Hộp Hồng Tím Mộng Mơ',
      images: ['hop-hong-tim-mong-mo-1.jpg', 'hop-hong-tim-mong-mo-2.jpg'],
      originalPrice: 990000, salePrice: 890000, stock: 12,
      categories: ['hop-hoa', 'tinh-yeu', 'ky-niem'],
      components: [['Hoa hồng tím', 20, true], ['Hoa baby trắng', 3, true]],
      description: 'Hộp tròn đen cao xếp kín hồng tím xen hoa baby, sang trọng cho ngày kỷ niệm và lời yêu thuỷ chung.',
    },
    // 2 bình hoa thêm ngày 30/11/2026 (ảnh tạo bằng Canva AI)
    {
      name: 'Bình Thanh Khiết',
      images: ['binh-thanh-khiet-1.jpg', 'binh-thanh-khiet-2.jpg'],
      originalPrice: 1050000, stock: 14,
      categories: ['binh-hoa', 'chuc-mung', 'ky-niem'],
      components: [['Hoa hồng trắng', 12, true], ['Cẩm tú cầu hồng', 3, true], ['Lá bạc xanh', 5, true]],
      description: 'Bình gốm trắng gân sọc cắm hồng kem và cẩm tú cầu xanh nhạt, tông màu thanh nhã cho phòng khách hay bàn làm việc.',
    },
    {
      name: 'Bình Nắng Sớm',
      images: ['binh-nang-som-1.jpg', 'binh-nang-som-2.jpg'],
      originalPrice: 890000, salePrice: 820000, stock: 16,
      categories: ['binh-hoa', 'khai-truong', 'chuc-mung'],
      components: [['Hướng dương vàng', 5, true], ['Cúc tana trắng', 12, true], ['Lá bạc xanh', 4, true]],
      description: 'Bình thuỷ tinh trong với hướng dương rực rỡ và cúc tana trắng, mang năng lượng tươi vui cho ngày khai trương.',
    },
    // 5 sản phẩm thêm ngày 26/11/2026 cho các dịp và kiểu dáng còn ít mẫu (Hộp hoa, Khai trương, Chúc mừng)
    {
      name: 'Hộp Hoa Ngọt Ngào',
      images: ['hop-hoa-ngot-ngao-1.jpg', 'hop-hoa-ngot-ngao-2.jpg'],
      originalPrice: 820000, salePrice: 750000, stock: 12,
      categories: ['hop-hoa', 'sinh-nhat', 'tinh-yeu'],
      components: [['Hoa hồng hồng', 15, true], ['Cẩm chướng hồng', 8, true], ['Hoa baby trắng', 3, true]],
      description: 'Hộp tròn hồng pastel cắm kín hồng phấn, cẩm chướng và hoa baby, quà sinh nhật xinh xắn cho người thương.',
    },
    {
      name: 'Trái Tim Đỏ',
      images: ['trai-tim-do-1.jpg', 'trai-tim-do-2.jpg'],
      originalPrice: 1350000, stock: 16,
      categories: ['hop-hoa', 'tinh-yeu', 'ky-niem'],
      components: [['Hoa hồng đỏ', 30, false]],
      description: 'Hộp hình trái tim xếp kín 30 đoá hồng đỏ, viền ruy băng vàng, dành cho ngày kỷ niệm và Valentine.',
    },
    {
      name: 'Lan Hồ Điệp Thịnh Vượng',
      images: ['lan-ho-diep-thinh-vuong-1.jpg', 'lan-ho-diep-thinh-vuong-2.jpg'],
      originalPrice: 2200000, stock: 15,
      categories: ['binh-hoa', 'khai-truong', 'chuc-mung'],
      components: [['Lan hồ điệp hồng', 5, false]],
      description: 'Chậu sứ trắng 5 cành lan hồ điệp hồng tím phủ rêu xanh, sang trọng cho ngày khai trương, tân gia.',
    },
    {
      name: 'Rạng Rỡ',
      images: ['rang-ro-1.jpg', 'rang-ro-2.jpg'],
      originalPrice: 650000, salePrice: 590000, stock: 15,
      categories: ['bo-hoa', 'chuc-mung'],
      components: [['Hướng dương vàng', 5, true, 3, 9], ['Hoa baby trắng', 3, true], ['Lá bạc xanh', 4, true]],
      description: 'Bó 5 hướng dương gói giấy kraft, nơ vàng, gửi lời chúc mừng tốt nghiệp, thăng chức.',
    },
    {
      name: 'Giỏ Hồng Phát Tài',
      images: ['gio-hong-phat-tai-1.jpg', 'gio-hong-phat-tai-2.jpg'],
      originalPrice: 1150000, stock: 18,
      categories: ['gio-hoa', 'khai-truong', 'chuc-mung'],
      components: [['Hoa hồng đỏ', 20, true], ['Đồng tiền vàng', 12, true], ['Lá bạc xanh', 6, true]],
      description: 'Giỏ mây lớn phối hồng đỏ và đồng tiền vàng, nơ đỏ to, chúc làm ăn phát đạt ngày khai trương.',
    },
    {
      name: 'Mây Hồng Nhẹ Nhàng',
      images: ['may-hong-nhe-nhang-1.jpg', 'may-hong-nhe-nhang-3.jpg'],
      originalPrice: 950000, salePrice: 850000, stock: 15,
      categories: ['bo-hoa', 'sinh-nhat', 'ky-niem'],
      components: [['Cẩm tú cầu hồng', 2, false], ['Lan hồ điệp hồng', 3, false], ['Hoa hồng hồng', 10, true]],
      description: 'Bó hoa tông hồng pastel kết hợp cẩm tú cầu và lan hồ điệp, nhẹ nhàng như một đám mây – món quà tinh tế cho người thương.',
    },
    {
      name: 'Lux Mica Flower',
      images: ['lux-mica-flower-1.jpg', 'lux-mica-flower-2.jpg'],
      originalPrice: 1250000, stock: 18,
      categories: ['hop-hoa', 'ky-niem', 'chuc-mung'],
      components: [['Hoa hồng hồng', 12, true], ['Hoa hồng trắng', 6, true], ['Cẩm chướng hồng', 5, true]],
      description: 'Hộp mica trong suốt sang trọng, hoa hồng và cẩm chướng được cắm trên nền rêu tự nhiên, giữ tươi lâu.',
    },
    {
      name: 'Vườn Nắng',
      images: ['vuon-nang-1.jpg', 'vuon-nang-2.jpg'],
      originalPrice: 780000, stock: 12,
      categories: ['gio-hoa', 'khai-truong', 'chuc-mung'],
      components: [['Hướng dương vàng', 3, false], ['Đồng tiền vàng', 10, true]],
      description: 'Giỏ hoa rực rỡ sắc vàng mang năng lượng tích cực, rất hợp để chúc mừng khai trương, thăng chức.',
    },
    {
      name: 'Lời Yêu Thương',
      images: ['loi-yeu-thuong-1.jpg', 'loi-yeu-thuong-2.jpg'],
      originalPrice: 650000, salePrice: 590000, stock: 20,
      categories: ['bo-hoa', 'tinh-yeu'],
      components: [['Hoa hồng hồng', 15, true, 9, 30], ['Hoa baby trắng', 3, true, 1, 6]],
      description: 'Bó hồng hồng gói giấy đen hiện đại, gửi gắm lời yêu thương ngọt ngào.',
    },
    {
      name: 'Điều Thân Thương',
      images: ['dieu-than-thuong-1.jpg', 'dieu-than-thuong-2.jpg'],
      originalPrice: 720000, stock: 14,
      categories: ['bo-hoa', 'sinh-nhat', 'tinh-yeu'],
      components: [['Hoa hồng đỏ', 5, false], ['Hoa hồng hồng', 10, true], ['Hoa baby trắng', 3, true]],
      description: 'Sự kết hợp giữa hồng đỏ nổi bật và hồng phấn dịu dàng, gói giấy đỏ nơ lớn ấn tượng.',
    },
    {
      name: 'Thổn Thức',
      images: ['thon-thuc-1.jpg', 'thon-thuc-2.jpg'],
      originalPrice: 890000, stock: 10,
      categories: ['bo-hoa', 'tinh-yeu', 'ky-niem'],
      components: [['Hoa hồng đỏ', 20, true, 10, 40], ['Hoa hồng hồng', 5, true, 0, 10]],
      description: 'Bó hoa hồng đỏ thắm với nơ ruy băng lớn – dành cho những khoảnh khắc trái tim thổn thức.',
    },
    {
      name: 'Yêu Thương Đong Đầy',
      images: ['yeu-thuong-dong-day-1.jpg', 'yeu-thuong-dong-day-2.jpg'],
      originalPrice: 550000, stock: 18,
      categories: ['bo-hoa', 'sinh-nhat', 'chuc-mung'],
      components: [['Hướng dương vàng', 1, false], ['Hoa hồng trắng', 6, true], ['Hoa baby trắng', 3, true]],
      description: 'Hướng dương làm điểm nhấn giữa những đoá hồng kem, tươi sáng và ấm áp.',
    },
    {
      name: 'Giỏ Cúc Tana Mini',
      images: ['gio-cuc-tana-mini-1.jpg', 'gio-cuc-tana-mini-2.jpg'],
      originalPrice: 420000, salePrice: 380000, stock: 25,
      categories: ['gio-hoa', 'chuc-mung', 'sinh-nhat'],
      components: [['Cúc tana trắng', 20, false]],
      description: 'Giỏ mây nhỏ xinh đầy cúc tana trắng tinh khôi, phù hợp trang trí bàn làm việc.',
    },
    {
      name: 'Lời Từ Trái Tim',
      images: ['loi-tu-trai-tim-1.jpg', 'loi-tu-trai-tim-2.jpg'],
      originalPrice: 1500000, salePrice: 1350000, stock: 16,
      categories: ['bo-hoa', 'tinh-yeu', 'ky-niem'],
      components: [['Hoa hồng đỏ', 50, false], ['Lá bạc xanh', 5, true]],
      description: 'Bó 50 đoá hồng đỏ – lời tỏ tình trọn vẹn nhất từ trái tim.',
    },
    {
      name: 'Yêu Thương Ngọt Ngào',
      images: ['yeu-thuong-ngot-ngao-1.jpg', 'yeu-thuong-ngot-ngao-2.jpg'],
      originalPrice: 690000, stock: 16,
      categories: ['bo-hoa', 'sinh-nhat', 'tinh-yeu'],
      components: [['Hoa hồng hồng', 12, true], ['Hoa hồng trắng', 6, true], ['Hoa baby trắng', 3, true]],
      description: 'Tông hồng – trắng ngọt ngào, gói giấy hồng phấn đáng yêu.',
    },
    {
      name: 'Lạc Thần',
      images: ['lac-than-1.jpg', 'lac-than-2.jpg'],
      originalPrice: 980000, stock: 19,
      categories: ['gio-hoa', 'chuc-mung', 'ky-niem'],
      components: [['Hoa hồng hồng', 30, true], ['Lá bạc xanh', 5, true]],
      description: 'Giỏ hồng phấn bung nở rực rỡ, sang trọng và đầy nữ tính.',
    },
    {
      name: 'Bên Hiên Nhà',
      images: ['ben-hien-nha-1.jpg', 'ben-hien-nha-2.jpg'],
      originalPrice: 850000, stock: 11,
      categories: ['gio-hoa', 'chuc-mung', 'sinh-nhat'],
      components: [['Hoa hồng trắng', 20, true], ['Hoa hồng hồng', 5, true], ['Lá bạc xanh', 5, true]],
      description: 'Giỏ hoa hồng kem – trắng thanh lịch, mang lại cảm giác bình yên như góc hiên nhà.',
    },
    {
      name: 'Cosmic Glow',
      images: ['cosmic-glow-1.jpg', 'cosmic-glow-2.jpg'],
      originalPrice: 1100000, stock: 17,
      categories: ['binh-hoa', 'khai-truong', 'chuc-mung'],
      components: [['Lan hồ điệp hồng', 5, false], ['Cẩm chướng hồng', 10, true]],
      description: 'Bình hoa tông hồng rực rỡ, phong cách hiện đại – điểm nhấn cho không gian sống.',
    },
    {
      name: 'Bó Hoa Lavender Khô',
      images: ['bo-hoa-lavender-kho-1.png', 'bo-hoa-lavender-kho-2.jpg'],
      originalPrice: 350000, salePrice: 299000, stock: 30,
      categories: ['hoa-kho', 'bo-hoa', 'ky-niem'],
      components: [['Lavender khô tím', 40, true, 20, 80]],
      description: 'Bó lavender khô thơm dịu, giữ được nhiều tháng – món quà lưu giữ kỷ niệm.',
    },
    {
      name: 'Chỉ Yêu Mình Em',
      images: ['chi-yeu-minh-em-1.jpg', 'chi-yeu-minh-em-2.jpg'],
      originalPrice: 990000, stock: 10,
      categories: ['bo-hoa', 'tinh-yeu'],
      components: [['Hoa hồng đỏ', 33, false]],
      description: 'Bó 33 hồng đỏ gói giấy đen – thông điệp "chỉ yêu mình em" mạnh mẽ.',
    },
    {
      name: 'Garden Style',
      images: ['garden-style-1.jpg', 'garden-style-2.jpg'],
      originalPrice: 620000, stock: 15,
      categories: ['bo-hoa', 'sinh-nhat', 'chuc-mung'],
      components: [['Đồng tiền vàng', 5, true], ['Hoa hồng hồng', 6, true], ['Hoa hồng trắng', 4, true]],
      description: 'Bó hoa phong cách vườn với nhiều màu sắc tươi vui, tự nhiên.',
    },
    {
      name: 'Mini Flower Vase',
      images: ['mini-flower-vase-1.jpg', 'mini-flower-vase-2.jpg'],
      originalPrice: 390000, stock: 20,
      categories: ['binh-hoa', 'chuc-mung'],
      components: [['Cúc tana trắng', 15, false], ['Lá bạc xanh', 3, true]],
      description: 'Bình cúc tana mini xinh xắn, thích hợp trang trí bàn trà, bàn làm việc.',
    },
    {
      name: 'Kisses',
      images: ['kisses-1.jpg', 'kisses-2.jpg'],
      originalPrice: 480000, stock: 18,
      categories: ['bo-hoa', 'tinh-yeu', 'sinh-nhat'],
      components: [['Cẩm chướng hồng', 7, true], ['Hoa hồng hồng', 5, true]],
      description: 'Bó hoa nhỏ nhắn đáng yêu với cẩm chướng và hồng phấn – như một nụ hôn ngọt ngào.',
    },
    {
      name: 'Tuổi Mộng Mơ',
      images: ['tuoi-mong-mo-1.jpg', 'tuoi-mong-mo-2.jpg'],
      originalPrice: 560000, stock: 14,
      categories: ['bo-hoa', 'sinh-nhat'],
      components: [['Hoa hồng trắng', 7, true], ['Hoa baby trắng', 3, true], ['Lá bạc xanh', 3, true]],
      description: 'Bó hồng kem gói giấy xanh mint tươi mát, dành cho tuổi trẻ mộng mơ.',
    },
    {
      name: 'Ân Cần',
      images: ['an-can-1.jpg', 'an-can-2.jpg'],
      originalPrice: 590000, stock: 13,
      categories: ['bo-hoa', 'ky-niem', 'sinh-nhat'],
      components: [['Hoa hồng tím', 9, false], ['Lá bạc xanh', 3, true]],
      description: 'Bó hồng tím thuỷ chung, gửi lời quan tâm ân cần đến người bạn trân quý.',
    },
  ],

  // for: email các tài khoản được cấp mã (bỏ trống = mã chung). perUserLimit: số lần mỗi tài khoản được dùng.
  discounts: [
    { code: 'WELCOME10', description: 'Chào bạn mới', type: 'percentage', value: 10, maxDiscount: 100000, minOrder: 300000, maxUsage: 200 },
    { code: 'GIAM50K', description: 'Ưu đãi đơn lớn', type: 'fixed', value: 50000, minOrder: 500000, maxUsage: 100, perUserLimit: 2 },
    { code: 'VALENTINE', description: 'Mùa yêu thương', type: 'percentage', value: 15, maxDiscount: 200000, minOrder: 800000, maxUsage: 50, days: 14 },
    // Mã cấp riêng cho từng tài khoản, số lượt giới hạn
    { code: 'AN30K', description: 'Tri ân khách quen', type: 'fixed', value: 30000, minOrder: 200000, maxUsage: 3, perUserLimit: 3, for: ['khach@flowerhappy.vn'] },
    { code: 'BINH15', description: 'Quà sinh nhật', type: 'percentage', value: 15, maxDiscount: 80000, minOrder: 400000, maxUsage: 2, perUserLimit: 2, for: ['binh@flowerhappy.vn'] },
    { code: 'CHAU20K', description: 'Cảm ơn bạn đã đánh giá', type: 'fixed', value: 20000, minOrder: 150000, maxUsage: 5, perUserLimit: 5, for: ['chau@flowerhappy.vn'] },
    { code: 'VIP100K', description: 'Khách hàng thân thiết', type: 'fixed', value: 100000, minOrder: 1000000, maxUsage: 2, perUserLimit: 1, for: ['khach@flowerhappy.vn', 'binh@flowerhappy.vn'] },
  ],

  posts: [
    {
      title: 'Ý nghĩa màu sắc của hoa hồng',
      thumbnail: '/images/products/thon-thuc-1.jpg',
      summary: 'Mỗi màu hoa hồng mang một thông điệp riêng. Cùng Flower Happy tìm hiểu để chọn đúng món quà.',
      content:
        '<p><b>Hồng đỏ</b> – tình yêu nồng cháy, lời tỏ tình trọn vẹn.</p><p><b>Hồng phấn</b> – sự dịu dàng, biết ơn và ngưỡng mộ.</p><p><b>Hồng trắng</b> – sự thuần khiết, khởi đầu mới.</p><p><b>Hồng tím</b> – tình yêu thuỷ chung, sự trân trọng.</p>',
    },
    {
      title: 'Cách giữ hoa tươi lâu tại nhà',
      thumbnail: '/images/products/mini-flower-vase-1.jpg',
      summary: '5 mẹo đơn giản giúp bó hoa của bạn tươi thêm vài ngày.',
      content:
        '<ol><li>Cắt chéo gốc hoa 2–3cm trước khi cắm.</li><li>Thay nước mỗi ngày, rửa sạch bình.</li><li>Tỉa bỏ lá ngập trong nước.</li><li>Đặt hoa nơi thoáng mát, tránh nắng trực tiếp.</li><li>Có thể thêm một chút đường hoặc dưỡng hoa vào nước.</li></ol>',
    },
    {
      title: 'Gợi ý chọn hoa khai trương hợp phong thuỷ',
      thumbnail: '/images/products/vuon-nang-1.jpg',
      summary: 'Hoa tông vàng, đỏ tượng trưng cho tài lộc và may mắn trong ngày khai trương.',
      content:
        '<p>Ngày khai trương nên chọn hoa có màu sắc tươi sáng như <b>vàng</b> (tài lộc), <b>đỏ</b> (may mắn). Hướng dương, đồng tiền và lan hồ điệp là những lựa chọn phổ biến.</p>',
    },
  ],

  reviewComments: [
    'Hoa rất tươi, gói đẹp, giao đúng giờ. Người nhận rất thích!',
    'Shop tư vấn nhiệt tình, hoa giống hình 100%.',
    'Giao nhanh, thiệp viết tay đẹp. Sẽ ủng hộ tiếp.',
    'Hoa đẹp nhưng giao trễ khoảng 15 phút, vẫn ổn.',
  ],
};
