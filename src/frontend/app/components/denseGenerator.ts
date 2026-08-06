export type TimePoint = { time: string; baseline: number; predicted: number; ts?: number; tickLabel?: string };

function cosineInterpolate(y1: number, y2: number, mu: number): number {
  const mu2 = (1 - Math.cos(mu * Math.PI)) / 2;
  return y1 * (1 - mu2) + y2 * mu2;
}

export function generateDenseData(
  sparseData: TimePoint[],
  sliderIndex: number
): TimePoint[] {
  if (sparseData.length < 2) return sparseData;

  const denseData: TimePoint[] = [];

  // ── 0: 24 Hours — 15-minute detail level ───────────────────────────────────
  if (sliderIndex === 0) {
    const points = sparseData.map(d => {
      const [h, m] = d.time.split(':').map(Number);
      return { ...d, ts: h * 60 + (m || 0) };
    });

    const startTs = points[0].ts!;
    const endTs   = points[points.length - 1].ts!;

    for (let ts = startTs; ts <= endTs; ts += 15) {
      let i = 1;
      while (i < points.length && points[i].ts! < ts) i++;
      const p0 = points[i - 1] || points[0];
      const p1 = points[i] || points[points.length - 1];

      const interval = (p1.ts! - p0.ts!) || 1;
      const mu       = (ts - p0.ts!) / interval;
      const baseline = cosineInterpolate(p0.baseline, p1.baseline, Math.max(0, Math.min(1, mu)));
      const predicted= cosineInterpolate(p0.predicted, p1.predicted, Math.max(0, Math.min(1, mu)));

      const h = Math.floor(ts / 60);
      const m = ts % 60;
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const isTick  = ts % 60 === 0 || ts === startTs || ts === endTs;
      denseData.push({ time: timeStr, baseline, predicted, ts, tickLabel: isTick ? timeStr : undefined });
    }

  // ── 1: 1 Week — 3-hour resolution for smooth 60fps rendering ──────────────
  } else if (sliderIndex === 1) {
    const days   = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const points = sparseData.map(d => {
      const dayIdx = days.indexOf(d.time);
      return { ...d, ts: (dayIdx >= 0 ? dayIdx : 0) * 24 * 60 + 12 * 60 };
    }).sort((a, b) => a.ts - b.ts);

    const startTs = 0;                           // Mon 00:00
    const endTs   = 6 * 24 * 60 + 23 * 60 + 59; // Sun 23:59

    for (let ts = startTs; ts <= endTs; ts += 180) {
      let p0 = points[0], p1 = points[0];
      if (ts <= points[0].ts!) {
        p0 = points[0]; p1 = points[0];
      } else if (ts >= points[points.length - 1].ts!) {
        p0 = points[points.length - 1]; p1 = points[points.length - 1];
      } else {
        let i = 1;
        while (i < points.length && points[i].ts! < ts) i++;
        p0 = points[i - 1]; p1 = points[i];
      }

      let baseline, predicted;
      if (p0.ts === p1.ts) {
        baseline = p0.baseline; predicted = p0.predicted;
      } else {
        const mu   = (ts - p0.ts!) / (p1.ts! - p0.ts!);
        baseline   = cosineInterpolate(p0.baseline,  p1.baseline,  Math.max(0, Math.min(1, mu)));
        predicted  = cosineInterpolate(p0.predicted, p1.predicted, Math.max(0, Math.min(1, mu)));
      }

      const dayIdx = Math.floor(ts / (24 * 60));
      const rem    = ts % (24 * 60);
      const h      = Math.floor(rem / 60);
      const timeStr= `${days[dayIdx]} ${String(h).padStart(2, '0')}:00`;
      const isTick = ts % (24 * 60) === 12 * 60; // Show label at noon
      denseData.push({ time: timeStr, baseline, predicted, ts, tickLabel: isTick ? days[dayIdx] : undefined });
    }

  // ── 2-6: Quarterly & 1-Year views — 3-day step resolution ──────────────────
  } else if (sliderIndex >= 2 && sliderIndex <= 6) {
    const months = [
      'January','February','March','April','May','June',
      'July','August','September','October','November','December',
    ];

    const points = sparseData.map(d => {
      const mIdx = months.indexOf(d.time);
      return { ...d, ts: (mIdx >= 0 ? mIdx : 0) * 30 + 15 };
    }).sort((a, b) => a.ts - b.ts);

    if (points.length === 0) return sparseData;

    const quarterBounds: Record<number, [number, number]> = {
      2: [0, 2],   // Q1: Jan, Feb, Mar
      3: [3, 5],   // Q2: Apr, May, Jun
      4: [6, 8],   // Q3: Jul, Aug, Sep
      5: [9, 11],  // Q4: Oct, Nov, Dec
      6: [0, 11],  // 1 Year: Jan - Dec
    };

    const bounds = quarterBounds[sliderIndex] || [
      Math.max(0, months.indexOf(points[0].time)),
      Math.max(0, months.indexOf(points[points.length - 1].time)),
    ];

    const startMonthIdx = bounds[0];
    const endMonthIdx   = bounds[1];
    const startTs = startMonthIdx * 30;       // day 0 of the first quarter month
    const endTs   = endMonthIdx   * 30 + 29;  // day 29 of the last quarter month

    const tickEmittedMonths = new Set<string>();

    for (let ts = startTs; ts <= endTs; ts += 3) {
      let p0 = points[0], p1 = points[0];
      if (ts <= points[0].ts!) {
        p0 = points[0]; p1 = points[0];
      } else if (ts >= points[points.length - 1].ts!) {
        p0 = points[points.length - 1]; p1 = points[points.length - 1];
      } else {
        let i = 1;
        while (i < points.length && points[i].ts! < ts) i++;
        p0 = points[i - 1]; p1 = points[i];
      }

      let baseline, predicted;
      if (p0.ts === p1.ts) {
        baseline = p0.baseline; predicted = p0.predicted;
      } else {
        const mu   = (ts - p0.ts!) / (p1.ts! - p0.ts!);
        baseline   = cosineInterpolate(p0.baseline,  p1.baseline,  Math.max(0, Math.min(1, mu)));
        predicted  = cosineInterpolate(p0.predicted, p1.predicted, Math.max(0, Math.min(1, mu)));
      }

      const mIdx       = Math.floor(ts / 30);
      const day        = (ts % 30) + 1;
      const validMonth = Math.max(0, Math.min(11, mIdx));
      const monthName  = months[validMonth];
      const dateStr    = `${monthName} ${String(day).padStart(2, '0')}`;

      // Emit tickLabel EXACTLY ONCE per month at or after mid-month
      let tickLabel: string | undefined = undefined;
      if (day >= 13 && !tickEmittedMonths.has(monthName)) {
        tickEmittedMonths.add(monthName);
        tickLabel = monthName;
      }

      denseData.push({ time: dateStr, baseline, predicted, ts, tickLabel });
    }

  // ── 7: 1 Year — weekly step resolution ──────────────────────────────────────
  } else if (sliderIndex === 7) {
    const quarterLabels = ['Q1', 'Q2', 'Q3', 'Q4'];
    const midWeeks = [6, 19, 32, 45];

    const points = sparseData.map(d => {
      const qIdx = quarterLabels.indexOf(d.time);
      return { ...d, ts: midWeeks[qIdx] };
    });

    const startTs = 0;
    const endTs   = 51;

    for (let ts = startTs; ts <= endTs; ts++) {
      let p0 = points[0], p1 = points[0];
      if (ts <= points[0].ts!) {
        p0 = points[0]; p1 = points[0];
      } else if (ts >= points[points.length - 1].ts!) {
        p0 = points[points.length - 1]; p1 = points[points.length - 1];
      } else {
        let i = 1;
        while (i < points.length && points[i].ts! < ts) i++;
        p0 = points[i - 1]; p1 = points[i];
      }

      let baseline, predicted;
      if (p0.ts === p1.ts) {
        baseline = p0.baseline; predicted = p0.predicted;
      } else {
        const mu   = (ts - p0.ts!) / (p1.ts! - p0.ts!);
        baseline   = cosineInterpolate(p0.baseline,  p1.baseline,  Math.max(0, Math.min(1, mu)));
        predicted  = cosineInterpolate(p0.predicted, p1.predicted, Math.max(0, Math.min(1, mu)));
      }

      const timeStr = `Week ${ts + 1}`;
      const isTick   = ts === 0 || ts === 13 || ts === 26 || ts === 39;
      const tickLabel= isTick ? quarterLabels[Math.floor(ts / 13)] : undefined;

      denseData.push({ time: timeStr, baseline, predicted, ts, tickLabel });
    }
  }

  return denseData.map(d => ({
    ...d,
    baseline: Math.round(d.baseline),
    predicted: Math.round(d.predicted),
  }));
}