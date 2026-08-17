export type TimePoint = { time: string; baseline: number; predicted: number; ts?: number; tickLabel?: string };

function cosineInterpolate(y1: number, y2: number, mu: number): number {
  const mu2 = (1 - Math.cos(mu * Math.PI)) / 2;
  return y1 * (1 - mu2) + y2 * mu2;
}

export function generateDenseData(
  sparseData: TimePoint[],
  sliderIndex: number
): TimePoint[] {
  if (!sparseData || sparseData.length === 0) return [];

  // If a single discrete point is provided, expand into a small contiguous window for area chart visibility
  if (sparseData.length === 1) {
    const single = sparseData[0];
    return [
      { time: single.time, baseline: single.baseline, predicted: single.predicted, tickLabel: single.time },
      { time: `${single.time} `, baseline: single.baseline, predicted: single.predicted, tickLabel: undefined }
    ];
  }

  const denseData: TimePoint[] = [];

  // Check if sparseData is in HH:MM hourly format (e.g. 24h horizon OR Day-Hourly Drilldown)
  const isHourlyFormat = sparseData.every(d => /^\d{1,2}:\d{2}$/.test(d.time.trim()));

  // ── 1. Hourly Granularity (24 Hours OR 1-Week Day Drilldown) ───────────────
  if (isHourlyFormat) {
    const points = sparseData.map(d => {
      const [h, m] = d.time.split(':').map(Number);
      return { ...d, ts: h * 60 + (m || 0) };
    }).sort((a, b) => a.ts - b.ts);

    const startTs = points[0].ts!;
    const endTs   = points[points.length - 1].ts!;

    // Step size: 15 minutes for smooth spline
    const step = 15;
    for (let ts = startTs; ts <= endTs; ts += step) {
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
      
      // Determine if a tick label should be displayed on the X-axis
      // For accurate hourly indication across all custom and preset windows, emit a tick at EVERY integer hour (ts % 60 === 0)
      const isTick = (ts % 60 === 0) || ts === startTs || ts === endTs;

      denseData.push({ time: timeStr, baseline, predicted, ts, tickLabel: isTick ? timeStr : undefined });
    }

    return denseData.map(d => ({
      ...d,
      baseline: Math.round(d.baseline),
      predicted: Math.round(d.predicted),
    }));
  }

  // ── 2. 1-Week Daily Breakdown (Full Week, Weekdays, Weekend) ───────────────
  if (sliderIndex === 1) {
    const daysOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    
    // Sort and index active sparse points
    const activeDays = sparseData
      .filter(d => daysOrder.includes(d.time))
      .sort((a, b) => daysOrder.indexOf(a.time) - daysOrder.indexOf(b.time));

    if (activeDays.length === 0) return sparseData;

    // Relative day indices (0 to N-1) for active subset
    const points = activeDays.map((d, idx) => ({
      ...d,
      dayName: d.time,
      ts: idx * 1440 + 720 // noon of relative day idx
    }));

    const numDays = activeDays.length;
    const startTs = 0;
    const endTs   = (numDays - 1) * 1440 + 1439;

    // Step size: 120 minutes (2 hours) for crisp multi-day spline
    const step = 120;
    for (let ts = startTs; ts <= endTs; ts += step) {
      let p0 = points[0], p1 = points[0];
      if (ts <= points[0].ts) {
        p0 = points[0]; p1 = points[0];
      } else if (ts >= points[points.length - 1].ts) {
        p0 = points[points.length - 1]; p1 = points[points.length - 1];
      } else {
        let i = 1;
        while (i < points.length && points[i].ts < ts) i++;
        p0 = points[i - 1]; p1 = points[i];
      }

      let baseline = p0.baseline;
      let predicted = p0.predicted;
      if (p0.ts !== p1.ts) {
        const mu = (ts - p0.ts) / (p1.ts - p0.ts);
        baseline  = cosineInterpolate(p0.baseline,  p1.baseline,  Math.max(0, Math.min(1, mu)));
        predicted = cosineInterpolate(p0.predicted, p1.predicted, Math.max(0, Math.min(1, mu)));
      }

      const relativeDayIdx = Math.min(numDays - 1, Math.floor(ts / 1440));
      const currentDayName = activeDays[relativeDayIdx].time;
      const hourOfDay      = Math.floor((ts % 1440) / 60);
      const timeStr        = `${currentDayName} ${String(hourOfDay).padStart(2, '0')}:00`;

      // Show tick label at relative midday
      const isMidday = (ts % 1440) >= 600 && (ts % 1440) < 720;
      const isFirstStepOfDay = (ts % 1440) === 0;
      const isTick = isMidday || (numDays <= 2 && isFirstStepOfDay);

      denseData.push({
        time: timeStr,
        baseline,
        predicted,
        ts,
        tickLabel: isTick ? currentDayName : undefined
      });
    }

    return denseData.map(d => ({
      ...d,
      baseline: Math.round(d.baseline),
      predicted: Math.round(d.predicted),
    }));
  }

  // ── 3. Quarters & 1-Year Views (Monthly & Daily Rollups) ─────────────────────
  const months = [
    'January','February','March','April','May','June',
    'July','August','September','October','November','December',
  ];

  const activeMonths = sparseData
    .filter(d => months.includes(d.time))
    .sort((a, b) => months.indexOf(a.time) - months.indexOf(b.time));

  if (activeMonths.length > 0) {
    const startMonthIdx = months.indexOf(activeMonths[0].time);
    const endMonthIdx   = months.indexOf(activeMonths[activeMonths.length - 1].time);

    const points = activeMonths.map(d => {
      const mIdx = months.indexOf(d.time);
      return { ...d, ts: mIdx * 30 + 15 };
    });

    const startTs = startMonthIdx * 30;
    const endTs   = endMonthIdx * 30 + 29;

    const tickEmittedMonths = new Set<string>();

    for (let ts = startTs; ts <= endTs; ts += 2) {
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

      let baseline = p0.baseline;
      let predicted = p0.predicted;
      if (p0.ts !== p1.ts) {
        const mu = (ts - p0.ts!) / (p1.ts! - p0.ts!);
        baseline  = cosineInterpolate(p0.baseline,  p1.baseline,  Math.max(0, Math.min(1, mu)));
        predicted = cosineInterpolate(p0.predicted, p1.predicted, Math.max(0, Math.min(1, mu)));
      }

      const mIdx       = Math.floor(ts / 30);
      const day        = (ts % 30) + 1;
      const validMonth = Math.max(0, Math.min(11, mIdx));
      const monthName  = months[validMonth];
      const dateStr    = `${monthName} ${String(day).padStart(2, '0')}`;

      // Emit tickLabel ONCE per month at mid-month
      let tickLabel: string | undefined = undefined;
      if (day >= 14 && !tickEmittedMonths.has(monthName)) {
        tickEmittedMonths.add(monthName);
        tickLabel = monthName;
      }

      denseData.push({ time: dateStr, baseline, predicted, ts, tickLabel });
    }

    return denseData.map(d => ({
      ...d,
      baseline: Math.round(d.baseline),
      predicted: Math.round(d.predicted),
    }));
  }

  // ── 4. Monthly Daily Breakdown (28–32 days of a specific month) ────────────
  const isMonthlyDaily = sparseData.length >= 15 && sparseData.length <= 32 && !isHourlyFormat && activeMonths.length === 0;
  if (isMonthlyDaily) {
    const numDays = sparseData.length;
    const points = sparseData.map((d, i) => ({
      ...d,
      dayLabel: d.time,
      ts: i * 10
    }));

    const startTs = 0;
    const endTs   = (numDays - 1) * 10;

    // Sub-sample with step = 2 (5 interpolation sub-points per day) for smooth curve
    for (let ts = startTs; ts <= endTs; ts += 2) {
      let i = 1;
      while (i < points.length && points[i].ts < ts) i++;
      const p0 = points[i - 1] || points[0];
      const p1 = points[i] || points[points.length - 1];

      const interval = (p1.ts - p0.ts) || 1;
      const mu       = (ts - p0.ts) / interval;
      const baseline = cosineInterpolate(p0.baseline, p1.baseline, Math.max(0, Math.min(1, mu)));
      const predicted= cosineInterpolate(p0.predicted, p1.predicted, Math.max(0, Math.min(1, mu)));

      const dayIdx = Math.min(numDays - 1, Math.round(ts / 10));
      const currentDayLabel = sparseData[dayIdx].time;
      const isDayTick = (ts % 10 === 0);

      denseData.push({
        time: isDayTick ? currentDayLabel : `${currentDayLabel} (${ts % 10})`,
        baseline,
        predicted,
        ts,
        tickLabel: isDayTick ? currentDayLabel : undefined
      });
    }

    return denseData.map(d => ({
      ...d,
      baseline: Math.round(d.baseline),
      predicted: Math.round(d.predicted),
    }));
  }

  // ── 5. Fallback for custom discrete points (e.g. Arbitrary Rollups) ──────────
  const points = sparseData.map((d, i) => ({ ...d, ts: i * 10 }));
  const startTs = 0;
  const endTs   = (sparseData.length - 1) * 10;

  for (let ts = startTs; ts <= endTs; ts += 2) {
    let i = 1;
    while (i < points.length && points[i].ts < ts) i++;
    const p0 = points[i - 1] || points[0];
    const p1 = points[i] || points[points.length - 1];

    const interval = (p1.ts - p0.ts) || 1;
    const mu       = (ts - p0.ts) / interval;
    const baseline = cosineInterpolate(p0.baseline, p1.baseline, Math.max(0, Math.min(1, mu)));
    const predicted= cosineInterpolate(p0.predicted, p1.predicted, Math.max(0, Math.min(1, mu)));

    const nearestIdx = Math.min(sparseData.length - 1, Math.round(ts / 10));
    const label = sparseData[nearestIdx].time;
    const isTick = (ts % 10 === 0);

    denseData.push({
      time: isTick ? label : `${label} (${ts % 10})`,
      baseline,
      predicted,
      ts,
      tickLabel: isTick ? label : undefined
    });
  }

  return denseData.map(d => ({
    ...d,
    baseline: Math.round(d.baseline),
    predicted: Math.round(d.predicted),
  }));
}