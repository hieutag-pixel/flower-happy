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
    const cmd = async (line, expect) => {
      if (line !== null) socket.write(`${line}\r\n`);
      const reply = await read();
      const code = Number(reply.slice(0, 3));
      if (!expect.includes(code)) throw new Error(`SMTP ${line ? line.split(' ')[0] : 'chào'}: ${reply.trim().split('\r\n').pop()}`);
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
      await cmd(Buffer.from(user).toString('base64'), [334]);
      await cmd(Buffer.from(pass).toString('base64'), [235]);
      await cmd(`MAIL FROM:<${envelopeFrom}>`, [250]);
      await cmd(`RCPT TO:<${rcpt}>`, [250, 251]);
      await cmd('DATA', [354]);
      await cmd(`${message}\r\n.`, [250]);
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
  const from = c.from || c.user;
  await smtpSend(c, parseAddr(from).address, to, buildMessage({ from, to, subject, text, html }));
  return { sent: true };
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const shopUrl = () => (process.env.SHOP_URL || (process.env.CLIENT_URL || '').split(',')[0] || 'http://localhost:5173').trim().replace(/\/$/, '');

// Mail chào mừng sau khi khách đăng ký tài khoản
function sendWelcomeMail(user) {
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
  const html = `<!doctype html><html><body style="margin:0;background:#f6efe7;font-family:Arial,Helvetica,sans-serif;color:#3b2a24">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#8a3b2e;color:#fff;padding:22px 28px;font-size:22px;font-weight:bold">Flowers Happy</td></tr>
<tr><td style="padding:26px 28px;font-size:15px;line-height:1.6">
<p style="margin:0 0 12px">Xin chào <b>${escapeHtml(name)}</b>,</p>
<p style="margin:0 0 12px">Cảm ơn bạn đã đăng ký tài khoản tại Flowers Happy. Tài khoản đã dùng được ngay.</p>
<p style="margin:0 0 12px">Email đăng nhập: <b>${escapeHtml(user.email)}</b></p>
<p style="margin:0 0 20px">Từ giờ bạn có thể đặt hoa, theo dõi đơn hàng, lưu địa chỉ giao hàng và nhận mã giảm giá dành riêng cho bạn.</p>
<p style="margin:0 0 24px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#8a3b2e;color:#fff;text-decoration:none;padding:11px 22px;border-radius:999px;font-weight:bold">Ghé cửa hàng</a></p>
<p style="margin:0;color:#8a7a72;font-size:13px">Nếu không phải bạn đăng ký, vui lòng bỏ qua email này.</p>
</td></tr></table></td></tr></table></body></html>`;
  return sendMail({ to: user.email, subject, text, html });
}

module.exports = { sendMail, sendWelcomeMail, configured, buildMessage };
