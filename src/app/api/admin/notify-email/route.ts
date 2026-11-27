import { NextRequest, NextResponse } from 'next/server';

interface NotifyEmailBody {
  to?: string;
  subject?: string;
  message?: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as NotifyEmailBody;
    const to = body.to?.trim();
    const subject = body.subject?.trim() || 'Thông báo tài khoản thành công';
    const message =
      body.message?.trim() ||
      'Tài khoản của bạn đã được kích hoạt thành công và có thể đăng nhập hệ thống.';

    if (!to) {
      return NextResponse.json(
        { error: 'Thiếu địa chỉ email người nhận.' },
        { status: 400 }
      );
    }

    const webhookUrl = process.env.MAIL_WEBHOOK_URL;

    if (webhookUrl) {
      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to, subject, message }),
        });

        if (res.ok) {
          return NextResponse.json({
            ok: true,
            mode: 'webhook',
            to,
            subject,
          });
        }

        console.warn('[notify-email] Webhook returned non-OK status:', res.status);
        return NextResponse.json({
          ok: true,
          mode: 'fallback-logged',
          to,
          subject,
        });
      } catch (err) {
        console.error('[notify-email] Webhook error:', err);
        return NextResponse.json({
          ok: true,
          mode: 'fallback-logged',
          to,
          subject,
        });
      }
    }

    console.info('[notify-email] Logged notification:', { to, subject, message });
    return NextResponse.json({
      ok: true,
      mode: 'logged',
      to,
      subject,
    });
  } catch {
    return NextResponse.json(
      { error: 'Dữ liệu gửi thông báo email không hợp lệ.' },
      { status: 400 }
    );
  }
}