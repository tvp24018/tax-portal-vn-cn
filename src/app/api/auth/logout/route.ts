import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, revokeCurrentDeviceSession } from '@/lib/auth';

export async function POST() {
  await revokeCurrentDeviceSession();
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}