// Gửi email qua SMTP (Gmail, Outlook...) bằng module có sẵn của Node, không cần cài thêm thư viện.
// Cấu hình trong .env: SMTP_HOST, SMTP_PORT (465: mã hoá ngay; 587: STARTTLS), SMTP_USER, SMTP_PASS, MAIL_FROM.
// Chưa cấu hình thì không gửi thật: in nội dung mail ra terminal backend (chế độ giả lập) để vẫn demo được.
const net = require('net');
const tls = require('tls');
const os = require('os');

const cfg = () => ({
  host: (process.env.SMTP_HOST || '').trim(),
  port: Number(process.env.SMTP_PORT) || 465,
  user: (process.env.SMTP_USER || '').trim(),
  pass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''), // mật khẩu ứng dụng Gmail hay được chép kèm dấu cách
  from: (process.env.MAIL_FROM || process.env.SMTP_USER || '').trim(),
});

const configured = () => {
  const c = cfg();
  return Boolean(c.host && c.user && c.pass);
};

// Mã hoá tiêu đề / tên người gửi có dấu tiếng Việt
const encWord = (s) => `=?UTF-8?B?${Buffer.from(String(s), 'utf8').toString('base64')}?=`;
const b64Lines = (s) => Buffer.from(String(s), 'utf8').toString('base64').replace(/.{1,76}/g, '$&\r\n');
// "Flowers Happy <shop@gmail.com>" -> { name, address }
const parseAddr = (s) => {
  const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(String(s));
  return m ? { name: m[1].replace(/^"|"$/g, ''), address: m[2].trim() } : { name: '', address: String(s).trim() };
};

