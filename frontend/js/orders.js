// Lịch sử đơn hàng: 2 loại đơn (mua sẵn / theo yêu cầu), lọc theo trạng thái, huỷ đơn.
// Tab Đánh giá: chỉ hiện các đơn mua sẵn đã hoàn thành để khách đánh giá sản phẩm ngay tại đây.
let orderType = ['custom', 'review'].includes(qs('type')) ? qs('type') : 'shop';
let currentStatus = '';

const statusMap = () => (orderType === 'custom' ? CUSTOM_STATUS : ORDER_STATUS);

// Phần chung: người nhận, giao hàng, thanh toán, chuyển khoản
function deliveryHtml(o) {
  return `<div class="muted" style="font-size:14px">
      Người nhận: <b>${esc(o.receiverName)}</b> – ${esc(o.receiverPhone)} – ${esc(o.shippingAddress)}<br>
      Giao: ${fmtDate(o.deliveryDate)} ${esc(o.deliveryTimeSlot)} • ${PAYMENT[o.paymentMethod] || o.paymentMethod} (${o.paymentStatus === 'paid' ? 'đã thanh toán' : 'chưa thanh toán'})
      ${o.cardMessage ? `<br>Lời nhắn thiệp: “${esc(o.cardMessage)}”` : ''}
      ${o.cancelReason ? `<br>Lý do huỷ: ${esc(o.cancelReason)}` : ''}
    </div>
    ${o.paymentMethod === 'BANKING' && o.paymentStatus !== 'paid' && !['cancelled', 'completed'].includes(o.status) ? bankInfoHtml(o.code, o.total) : ''}`;
}

function shopOrderHtml(o) {
  return `<div class="panel" style="margin-bottom:16px">
      <div class="order-head"><div><b>Đơn ${o.code}</b> <span class="muted">• ${fmtDateTime(o.createdAt)}</span></div>
        <span class="status ${o.status}">${ORDER_STATUS[o.status]}</span></div>
      <table class="table order-items" style="margin:10px 0">
        ${o.items.map((i) => `<tr><td style="width:80px"><img src="${i.thumbnail}" alt=""></td>
          <td>${esc(i.name)} × ${i.quantity}${stemChangesHtml(i)}</td>
          <td style="text-align:right;white-space:nowrap">${money((i.price + i.adjustAmount) * i.quantity)}</td>
          <td style="text-align:right;width:120px">${o.status === 'completed' ? '<button type="button" class="btn btn-outline btn-sm" onclick="openReviewTab()">Đánh giá</button>' : ''}</td></tr>`).join('')}
      </table>
      ${deliveryHtml(o)}
      <div class="order-foot">
        <div>Tạm tính ${money(o.subTotal)} + Ship ${money(o.shippingFee)}${o.discountAmount ? ` − Giảm ${money(o.discountAmount)} (${o.discountCode})` : ''}
          = <b class="price">${money(o.total)}</b></div>
        ${o.status === 'pending' ? `<button class="btn btn-outline btn-sm" onclick="cancelOrder('${o._id}')">Huỷ đơn</button>` : ''}
      </div>
    </div>`;
}

