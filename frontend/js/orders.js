// Lịch sử đơn hàng: 2 loại đơn (mua sẵn / theo yêu cầu), lọc theo trạng thái, huỷ đơn, đánh giá
let orderType = qs('type') === 'custom' ? 'custom' : 'shop';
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
          <td style="text-align:right;width:120px">${o.status === 'completed' ? `<a class="btn btn-outline btn-sm" href="/product.html?slug=${i.product}#reviewForm">Đánh giá</a>` : ''}</td></tr>`).join('')}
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
        <tr><td><b>${esc(o.styleName)}</b>${o.colorTone ? ` · tông ${esc(o.colorTone)}` : ''}${o.note ? `<div class="composition">${esc(o.note)}</div>` : ''}</td>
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

async function loadOrders() {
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

async function cancelOrder(id) {
  const reason = prompt('Lý do huỷ đơn?', orderType === 'custom' ? 'Tôi muốn đổi lựa chọn khác' : 'Tôi muốn đổi sản phẩm khác');
  if (reason === null) return;
  const path = orderType === 'custom' ? `/custom-orders/${id}/cancel` : `/orders/${id}/cancel`;
  try { await api(path, { method: 'PUT', body: { reason } }); toast('Đã huỷ đơn hàng'); loadOrders(); }
  catch (e) { toast(e.message, 'err'); }
}

// Thanh chọn trạng thái, đổi theo loại đơn (đơn theo yêu cầu có thêm "Đang cắm hoa")
function renderStatusTabs() {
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
      history.replaceState(null, '', orderType === 'custom' ? '?type=custom' : location.pathname);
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
