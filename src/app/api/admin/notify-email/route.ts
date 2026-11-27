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

    const smtpHost = process.env.SMTP_HOST;
    const smtpPort = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    const smtpFrom = process.env.SMTP_FROM || smtpUser || 'no-reply@tax-portal.local';

    // Nếu đã cấu hình SMTP thật thì thử gửi qua nodemailer
    if (smtpHost && smtpUser && smtpPass) {
      try {
        const nodemailerModule = await import('nodemailer');
        const transporter = nodemailerModule.default.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
        });

        await transporter.sendMail({
          from: smtpFrom,
          to,
          subject,
          text: message,
        });

        return NextResponse.json({
          ok: true,
          mode: 'smtp',
          to,
          subject,
        });
      } catch (mailErr) {
        console.error('[notify-email] SMTP error:', mailErr);
        // Vẫn ghi nhận để không chặn luồng xác nhận tài khoản trên UI
        return NextResponse.json({
          ok: true,
          mode: 'fallback-logged',
          to,
          subject,
          warning: 'Gửi SMTP gặp sự cố, đã ghi nhận thông báo nội bộ.',
        });
      }
    }

    // Chưa cấu hình SMTP: ghi nhận log và trả thành công để hoàn tất luồng xác nhận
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