// Trang chi tiết sản phẩm
let product;
const stems = {}; // số cành khách đang chọn theo từng loại hoa: { flowerTypeId: số cành }

async function loadReviews() {
  const { data } = await api(`/products/${product._id}/reviews`);
  $('#reviews').innerHTML = data.length
    ? data.map((r) => `<div class="review"><b>${esc(r.user?.fullName || 'Khách')}</b> <span class="stars">${stars(r.rating)}</span>
        <span class="muted" style="font-size:13px">• ${fmtDate(r.createdAt)}</span><p style="margin:4px 0 0">${esc(r.comment)}</p></div>`).join('')
    : '<p class="muted">Chưa có đánh giá nào.</p>';
}

// Tiền chênh lệch = Σ (số cành chọn − số cành mặc định) × giá mỗi cành
// (chỉ để hiển thị - server tự tính lại từ database khi thêm vào giỏ)
const adjustOf = () =>
  product.components.reduce((s, c) => (c.flowerType ? s + (stems[c.flowerType._id] - c.stems) * (c.flowerType.pricePerStem || 0) : s), 0);

// Danh sách loại hoa đã chỉnh để gửi lên server
const stemChangesPayload = () =>
  product.components
    .filter((c) => c.flowerType && stems[c.flowerType._id] !== c.stems)
    .map((c) => ({ flowerType: c.flowerType._id, stems: stems[c.flowerType._id] }));

// Cập nhật giá + số cành trên giao diện
function refreshPrice() {
  const adj = adjustOf();
  const onSale = product.salePrice != null && product.salePrice < product.originalPrice;
  $('#price').innerHTML = `${money(Math.max(product.price + adj, 0))}${onSale ? `<del>${money(product.originalPrice + adj)}</del>` : ''}`;
  $('#adjustLine').innerHTML = adj
    ? `Điều chỉnh: <b>${moneySigned(adj)}</b> so với mẫu gốc <a id="resetStems">Đặt lại</a>`
    : '';
  if (adj) $('#resetStems').onclick = () => { product.components.forEach((c) => c.flowerType && (stems[c.flowerType._id] = c.stems)); refreshPrice(); };
  product.components.forEach((c) => {
    if (!c.flowerType || !c.adjustable) return;
    const id = c.flowerType._id;
    const box = document.querySelector(`.stem-ctrl[data-id="${id}"]`);
    box.querySelector('b').textContent = stems[id];
    box.querySelector('.dec').disabled = stems[id] <= c.minStems;
    box.querySelector('.inc').disabled = stems[id] >= c.maxStems;
    box.classList.toggle('changed', stems[id] !== c.stems);
  });
}

function componentRow(c) {
  const f = c.flowerType;
  const stemCell = c.adjustable
    ? `<div class="stem-ctrl" data-id="${f._id}"><button type="button" class="dec" aria-label="Giảm">−</button><b>${c.stems}</b><button type="button" class="inc" aria-label="Tăng">+</button></div>
       <small>Từ ${c.minStems} đến ${c.maxStems} cành</small>`
    : `${c.stems}<small>Cố định</small>`;
  return `<tr><td>${esc(f.name)}</td><td>${f.pricePerStem ? money(f.pricePerStem) : '—'}</td><td>${stemCell}</td></tr>`;
}

// Nút số lượng, Thêm vào giỏ, Mua ngay (chỉ khi đã đăng nhập)
function setupOrderButtons() {
  const qty = $('#qty');
  // Số lượng phải là số nguyên từ 1 đến số còn trong kho. Gõ sai (0, số âm, số lẻ, để trống) thì báo lỗi và đưa về giá trị hợp lệ
  const validQty = () => {
    const n = Number(qty.value);
    if (qty.value.trim() === '' || !Number.isInteger(n) || n < 1) {
      toast('Số lượng phải là số nguyên từ 1 trở lên', 'err');
      qty.value = Math.min(Math.max(Math.floor(n) || 1, 1), product.stock);
      return null;
    }
    if (n > product.stock) { toast(`Chỉ còn ${product.stock} sản phẩm trong kho`, 'err'); qty.value = product.stock; return null; }
    return n;
  };
  qty.onchange = validQty;
  $('#minus').onclick = () => (qty.value = Math.max(1, (Math.floor(Number(qty.value)) || 1) - 1));
  $('#plus').onclick = () => (qty.value = Math.min(product.stock, (Math.floor(Number(qty.value)) || 0) + 1));
  const options = () => ({ stemChanges: stemChangesPayload() });
  $('#addBtn').onclick = () => { const n = validQty(); if (n) addToCart(product._id, n, options()); };
  $('#buyBtn').onclick = async () => { const n = validQty(); if (n && (await addToCart(product._id, n, options()))) location.href = '/checkout.html'; }; // Mua ngay: đi thẳng tới trang thanh toán
}

