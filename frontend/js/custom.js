// Trang "Đặt hoa theo yêu cầu": khách chọn kiểu dáng + loại hoa + số cành, giá hiện ngay.
// Giá ở đây chỉ để xem trước; server tính lại từ database khi gửi đơn (POST /api/custom-orders).
let opts = null; // { styles, flowers, shipping, limits, minDeliveryDate }
const pick = { style: '', stems: {}, tone: '' }; // stems: { flowerTypeId: số cành }
// Tông màu lấy từ màu của chính các loại hoa khách đã chọn (bảng Màu sắc trong database).
// Chọn hồng trắng thì chỉ có tông Trắng; chọn hoa nhiều màu thì có thêm "Phối nhiều màu".
const colorHex = (name) => (opts.colors.find((c) => c.name === name) || {}).hex || '#c9b8a8';
const isLight = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 225;
};
// Các màu đang có trong đơn, màu nhiều cành nhất đứng đầu
function chosenColors() {
  const stems = {};
  chosen().forEach((f) => { if (f.color) stems[f.color] = (stems[f.color] || 0) + pick.stems[f._id]; });
  return Object.keys(stems).sort((a, b) => stems[b] - stems[a]);
}
// Chưa chọn hoa: chưa có tông. Một màu: tông chính là màu đó. Nhiều màu: chọn màu chủ đạo, phối đều, hoặc để cửa hàng phối.
const toneOptions = () => {
  const cs = chosenColors();
  if (cs.length <= 1) return cs;
  return ['', ...cs, opts.mixedTone];
};

const chosen = () => opts.flowers.filter((f) => pick.stems[f._id] > 0);

function calc() {
  const style = opts.styles.find((s) => s._id === pick.style);
  const lines = chosen().map((f) => ({ ...f, stems: pick.stems[f._id], line: pick.stems[f._id] * f.pricePerStem }));
  const flowerTotal = lines.reduce((s, l) => s + l.line, 0);
  const stylePrice = style ? style.basePrice : 0;
  const subTotal = stylePrice + flowerTotal;
  const ship = subTotal >= opts.shipping.freeFrom ? 0 : opts.shipping.fee;
  return { style, lines, flowerTotal, stylePrice, subTotal, ship, total: subTotal + ship, stems: lines.reduce((s, l) => s + l.stems, 0) };
}

function renderSummary() {
  const c = calc();
  const missShip = opts.shipping.freeFrom - c.subTotal;
  $('#summary').innerHTML = `
    <div class="summary-line"><span>Kiểu dáng</span><span>${c.style ? esc(c.style.name) : '<span class="muted">Chưa chọn</span>'}</span></div>
    ${c.lines.length
      ? `<div class="sum-flowers">${c.lines.map((l) => `<div class="summary-line"><span>${l.stems} × ${esc(l.name)}</span><span>${money(l.line)}</span></div>`).join('')}</div>`
      : '<p class="muted" style="font-size:14px;margin:6px 0">Chưa chọn loại hoa nào.</p>'}
    <div class="summary-line"><span>Tổng số cành</span><span>${c.stems}</span></div>
    ${c.lines.length ? `<div class="summary-line"><span>Tông màu</span><span>${esc(pick.tone || 'Cửa hàng phối')}</span></div>` : ''}
    <div class="summary-line"><span>Phí kiểu dáng</span><span>${money(c.stylePrice)}</span></div>
    <div class="summary-line"><span>Tiền hoa</span><span>${money(c.flowerTotal)}</span></div>
    <div class="summary-line"><span>Phí giao hàng</span><span>${c.ship ? money(c.ship) : 'Miễn phí'}</span></div>
    ${c.ship && c.subTotal ? `<div class="hint">Đặt thêm ${money(missShip)} để được miễn phí giao hàng.</div>` : ''}
    <div class="summary-line summary-total"><span>Tổng cộng</span><span>${money(c.total)}</span></div>`;
  $('#mobileTotal').innerHTML = `<span>${c.stems} cành${c.style ? ` · ${esc(c.style.name)}` : ''}</span><b>${money(c.total)}</b>`;
  $('#flowerHint').textContent = `Chọn tối đa ${opts.limits.maxTypes} loại, tổng không quá ${opts.limits.maxStemsTotal} cành.${c.stems ? ` Đang chọn ${c.lines.length} loại, ${c.stems} cành.` : ''}`;
}

function renderStyles() {
  $('#styles').innerHTML = opts.styles.map((s) => `
    <label class="style-card ${pick.style === s._id ? 'on' : ''}">
      <input type="radio" name="style" value="${s._id}" ${pick.style === s._id ? 'checked' : ''}>
      ${s.image ? `<img class="style-img" src="${esc(s.image)}" alt="Minh hoạ kiểu ${esc(s.name)}" loading="lazy">` : `<span class="style-img empty">${ICONS.flower}</span>`}
      <b>${esc(s.name)}</b>
      <span class="muted">${esc(s.description || '')}</span>
      <span class="price">${s.basePrice ? `+${money(s.basePrice)}` : 'Không tính phí'}</span>
    </label>`).join('') || '<p class="muted">Cửa hàng chưa có kiểu dáng nào.</p>';
  $('#styles').querySelectorAll('input').forEach((r) => (r.onchange = () => {
    pick.style = r.value;
    $('#styles').querySelectorAll('.style-card').forEach((c) => c.classList.toggle('on', c.contains(r)));
    renderSummary();
  }));
}