function buildMessage({ from, to, subject, text, html }) {
  const f = parseAddr(from);
  const boundary = `fh-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const lines = [
    `From: ${f.name ? `${encWord(f.name)} <${f.address}>` : f.address}`,
    `To: ${to}`,
    `Subject: ${encWord(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${boundary}@${f.address.split('@')[1] || 'flowerhappy.local'}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64Lines(text),
    `--${boundary}`,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64Lines(html),
    `--${boundary}--`,
    '',
  ];
  // Dòng bắt đầu bằng "." phải nhân đôi dấu chấm theo chuẩn SMTP
  return lines.join('\r\n').replace(/\r\n\./g, '\r\n..');
}

// Một phiên SMTP: đọc từng phản hồi (có thể nhiều dòng "250-...") rồi gửi lệnh tiếp theo
function smtpSend({ host, port, user, pass }, envelopeFrom, rcpt, message) {
  return new Promise((resolve, reject) => {
    let socket;
    let buffer = '';
    let waiting = null;
    const timer = setTimeout(() => fail(new Error('Máy chủ mail không phản hồi (quá 20 giây)')), 20000);
    function fail(err) { clearTimeout(timer); try { socket.destroy(); } catch { /* đã đóng */ } reject(err); }
    function onData(chunk) {
      buffer += chunk.toString('utf8');
      // Phản hồi hoàn chỉnh khi dòng cuối có dạng "250 ..." (dấu cách sau mã số)
      const lines = buffer.split('\r\n');
      const last = lines.length >= 2 ? lines[lines.length - 2] : '';
      if (/^\d{3} /.test(last) && waiting) {
        const reply = buffer; buffer = '';
        const w = waiting; waiting = null;
        w(reply);
      }
    }
    const read = () => new Promise((res) => { waiting = res; if (buffer) onData(''); });
    // label: tên bước ghi vào lỗi. Không bao giờ ghi nội dung lệnh (bước đăng nhập chứa tài khoản, mật khẩu)
    const cmd = async (line, expect, label) => {
      if (line !== null) socket.write(`${line}\r\n`);
      const reply = await read();
      const code = Number(reply.slice(0, 3));
      if (!expect.includes(code)) {
        const last = reply.trim().split('\r\n').pop();
        if (code === 535 || code === 534) {
          throw new Error(`Gmail từ chối đăng nhập (${code}): SMTP_USER hoặc SMTP_PASS trong .env không đúng. SMTP_PASS phải là mật khẩu ứng dụng đủ 16 chữ, tạo ở myaccount.google.com/apppasswords`);
        }
        throw new Error(`SMTP ${label || (line ? line.split(' ')[0] : 'chào')}: ${last}`);
      }
      return reply;
    };
    const attach = (s) => { socket = s; s.on('data', onData); s.on('error', fail); };

    const run = async () => {
      await cmd(null, [220]);
      const name = os.hostname() || 'localhost';
      let ehlo = await cmd(`EHLO ${name}`, [250]);
      if (port !== 465 && /STARTTLS/i.test(ehlo)) {
        await cmd('STARTTLS', [220]);
        socket.removeListener('data', onData);
        await new Promise((res, rej) => {
          const secured = tls.connect({ socket, servername: host }, res);
          secured.once('error', rej);
          attach(secured);
        });
        ehlo = await cmd(`EHLO ${name}`, [250]);
      }
      await cmd('AUTH LOGIN', [334]);
      await cmd(Buffer.from(user).toString('base64'), [334], 'tài khoản');
      await cmd(Buffer.from(pass).toString('base64'), [235], 'mật khẩu');
      await cmd(`MAIL FROM:<${envelopeFrom}>`, [250], 'người gửi');
      await cmd(`RCPT TO:<${rcpt}>`, [250, 251], 'người nhận');
      await cmd('DATA', [354]);
      await cmd(`${message}\r\n.`, [250], 'nội dung thư');
      socket.write('QUIT\r\n');
      clearTimeout(timer);
      socket.end();
      resolve();
    };

    const s = port === 465 ? tls.connect({ host, port, servername: host }) : net.connect({ host, port });
    attach(s);
    s.once(port === 465 ? 'secureConnect' : 'connect', () => run().catch(fail));
  });
}

// Gửi một email. Trả về { sent: true } hoặc { sent: false, simulated: true } khi chưa cấu hình SMTP.
async function sendMail({ to, subject, text, html }) {
  const c = cfg();
  if (!configured()) {
    console.log(`\n📧 [Mail giả lập - chưa cấu hình SMTP trong .env] Tới: ${to}\n   Tiêu đề: ${subject}\n${text.split('\n').map((l) => `   ${l}`).join('\n')}\n`);
    return { sent: false, simulated: true };
  }
  // Mật khẩu ứng dụng Gmail luôn đủ 16 chữ: báo ngay nếu chép thiếu / thừa, khỏi phải thử đăng nhập
  if (/gmail\.com$/i.test(c.host) && c.pass.length !== 16) {
    throw new Error(`SMTP_PASS trong .env đang có ${c.pass.length} ký tự (không tính dấu cách), mật khẩu ứng dụng Gmail phải đủ 16 chữ. Tạo lại ở myaccount.google.com/apppasswords rồi chép đủ.`);
  }
  const from = c.from || c.user;
  await smtpSend(c, parseAddr(from).address, to, buildMessage({ from, to, subject, text, html }));
  return { sent: true };
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const shopUrl = () => (process.env.SHOP_URL || (process.env.CLIENT_URL || '').split(',')[0] || 'http://localhost:5173').trim().replace(/\/$/, '');

const money = (n) => `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
const dateVN = (d) => (d ? new Date(d).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' }) : '');
const timeVN = (d) => new Date(d).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
const PAY_NAME = { COD: 'Thanh toán khi nhận hàng (COD)', BANKING: 'Chuyển khoản ngân hàng', VNPAY: 'Thanh toán online qua VNPay' };

// Khung chung của mọi thư: đầu thư màu nâu, nội dung, nút (nếu có), chân thư
function layout({ bodyHtml, button, footNote }) {
  const btn = button
    ? `<p style="margin:22px 0 4px"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#8a3b2e;color:#fff;text-decoration:none;padding:11px 22px;border-radius:999px;font-weight:bold">${escapeHtml(button.label)}</a></p>`
    : '';
  return `<!doctype html><html><body style="margin:0;background:#f6efe7;font-family:Arial,Helvetica,sans-serif;color:#3b2a24">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#8a3b2e;color:#fff;padding:22px 28px;font-size:22px;font-weight:bold">Flowers Happy</td></tr>
<tr><td style="padding:26px 28px;font-size:15px;line-height:1.6">
${bodyHtml}${btn}
${footNote ? `<p style="margin:20px 0 0;color:#8a7a72;font-size:13px">${footNote}</p>` : ''}
</td></tr>
<tr><td style="padding:14px 28px;background:#fbf6f0;color:#8a7a72;font-size:12px;line-height:1.5">Flowers Happy · 25 Nguyễn Ảnh Thủ, Phường Trung Mỹ Tây, TP. Hồ Chí Minh · Hotline 0379 543 397</td></tr>
</table></td></tr></table></body></html>`;
}
const p = (html) => `<p style="margin:0 0 12px">${html}</p>`;

// Mail chào mừng sau khi khách đăng ký tài khoản
async function sendWelcomeMail(user) {
  const name = user.fullName || 'bạn';
  const url = shopUrl();
  const subject = 'Chào mừng bạn đến với Flowers Happy';
  const text = [
    `Xin chào ${name},`,
    '',
    'Cảm ơn bạn đã đăng ký tài khoản tại Flowers Happy.',
    `Email đăng nhập: ${user.email}`,
    '',
    'Từ giờ bạn có thể đặt hoa, theo dõi đơn hàng, lưu địa chỉ giao hàng và nhận mã giảm giá dành riêng cho bạn.',
    `Ghé cửa hàng: ${url}`,
    '',
    'Nếu không phải bạn đăng ký, vui lòng bỏ qua email này.',
    'Flowers Happy',
  ].join('\n');
  const html = layout({
    bodyHtml: p(`Xin chào <b>${escapeHtml(name)}</b>,`)
      + p('Cảm ơn bạn đã đăng ký tài khoản tại Flowers Happy. Tài khoản đã dùng được ngay.')
      + p(`Email đăng nhập: <b>${escapeHtml(user.email)}</b>`)
      + p('Từ giờ bạn có thể đặt hoa, theo dõi đơn hàng, lưu địa chỉ giao hàng và nhận mã giảm giá dành riêng cho bạn.'),
    button: { label: 'Ghé cửa hàng', url },
    footNote: 'Nếu không phải bạn đăng ký, vui lòng bỏ qua email này.',
  });
  return sendMail({ to: user.email, subject, text, html });
}

// Mail báo mật khẩu vừa được đổi (để khách phát hiện nếu không phải mình đổi)
async function sendPasswordChangedMail(user, when = new Date()) {
  const name = user.fullName || 'bạn';
  const at = timeVN(when);
  const subject = 'Mật khẩu tài khoản Flowers Happy đã được thay đổi';
  const text = [
    `Xin chào ${name},`,
    '',
    `Mật khẩu tài khoản ${user.email} vừa được đổi lúc ${at}.`,
    'Nếu chính bạn đổi thì không cần làm gì thêm.',
    'Nếu không phải bạn, hãy liên hệ ngay hotline 0379 543 397 hoặc trả lời email này để cửa hàng khoá tài khoản giúp bạn.',
    '',
    'Flowers Happy',
  ].join('\n');
  const html = layout({
    bodyHtml: p(`Xin chào <b>${escapeHtml(name)}</b>,`)
      + p(`Mật khẩu tài khoản <b>${escapeHtml(user.email)}</b> vừa được đổi lúc <b>${escapeHtml(at)}</b>.`)
      + p('Nếu chính bạn đổi thì không cần làm gì thêm.')
      + `<p style="margin:0 0 12px;padding:12px 14px;background:#fff4e5;border:1px solid #f0c48a;border-radius:10px">Nếu <b>không phải bạn</b> đổi mật khẩu, hãy liên hệ ngay hotline <b>0379 543 397</b> hoặc trả lời email này để cửa hàng khoá tài khoản giúp bạn.</p>`,
    button: { label: 'Đăng nhập', url: `${shopUrl()}/dang-nhap` },
  });
  return sendMail({ to: user.email, subject, text, html });
}

// Mail xác nhận đặt đơn thành công. kind: 'shop' (đơn mua sẵn) | 'custom' (đơn đặt theo yêu cầu)
async function sendOrderPlacedMail(user, order, kind = 'shop') {
  const name = user.fullName || 'bạn';
  const custom = kind === 'custom';
  // Các dòng hàng: [tên, chi tiết, thành tiền]
  const rows = custom
    ? [
      [`Kiểu dáng: ${order.styleName}`, '', order.stylePrice],
      ...order.flowers.map((f) => [f.flowerName, `${f.stems} cành × ${money(f.pricePerStem)}`, f.stems * f.pricePerStem]),
    ]
    : order.items.map((it) => [it.name, `${it.quantity} × ${money(it.price + (it.adjustAmount || 0))}`, (it.price + (it.adjustAmount || 0)) * it.quantity]);
  const sums = [
    ['Tạm tính', money(order.subTotal)],
    ...(order.discountAmount ? [[`Giảm giá${order.discountCode ? ` (${order.discountCode})` : ''}`, `-${money(order.discountAmount)}`]] : []),
    ['Phí giao hàng', order.shippingFee ? money(order.shippingFee) : 'Miễn phí'],
  ];
  const delivery = `${dateVN(order.deliveryDate)}${order.deliveryTimeSlot ? `, ${order.deliveryTimeSlot}` : ''}`;
  const pay = PAY_NAME[order.paymentMethod] || order.paymentMethod;
  const payNote = order.paymentMethod === 'BANKING'
    ? 'Vui lòng chuyển khoản theo thông tin trong mục Đơn hàng của tôi, ghi nội dung là mã đơn. Cửa hàng xác nhận khi nhận được tiền.'
    : order.paymentMethod === 'VNPAY'
      ? 'Nếu chưa thanh toán xong, bạn có thể bấm Thanh toán VNPay trong mục Đơn hàng của tôi.'
      : 'Bạn thanh toán cho người giao hàng khi nhận hoa.';
  const subject = custom
    ? `Đã nhận đơn đặt hoa theo yêu cầu ${order.code}`
    : `Đặt hàng thành công - đơn ${order.code}`;
  const intro = custom
    ? 'Cửa hàng đã nhận đơn đặt hoa theo yêu cầu của bạn và sẽ liên hệ xác nhận sớm.'
    : 'Cảm ơn bạn đã đặt hoa tại Flowers Happy. Đơn hàng của bạn đã được tạo, cửa hàng sẽ xác nhận sớm.';
  const url = `${shopUrl()}/don-hang`;
  const text = [
    `Xin chào ${name},`,
    '',
    intro,
    `Mã đơn: ${order.code}`,
    '',
    ...rows.map(([a, b, c]) => `- ${a}${b ? ` (${b})` : ''}: ${money(c)}`),
    ...sums.map(([a, b]) => `${a}: ${b}`),
    `Tổng cộng: ${money(order.total)}`,
    '',
    `Người nhận: ${order.receiverName} - ${order.receiverPhone}`,
    `Địa chỉ: ${order.shippingAddress}`,
    `Giao: ${delivery}`,
    ...(order.cardMessage ? [`Lời nhắn trên thiệp: ${order.cardMessage}`] : []),
    `Thanh toán: ${pay}. ${payNote}`,
    '',
    `Theo dõi đơn: ${url}`,
    'Flowers Happy',
  ].join('\n');
  const td = 'padding:8px 0;border-bottom:1px solid #eee3d8;vertical-align:top';
  const itemRows = rows.map(([a, b, c]) => `<tr><td style="${td}">${escapeHtml(a)}${b ? `<br><span style="color:#8a7a72;font-size:13px">${escapeHtml(b)}</span>` : ''}</td><td style="${td};text-align:right;white-space:nowrap">${money(c)}</td></tr>`).join('');
  const sumRows = sums.map(([a, b]) => `<tr><td style="padding:4px 0;color:#6b5a52">${escapeHtml(a)}</td><td style="padding:4px 0;text-align:right">${escapeHtml(b)}</td></tr>`).join('');
  const info = [
    ['Người nhận', `${order.receiverName} - ${order.receiverPhone}`],
    ['Địa chỉ', order.shippingAddress],
    ['Giao', delivery],
    ...(order.cardMessage ? [['Lời nhắn trên thiệp', order.cardMessage]] : []),
    ['Thanh toán', pay],
  ].map(([a, b]) => `<tr><td style="padding:3px 12px 3px 0;color:#6b5a52;white-space:nowrap;vertical-align:top">${a}</td><td style="padding:3px 0">${escapeHtml(b)}</td></tr>`).join('');
  const html = layout({
    bodyHtml: p(`Xin chào <b>${escapeHtml(name)}</b>,`)
      + p(intro)
      + p(`Mã đơn: <b style="font-size:17px">${escapeHtml(order.code)}</b>`)
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:6px 0 10px">${itemRows}</table>`
      + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px">${sumRows}
<tr><td style="padding:8px 0 0;font-weight:bold;font-size:16px">Tổng cộng</td><td style="padding:8px 0 0;text-align:right;font-weight:bold;font-size:16px;color:#8a3b2e">${money(order.total)}</td></tr></table>`
      + `<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:14px;margin:18px 0 6px">${info}</table>`
      + `<p style="margin:10px 0 0;padding:10px 14px;background:#fbf6f0;border-radius:10px;font-size:14px">${escapeHtml(payNote)}</p>`,
    button: { label: 'Xem đơn hàng', url },
  });
  return sendMail({ to: user.email, subject, text, html });
}

// Gửi mail không chặn việc chính: lỗi chỉ ghi ra cửa sổ backend
const mailInBackground = (promise, what, to) => {
  promise.catch((e) => console.warn(`⚠️  Chưa gửi được mail ${what} tới ${to}: ${e.message}`));
};

module.exports = { sendMail, sendWelcomeMail, sendPasswordChangedMail, sendOrderPlacedMail, mailInBackground, configured, buildMessage };