document.addEventListener('DOMContentLoaded', async () => {
  const slug = qs('slug');
  try {
    const res = await api(`/products/${encodeURIComponent(slug)}`);
    product = res.data;
    product.components = product.components.filter((c) => c.flowerType);
    product.components.forEach((c) => (stems[c.flowerType._id] = c.stems));
    document.title = `${product.name} | Flowers Happy`;
    const canAdjust = product.components.some((c) => c.adjustable);
    const guest = isGuest(); // khách chưa đăng nhập: xem và tham khảo giá, không đặt được
    $('#detail').innerHTML = `
      <div class="gallery">
        <img class="main" id="mainImg" src="${product.thumbnail}" alt="${esc(product.name)}">
        <div class="thumbs">${product.images.map((im, i) => `<img src="${im.url}" class="${i === 0 ? 'active' : ''}" alt="">`).join('')}</div>
      </div>
      <div>
        <div>${product.categories.map((c) => `<a class="tag" href="/products.html?category=${c.slug}">${esc(c.name)}</a>`).join('')}</div>
        <h1>${esc(product.name)}</h1>
        <p><span class="stars">${stars(res.rating.average)}</span> <span class="muted">${res.rating.average || 0}/5 (${res.rating.count} đánh giá) • Đã bán ${product.sold}</span></p>
        <div class="price" id="price"></div>
        <div class="adjust-line" id="adjustLine"></div>
        <p>${esc(product.description)}</p>
        <h4>Thành phần</h4>
        ${canAdjust ? '<p class="hint" style="margin-top:-6px">Bấm − / + để tăng giảm số cành, giá cập nhật theo giá mỗi cành.</p>' : ''}
        <table class="components"><tr><th>Loại hoa</th><th>Giá mỗi cành</th><th>Số cành</th></tr>
          ${product.components.map(componentRow).join('')}
        </table>
        <a class="custom-hint" href="/custom.html"><span class="hand">${ICONS.pointRight}</span><span>Muốn tự chọn kiểu dáng và loại hoa? <b>Đặt hoa theo yêu cầu</b></span></a>
        <p class="muted">Còn lại: <b>${product.stock}</b> sản phẩm</p>
        <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
          ${guest
            ? `<button class="btn" id="loginBtn" ${product.stock < 1 ? 'disabled' : ''}>${product.stock < 1 ? 'Hết hàng' : `${ICONS.lock}<span>Đăng nhập để đặt hàng</span>`}</button>`
            : `<div class="qty"><button type="button" id="minus">−</button><input id="qty" value="1" type="number" min="1" max="${product.stock}"><button type="button" id="plus">+</button></div>
          <button class="btn" id="addBtn" ${product.stock < 1 ? 'disabled' : ''}>${product.stock < 1 ? 'Hết hàng' : 'Thêm vào giỏ'}</button>
          <button class="btn btn-outline" id="buyBtn" ${product.stock < 1 ? 'disabled' : ''}>Mua ngay</button>`}
          <button class="btn btn-outline btn-sm" data-compare="${product._id}" onclick="Compare.toggle('${product._id}', this)">${compareLabel(Compare.ids.includes(product._id))}</button>
        </div>
        ${guest ? '<p class="hint guest-hint">Bạn đang xem với tư cách khách: vẫn xem giá, chỉnh số cành và so sánh được. Đăng nhập để thêm vào giỏ và đặt hàng.</p>' : ''}
      </div>`;

    // Nút − / + số cành
    product.components.filter((c) => c.adjustable).forEach((c) => {
      const id = c.flowerType._id;
      const box = document.querySelector(`.stem-ctrl[data-id="${id}"]`);
      box.querySelector('.dec').onclick = () => { stems[id] = Math.max(c.minStems, stems[id] - 1); refreshPrice(); };
      box.querySelector('.inc').onclick = () => { stems[id] = Math.min(c.maxStems, stems[id] + 1); refreshPrice(); };
    });
    refreshPrice();

    document.querySelectorAll('.thumbs img').forEach((img) => (img.onclick = () => {
      $('#mainImg').src = img.src;
      document.querySelectorAll('.thumbs img').forEach((x) => x.classList.remove('active'));
      img.classList.add('active');
    }));
    if (res.related?.length) $('#related').innerHTML = res.related.map(productCard).join('');
    else $('#related').closest('section')?.remove(); // không có sản phẩm liên quan thì bỏ cả mục
    loadReviews();
    if (guest) { if ($('#loginBtn')) $('#loginBtn').onclick = () => Auth.goLogin(); }
    else setupOrderButtons();
  } catch (e) {
    // Sản phẩm không tồn tại / đã ẩn: chỉ báo lỗi, bỏ khung đánh giá bên dưới
    $('#detail').innerHTML = `<div class="empty">${esc(e.message)}<br><a class="btn" style="margin-top:14px" href="/products.html">Xem sản phẩm khác</a></div>`;
    $('#reviews')?.closest('section')?.remove();
    $('#related')?.closest('section')?.remove();
    return;
  }

  // Khách chưa đăng nhập: thay form đánh giá bằng nút đăng nhập
  if (isGuest()) {
    $('#reviewForm').outerHTML = '<button class="btn btn-outline btn-block" onclick="Auth.goLogin()">Đăng nhập để viết đánh giá</button>';
    return;
  }
  $('#reviewForm').onsubmit = async (e) => {
    e.preventDefault();
    if (!Auth.token) return Auth.goLogin();
    const f = new FormData(e.target);
    try {
      await api(`/products/${product._id}/reviews`, { method: 'POST', body: { rating: Number(f.get('rating')), comment: f.get('comment') } });
      toast('Cảm ơn bạn đã đánh giá!');
      e.target.reset();
      loadReviews();
    } catch (err) { toast(err.message, 'err'); }
  };
});