function renderFlowers() {
  const { maxStemsPerType } = opts.limits;
  $('#flowers').innerHTML = opts.flowers.map((f) => `
    <div class="flower-row" data-id="${f._id}">
      <div class="flower-info">
        ${f.image ? `<img class="flower-thumb" src="${esc(f.image)}" alt="${esc(f.name)}" loading="lazy">` : `<span class="flower-thumb empty">${ICONS.flower}</span>`}
        <div><b>${esc(f.name)}</b><div class="composition">${f.color ? `${esc(f.color)} · ` : ''}${money(f.pricePerStem)} / cành</div></div>
      </div>
      <div class="stem-ctrl"><button type="button" class="dec" aria-label="Bớt 1 cành ${esc(f.name)}">−</button>
        <input type="number" min="0" max="${maxStemsPerType}" step="1" value="0" aria-label="Số cành ${esc(f.name)}">
        <button type="button" class="inc" aria-label="Thêm 1 cành ${esc(f.name)}">+</button></div>
    </div>`).join('') || '<p class="muted">Cửa hàng chưa có loại hoa nào.</p>';

  $('#flowers').querySelectorAll('.flower-row').forEach((row) => {
    const id = row.dataset.id;
    const inp = row.querySelector('input');
    // Đặt số cành mới, chặn vượt giới hạn số loại hoa và tổng số cành
    const set = (n) => {
      n = Math.min(Math.max(Math.floor(Number(n)) || 0, 0), maxStemsPerType);
      const cur = pick.stems[id] || 0;
      if (n > 0 && !cur && chosen().length >= opts.limits.maxTypes) { toast(`Chọn tối đa ${opts.limits.maxTypes} loại hoa`, 'err'); n = 0; }
      const others = calc().stems - cur;
      if (others + n > opts.limits.maxStemsTotal) { toast(`Một đơn tối đa ${opts.limits.maxStemsTotal} cành`, 'err'); n = Math.max(opts.limits.maxStemsTotal - others, 0); }
      pick.stems[id] = n;
      inp.value = n;
      row.classList.toggle('on', n > 0);
      row.querySelector('.dec').disabled = n <= 0;
      renderTones(); // đổi loại hoa thì danh sách tông màu đổi theo
      renderSummary();
    };
    row.querySelector('.dec').onclick = () => set((pick.stems[id] || 0) - 1);
    row.querySelector('.inc').onclick = () => set((pick.stems[id] || 0) + 1);
    inp.onchange = () => set(inp.value);
    row.querySelector('.dec').disabled = true;
  });
}

function renderTones() {
  const list = toneOptions();
  const cs = chosenColors();
  if (cs.length === 1) pick.tone = cs[0]; // chỉ một màu thì tông là màu đó
  else if (!list.includes(pick.tone)) pick.tone = ''; // bỏ hoa thì tông màu của hoa đó cũng bỏ
  $('#toneHint').textContent = cs.length
    ? (cs.length > 1 ? 'Chọn màu chủ đạo cho bó hoa, phối đều các màu, hoặc để cửa hàng phối giúp.' : `Hoa bạn chọn đều màu ${cs[0]} nên bó hoa sẽ có tông ${cs[0]}.`)
    : 'Chọn loại hoa ở bước 2, tông màu sẽ hiện theo màu của các loại hoa bạn chọn.';
  $('#tones').innerHTML = list.map((t) => {
    let dot;
    if (!t) dot = `<span class="tone-dot any">${ICONS.flower}</span>`;
    else if (t === opts.mixedTone) {
      const step = 100 / cs.length;
      dot = `<span class="tone-dot" style="background:conic-gradient(${cs.map((c, i) => `${colorHex(c)} 0 ${(i + 1) * step}%`).join(', ')})"></span>`;
    } else dot = `<span class="tone-dot${isLight(colorHex(t)) ? ' light' : ''}" style="background:${colorHex(t)}"></span>`;
    const label = t || 'Cửa hàng phối';
    return `<button type="button" class="tone ${pick.tone === t ? 'on' : ''}" role="radio" aria-checked="${pick.tone === t}" data-t="${esc(t)}">${dot}<span>${esc(label)}</span></button>`;
  }).join('');
  $('#tones').querySelectorAll('.tone').forEach((b) => (b.onclick = () => { pick.tone = b.dataset.t; renderTones(); renderSummary(); $(`#tones [data-t="${b.dataset.t}"]`).focus(); }));
}

