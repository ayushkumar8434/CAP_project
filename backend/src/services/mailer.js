import nodemailer from "nodemailer";

// Email is optional. With SMTP_HOST set (Gmail app password, Brevo, Resend SMTP...) mails are really sent.
// Without it, mails are only printed to the server log, so nothing breaks in development.
let transport;
function getTransport() {
  if (transport) return transport;
  if (process.env.SMTP_HOST) {
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
  } else {
    transport = nodemailer.createTransport({ jsonTransport: true });
  }
  return transport;
}

export const mailEnabled = () => Boolean(process.env.SMTP_HOST);

/** The first allowed frontend origin, used to build links in emails. */
export const siteUrl = () =>
  (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim().replace(/\/$/, "");

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function layout(title, lines, button) {
  const body = lines.map((l) => `<p style="margin:0 0 12px;color:#374151;font-size:15px;line-height:1.5">${escapeHtml(l)}</p>`).join("");
  const cta = button
    ? `<p style="margin:20px 0"><a href="${escapeHtml(button.url)}" style="background:#16a34a;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:700;display:inline-block">${escapeHtml(button.label)}</a></p>`
    : "";
  return `<div style="font-family:system-ui,Segoe UI,Roboto,sans-serif;max-width:520px;margin:0 auto;padding:24px">
<p style="margin:0 0 18px;color:#0b3d2e;font-size:20px;font-weight:800">Pocket<span style="color:#16a34a">Phone</span></p>
<h1 style="margin:0 0 14px;color:#0b3d2e;font-size:20px">${escapeHtml(title)}</h1>${body}${cta}
<p style="margin:24px 0 0;color:#9ca3af;font-size:12px">You got this because of activity on your PocketPhone account.</p></div>`;
}

/**
 * Sends an email. Never throws and never blocks the request: a mail problem must not break an order or an offer.
 * `button` is an optional { label, url }.
 */
export function sendMail({ to, subject, title, lines, button }) {
  if (!to) return Promise.resolve(false);
  const text = `${title}\n\n${lines.join("\n")}${button ? `\n\n${button.label}: ${button.url}` : ""}`;
  return getTransport()
    .sendMail({
      from: process.env.MAIL_FROM || "PocketPhone <no-reply@pocketphone.local>",
      to,
      subject,
      text,
      html: layout(title, lines, button),
    })
    .then(() => {
      // In log-only mode print the link too, so a developer can use it.
      console.log(`[mail${mailEnabled() ? "" : " (log only)"}] to=${to} subject="${subject}"${!mailEnabled() && button ? ` link=${button.url}` : ""}`);
      return true;
    })
    .catch((err) => {
      console.error("[mail] failed:", err.message);
      return false;
    });
}
