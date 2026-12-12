// Telegram Bot API (kênh phụ). CHỈ chạy ở server. TELEGRAM_BOT_TOKEN không có tiền tố
// NEXT_PUBLIC_ nên không lọt vào bundle client (CLAUDE.md quy tắc 3).
// Mọi tin dùng parse_mode HTML với nội dung đã escape; nút là inline_keyboard loại url.

const API = "https://api.telegram.org";

function token(): string {
  const t = process.env.TELEGRAM_BOT_TOKEN;
  if (!t) throw new Error("Thiếu TELEGRAM_BOT_TOKEN.");
  return t;
}

/** Escape ký tự đặc biệt của HTML để nhét an toàn vào parse_mode HTML. */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

interface SendOptions {
  /** Nếu có: thêm nút url "Mở app". */
  buttonUrl?: string;
  buttonText?: string;
}

/** Gửi một tin HTML tới một chat. Ném lỗi khi Telegram trả không ok (để nơi gọi ghi log, không fail cron). */
export async function sendTelegramMessage(
  chatId: number | string,
  html: string,
  opts: SendOptions = {},
): Promise<void> {
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };
  if (opts.buttonUrl) {
    body.reply_markup = {
      inline_keyboard: [[{ text: opts.buttonText ?? "Mở app", url: opts.buttonUrl }]],
    };
  }
  const res = await fetch(`${API}/bot${token()}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`telegram_send_failed ${res.status} ${detail}`.slice(0, 200));
  }
}

/** @<username> của bot (dùng để hướng dẫn "gửi /start <mã>"). Trả null nếu không lấy được. */
export async function getBotUsername(): Promise<string | null> {
  try {
    const res = await fetch(`${API}/bot${token()}/getMe`);
    const data = (await res.json()) as { ok?: boolean; result?: { username?: string } };
    return data.ok && data.result?.username ? data.result.username : null;
  } catch {
    return null;
  }
}
