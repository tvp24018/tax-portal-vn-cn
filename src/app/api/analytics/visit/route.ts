import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function getVietnamDateKey(date = new Date()): string {
  const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return vnTime.toISOString().slice(0, 10); // YYYY-MM-DD
}

function getPastDateKeys(days: number): string[] {
  const keys: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    keys.push(getVietnamDateKey(d));
  }
  return keys;
}

export async function POST() {
  try {
    const dateKey = getVietnamDateKey();
    await prisma.pageVisit.upsert({
      where: { dateKey },
      update: { count: { increment: 1 } },
      create: { dateKey, count: 1 },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[analytics/visit][POST] error:', err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const rangeParam = req.nextUrl.searchParams.get('range') || '14d';
    const days = rangeParam === '7d' ? 7 : rangeParam === '30d' ? 30 : 14;

    const allRecords = await prisma.pageVisit.findMany({
      orderBy: { dateKey: 'asc' },
    });

    const mapByDate = new Map<string, number>();
    let totalVisits = 0;

    for (const rec of allRecords) {
      mapByDate.set(rec.dateKey, rec.count);
      totalVisits += rec.count;
    }

    const todayKey = getVietnamDateKey();
    const currentMonthPrefix = todayKey.slice(0, 7); // YYYY-MM
    const todayVisits = mapByDate.get(todayKey) ?? 0;

    // Chuỗi theo ngày (7d / 14d / 30d)
    const pastKeys = getPastDateKeys(days);
    const dailyItems = pastKeys.map((dk) => ({
      dateKey: dk,
      label: `${dk.slice(8, 10)}/${dk.slice(5, 7)}`,
      visits: mapByDate.get(dk) ?? 0,
    }));

    // Gom nhóm theo tháng thực tế có trong DB
    const monthMap = new Map<string, { visits: number; activeDays: number }>();
    for (const rec of allRecords) {
      const mKey = rec.dateKey.slice(0, 7); // YYYY-MM
      const cur = monthMap.get(mKey) ?? { visits: 0, activeDays: 0 };
      cur.visits += rec.count;
      cur.activeDays += 1;
      monthMap.set(mKey, cur);
    }

    if (!monthMap.has(currentMonthPrefix)) {
      monthMap.set(currentMonthPrefix, { visits: 0, activeDays: 0 });
    }

    const sortedMonths = Array.from(monthMap.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );

    const monthlyRows = sortedMonths.map(([mKey, info], idx) => {
      const prevVisits = idx > 0 ? sortedMonths[idx - 1][1].visits : 0;
      let delta = '—';
      if (idx > 0 && prevVisits > 0) {
        const pct = ((info.visits - prevVisits) / prevVisits) * 100;
        delta = `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%`;
      }
      const dailyAvg =
        info.activeDays > 0 ? Math.round(info.visits / info.activeDays) : 0;

      return {
        monthKey: mKey,
        monthLabel: `T${mKey.slice(5, 7)}/${mKey.slice(0, 4)}`,
        visits: info.visits,
        dailyAvg,
        delta,
      };
    });

    const currentMonthInfo = monthMap.get(currentMonthPrefix) ?? {
      visits: 0,
      activeDays: 0,
    };
    const currentMonthDailyAvg =
      currentMonthInfo.activeDays > 0
        ? Math.round(currentMonthInfo.visits / currentMonthInfo.activeDays)
        : 0;

    return NextResponse.json({
      ok: true,
      totalVisits,
      todayVisits,
      monthVisits: currentMonthInfo.visits,
      monthDailyAvg: currentMonthDailyAvg,
      currentMonthLabel: `${currentMonthPrefix.slice(5, 7)}/${currentMonthPrefix.slice(0, 4)}`,
      dailyItems,
      monthlyRows,
    });
  } catch (err) {
    console.error('[analytics/visit][GET] error:', err);
    return NextResponse.json(
      { ok: false, error: 'Không tải được dữ liệu lượt truy cập.' },
      { status: 500 }
    );
  }
}