function customOrderHtml(o) {
  return `<div class="panel" style="margin-bottom:16px">
      <div class="order-head"><div><b>Đơn ${o.code}</b> <span class="variant custom">Theo yêu cầu</span> <span class="muted">• ${fmtDateTime(o.createdAt)}</span></div>
        <span class="status ${o.status}">${CUSTOM_STATUS[o.status]}</span></div>
      <table class="table custom-lines" style="margin:10px 0">
        <tr><td><b>${esc(o.styleName)}</b>${o.colorTone ? ` · màu hoa: ${esc(o.colorTone)}` : ''}${o.note ? `<div class="composition">${esc(o.note)}</div>` : ''}</td>
          <td style="text-align:right;white-space:nowrap">${money(o.stylePrice)}</td></tr>
        ${o.flowers.map((f) => `<tr><td>${f.stems} × ${esc(f.flowerName)} <span class="muted">(${money(f.pricePerStem)}/cành)</span></td>
          <td style="text-align:right;white-space:nowrap">${money(f.stems * f.pricePerStem)}</td></tr>`).join('')}
      </table>
      ${o.adminNote ? `<div class="shop-note"><b>Cửa hàng nhắn:</b> ${esc(o.adminNote)}</div>` : ''}
      ${deliveryHtml(o)}
      <div class="order-foot">
        <div>Kiểu dáng ${money(o.stylePrice)} + Hoa ${money(o.flowerTotal)} + Ship ${money(o.shippingFee)} = <b class="price">${money(o.total)}</b></div>
        ${o.status === 'pending' ? `<button class="btn btn-outline btn-sm" onclick="cancelOrder('${o._id}')">Huỷ đơn</button>` : ''}
      </div>
    </div>`;
}

// ===== Tab Đánh giá =====
let myReviews = {}; // { productId: { rating, comment } }

function starPicker(name, value = 5) {
  return `<div class="star-pick" role="radiogroup" aria-label="Số sao">${[5, 4, 3, 2, 1].map((n) =>
    `<input type="radio" id="${name}-${n}" name="${name}" value="${n}" ${n === value ? 'checked' : ''}><label for="${name}-${n}" title="${n} sao">★</label>`).join('')}</div>`;
}

function reviewItemHtml(o, i, idx) {
  const r = myReviews[i.product];
  const key = `r${idx}`;
  return `<div class="review-item" data-product="${i.product}">
      <img src="${i.thumbnail}" alt="">
      <div class="review-body">
        <a href="/product.html?slug=${i.product}"><b>${esc(i.name)}</b></a>
        ${r ? `<div class="review-done"><span class="stars">${stars(r.rating)}</span> <span class="muted">Đã đánh giá</span>
            ${r.comment ? `<p>${esc(r.comment)}</p>` : ''}<button type="button" class="link edit-review">Sửa đánh giá</button></div>` : ''}
        <form class="review-inline ${r ? 'hidden' : ''}">
          ${starPicker(key, r ? r.rating : 5)}
          <textarea name="comment" rows="2" maxlength="500" placeholder="Hoa có đúng như hình không? Giao hàng thế nào?">${r ? esc(r.comment) : ''}</textarea>
          <button class="btn btn-sm">${r ? 'Lưu đánh giá' : 'Gửi đánh giá'}</button>
        </form>
      </div>
    </div>`;
}

async function loadReviewTab() {
  const [{ data: orders }, { data: reviews }] = await Promise.all([api('/orders/my?status=completed'), api('/reviews/my')]);
  myReviews = Object.fromEntries(reviews.map((r) => [String(r.product), r]));
  if (!orders.length) {
    $('#orders').innerHTML = '<div class="panel empty">Chưa có đơn hàng nào hoàn thành để đánh giá.<br><span class="muted" style="font-size:14px">Đơn giao xong sẽ hiện ở đây.</span></div>';
    return;
  }
  let idx = 0;
  const pending = orders.reduce((n, o) => n + o.items.filter((i) => !myReviews[i.product]).length, 0);
  $('#orders').innerHTML = `<p class="muted" style="margin:0 0 12px">${pending ? `Còn <b>${pending}</b> sản phẩm chưa đánh giá.` : 'Bạn đã đánh giá hết các sản phẩm. Cảm ơn bạn!'}</p>`
    + orders.map((o) => `<div class="panel" style="margin-bottom:16px">
      <div class="order-head"><div><b>Đơn ${o.code}</b> <span class="muted">• ${fmtDateTime(o.createdAt)}</span></div>
        <span class="status completed">${ORDER_STATUS.completed}</span></div>
      ${o.items.map((i) => reviewItemHtml(o, i, idx++)).join('')}
    </div>`).join('');

  document.querySelectorAll('.review-item').forEach((box) => {
    const form = box.querySelector('form');
    const edit = box.querySelector('.edit-review');
    if (edit) edit.onclick = () => { box.querySelector('.review-done').classList.add('hidden'); form.classList.remove('hidden'); };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button');
      btn.disabled = true;
      try {
        await api(`/products/${box.dataset.product}/reviews`, {
          method: 'POST', body: { rating: Number(form.querySelector('input:checked').value), comment: form.comment.value.trim() },
        });
        toast('Cảm ơn bạn đã đánh giá!');
        loadReviewTab();
      } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
    };
  });
}

