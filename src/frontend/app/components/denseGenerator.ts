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

  // ── 0: 24 Hours — minute-level detail ──────────────────────────────────────
  if (sliderIndex === 0) {
    const points = sparseData.map(d => {
      const [h, m] = d.time.split(':').map(Number);
      return { ...d, ts: h * 60 + m };
    });

    const startTs = points[0].ts!;
    const endTs   = points[points.length - 1].ts!;

    for (let ts = startTs; ts <= endTs; ts++) {
      let i = 1;
      while (i < points.length && points[i].ts! < ts) i++;
      const p0 = points[i - 1];
      const p1 = points[i];

      const mu       = (ts - p0.ts!) / (p1.ts! - p0.ts!);
      const baseline = cosineInterpolate(p0.baseline, p1.baseline, mu);
      const predicted= cosineInterpolate(p0.predicted, p1.predicted, mu);

      const h = Math.floor(ts / 60);
      const m = ts % 60;
      const timeStr = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const isTick  = ts % 60 === 0 || ts === startTs || ts === endTs;
      denseData.push({ time: timeStr, baseline, predicted, ts, tickLabel: isTick ? timeStr : undefined });
    }

  // ── 1: 1 Week — minute-level, noon anchor per day ──────────────────────────
  } else if (sliderIndex === 1) {
    const days   = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const points = sparseData.map(d => {
      const dayIdx = days.indexOf(d.time);
      return { ...d, ts: dayIdx * 24 * 60 + 12 * 60 };
    });

    const startTs = 0;                           // Mon 00:00
    const endTs   = 6 * 24 * 60 + 23 * 60 + 59; // Sun 23:59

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
        baseline   = cosineInterpolate(p0.baseline,  p1.baseline,  mu);
        predicted  = cosineInterpolate(p0.predicted, p1.predicted, mu);
      }

      const dayIdx = Math.floor(ts / (24 * 60));
      const rem    = ts % (24 * 60);
      const h      = Math.floor(rem / 60);
      const m      = rem % 60;
      const timeStr= `${days[dayIdx]} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const isTick = ts % (24 * 60) === 12 * 60; // Show label at noon
      denseData.push({ time: timeStr, baseline, predicted, ts, tickLabel: isTick ? days[dayIdx] : undefined });
    }

  // ── 2-5: Quarterly views (Q1→Q4) — daily interpolation across 3 months ────
  //   Q1 (idx 2): Jan, Feb, Mar   sparse time keys = full month names
  //   Q2 (idx 3): Apr, May, Jun
  //   Q3 (idx 4): Jul, Aug, Sep
  //   Q4 (idx 5): Oct, Nov, Dec
  // ── 6: 1 Year — same logic, all 12 months Jan→Dec ─────────────────────────
  } else if (sliderIndex >= 2 && sliderIndex <= 6) {
    const months = [
      'January','February','March','April','May','June',
      'July','August','September','October','November','December',
    ];

    // Anchor each month's value at mid-month (day 15) using global-month ts
    const points = sparseData.map(d => {
      const mIdx = months.indexOf(d.time);
      return { ...d, ts: mIdx * 30 + 15 };
    });

    const startMonthIdx = months.indexOf(sparseData[0].time);
    const endMonthIdx   = months.indexOf(sparseData[sparseData.length - 1].time);
    const startTs = startMonthIdx * 30;       // day 0 of the first quarter month
    const endTs   = endMonthIdx   * 30 + 29;  // day 29 of the last quarter month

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
        baseline   = cosineInterpolate(p0.baseline,  p1.baseline,  mu);
        predicted  = cosineInterpolate(p0.predicted, p1.predicted, mu);
      }

      const mIdx       = Math.floor(ts / 30);
      const day        = (ts % 30) + 1;
      const validMonth = Math.max(0, Math.min(11, mIdx));
      const dateStr    = `${months[validMonth]} ${String(day).padStart(2, '0')}`;

      // Tick label at mid-month (day 15 = ts%30 === 14 → day index 14 → day display = 15)
      const isTick   = day === 15;
      const tickLabel= isTick ? months[validMonth] : undefined;

      denseData.push({ time: dateStr, baseline, predicted, ts, tickLabel });
    }

  // ── 7: 1 Year — weekly interpolation across 52 weeks (Q anchors) ──────────
  //   Sparse data keys: 'Q1', 'Q2', 'Q3', 'Q4'
  //   Each quarter is anchored at its mid-quarter week.
  } else if (sliderIndex === 7) {
    const quarterLabels = ['Q1', 'Q2', 'Q3', 'Q4'];
    // Mid-quarter week numbers (0-based within 52-week year):
    //   Q1 (Jan-Mar) → week 6,  Q2 (Apr-Jun) → week 19
    //   Q3 (Jul-Sep) → week 32, Q4 (Oct-Dec) → week 45
    const midWeeks = [6, 19, 32, 45];

    const points = sparseData.map(d => {
      const qIdx = quarterLabels.indexOf(d.time);
      return { ...d, ts: midWeeks[qIdx] };
    });

    const startTs = 0;   // Week 1 (index 0)
    const endTs   = 51;  // Week 52 (index 51)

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
        baseline   = cosineInterpolate(p0.baseline,  p1.baseline,  mu);
        predicted  = cosineInterpolate(p0.predicted, p1.predicted, mu);
      }

      const timeStr = `Week ${ts + 1}`;
      // Tick at the start of each quarter (weeks 0, 13, 26, 39)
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