// Khách chưa đăng nhập vẫn chọn thử để xem giá. Bấm gửi thì lưu lựa chọn tạm vào trình duyệt,
// chuyển sang đăng nhập, quay lại trang này thì điền lại lựa chọn cũ.
const DRAFT_KEY = 'fh_custom_draft';
function saveDraft(form) {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...pick, note: form.note.value, cardMessage: form.cardMessage.value }));
}
function restoreDraft(form) {
  let d;
  try { d = JSON.parse(sessionStorage.getItem(DRAFT_KEY)); } catch { d = null; }
  sessionStorage.removeItem(DRAFT_KEY);
  if (!d) return;
  if (opts.styles.some((s) => s._id === d.style)) pick.style = d.style;
  renderStyles();
  Object.entries(d.stems || {}).forEach(([id, n]) => {
    const inp = document.querySelector(`.flower-row[data-id="${id}"] input`);
    if (inp && n > 0) { inp.value = n; inp.onchange(); }
  });
  pick.tone = typeof d.tone === 'string' ? d.tone : ''; // điền tông sau khi đã có hoa; tông không hợp lệ tự bỏ
  renderTones();
  form.note.value = d.note || '';
  form.cardMessage.value = d.cardMessage || '';
  renderSummary();
  toast('Đã điền lại lựa chọn trước khi đăng nhập');
}

// Điền sẵn người nhận + địa chỉ mặc định khi đã đăng nhập
async function prefill(form) {
  if (!Auth.token) return;
  try {
    const [{ data: me }, { data: addrs }] = await Promise.all([api('/auth/me'), api('/addresses')]);
    const a = addrs.find((x) => x.isDefault) || addrs[0];
    form.receiverName.value = a ? a.receiverName : me.fullName || '';
    form.receiverPhone.value = a ? a.receiverPhone : me.phone || '';
    if (a) form.shippingAddress.value = [a.detail, a.ward, a.province].filter(Boolean).join(', ');
  } catch { /* bỏ qua, khách tự nhập */ }
}

document.addEventListener('DOMContentLoaded', async () => {
  const form = $('#customForm');
  try { opts = (await api('/custom-orders/options')).data; }
  catch (e) { $('#styles').innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }

  renderStyles();
  renderFlowers();
  renderTones();
  renderSummary();
  form.deliveryDate.min = opts.minDeliveryDate;
  form.deliveryDate.value = opts.minDeliveryDate;
  prefill(form);
  if (isGuest()) {
    form.insertAdjacentHTML('beforebegin', guestNoticeHtml('Bạn đang xem với tư cách khách: chọn thử kiểu dáng, loại hoa để xem giá. Muốn gửi đơn thì cần đăng nhập.'));
    $('#submitBtn').innerHTML = `${ICONS.lock}<span>Đăng nhập để gửi đơn</span>`;
    $('.guest-notice a').onclick = () => saveDraft(form); // giữ lựa chọn khi bấm Đăng nhập ở khung nhắc
  } else restoreDraft(form);

  $('#bankBox').innerHTML = bankInfoHtml('Mã đơn YC-... (hiện ở trang Đơn hàng của tôi sau khi đặt)');
  form.querySelectorAll('[name=paymentMethod]').forEach((r) => (r.onchange = () => $('#bankBox').classList.toggle('hidden', form.paymentMethod.value !== 'BANKING')));

  form.onsubmit = async (e) => {
    e.preventDefault();
    if (isGuest()) { saveDraft(form); Auth.goLogin(); return; }
    const c = calc();
    if (!c.style) { toast('Vui lòng chọn kiểu dáng', 'err'); $('#styles').scrollIntoView({ block: 'center' }); return; }
    if (!c.lines.length) { toast('Vui lòng chọn ít nhất một loại hoa', 'err'); $('#flowers').scrollIntoView({ block: 'center' }); return; }
    const bad = [...form.querySelectorAll('[required]')].find((i) => !i.checkValidity());
    if (bad) { toast(bad.validationMessage || 'Vui lòng nhập đủ thông tin giao hàng', 'err'); bad.focus(); return; }

    const body = {
      style: pick.style,
      flowers: c.lines.map((l) => ({ flowerType: l._id, stems: l.stems })),
      colorTone: pick.tone,
      note: form.note.value,
      receiverName: form.receiverName.value.trim(),
      receiverPhone: form.receiverPhone.value.trim(),
      shippingAddress: form.shippingAddress.value.trim(),
      deliveryDate: form.deliveryDate.value,
      deliveryTimeSlot: form.deliveryTimeSlot.value,
      cardMessage: form.cardMessage.value,
      paymentMethod: form.paymentMethod.value,
    };
    const btn = $('#submitBtn');
    btn.disabled = true;
    try {
      const { data } = await api('/custom-orders', { method: 'POST', body });
      toast('Đã gửi đơn. Cửa hàng sẽ gọi xác nhận sớm');
      setTimeout(() => (location.href = `/orders.html?type=custom&new=${data.code}`), 900);
    } catch (err) { toast(err.message, 'err'); btn.disabled = false; }
  };
});