async function loadOrders() {
  if (orderType === 'review') return loadReviewTab();
  const base = orderType === 'custom' ? '/custom-orders/my' : '/orders/my';
  const { data } = await api(`${base}${currentStatus ? `?status=${currentStatus}` : ''}`);
  if (!data.length) {
    $('#orders').innerHTML = `<div class="panel empty">${orderType === 'custom'
      ? 'Chưa có đơn theo yêu cầu nào.<br><a class="btn" style="margin-top:14px" href="/custom.html">Đặt hoa theo yêu cầu</a>'
      : 'Chưa có đơn hàng nào.'}</div>`;
    return;
  }
  $('#orders').innerHTML = data.map(orderType === 'custom' ? customOrderHtml : shopOrderHtml).join('');
}

// Nút "Đánh giá" ở đơn hoàn thành: chuyển sang tab Đánh giá
function openReviewTab() { document.querySelector('#typeTabs [data-type="review"]').click(); window.scrollTo({ top: 0 }); }

async function cancelOrder(id) {
  const reason = prompt('Lý do huỷ đơn?', orderType === 'custom' ? 'Tôi muốn đổi lựa chọn khác' : 'Tôi muốn đổi sản phẩm khác');
  if (reason === null) return;
  const path = orderType === 'custom' ? `/custom-orders/${id}/cancel` : `/orders/${id}/cancel`;
  try { await api(path, { method: 'PUT', body: { reason } }); toast('Đã huỷ đơn hàng'); loadOrders(); }
  catch (e) { toast(e.message, 'err'); }
}

// Thanh chọn trạng thái, đổi theo loại đơn (đơn theo yêu cầu có thêm "Đang cắm hoa")
function renderStatusTabs() {
  $('#statusTabs').classList.toggle('hidden', orderType === 'review'); // tab Đánh giá chỉ có đơn hoàn thành, không cần lọc
  const tabs = { '': 'Tất cả', ...statusMap() };
  $('#statusTabs').innerHTML = Object.entries(tabs).map(([k, v]) => `<button class="chip ${k === currentStatus ? 'active' : ''}" data-s="${k}">${v}</button>`).join('');
  document.querySelectorAll('#statusTabs .chip').forEach((b) => (b.onclick = () => {
    currentStatus = b.dataset.s;
    renderStatusTabs();
    loadOrders().catch((e) => toast(e.message, 'err'));
  }));
}

function renderTypeTabs() {
  document.querySelectorAll('#typeTabs button').forEach((b) => {
    const on = b.dataset.type === orderType;
    b.classList.toggle('active', on);
    b.setAttribute('aria-selected', on);
    b.onclick = () => {
      if (b.dataset.type === orderType) return;
      orderType = b.dataset.type;
      currentStatus = '';
      history.replaceState(null, '', orderType === 'shop' ? location.pathname : `?type=${orderType}`);
      renderTypeTabs();
      renderStatusTabs();
      loadOrders().catch((e) => toast(e.message, 'err'));
    };
  });
}

document.addEventListener('DOMContentLoaded', () => {
  Auth.require();
  if (qs('new')) toast(`Đơn ${qs('new')} đã được tạo. Cửa hàng sẽ liên hệ xác nhận sớm!`);
  renderTypeTabs();
  renderStatusTabs();
  loadOrders().catch((e) => toast(e.message, 'err'));
});
