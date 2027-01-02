const FX_TTL_MS = 5 * 60 * 1000;
const rateCache = new Map();
const inflight = new Map();

export const fetchTwdRate = async (code, { forceRefresh = false } = {}) => {
  const clean = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(clean)) return null;

  if (!forceRefresh) {
    const cached = rateCache.get(clean);
    if (cached && Date.now() - cached.ts < FX_TTL_MS) {
      return cached.rate;
    }
  }

  if (inflight.has(clean)) {
    return inflight.get(clean);
  }

  const req = (async () => {
    try {
      const res = await fetch(`https://open.er-api.com/v6/latest/${clean}`);
      if (!res.ok) return null;
      const json = await res.json();
      if (json.result === 'success' && json.rates?.TWD) {
        const rate = Number(json.rates.TWD.toFixed(4));
        rateCache.set(clean, { rate, ts: Date.now() });
        return rate;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflight.delete(clean);
    }
  })();

  inflight.set(clean, req);
  return req;
};

export const fetchTwdRatesBatch = async (codes = [], { forceRefresh = false } = {}) => {
  const uniqueCodes = [
    ...new Set(
      (codes || [])
        .map((c) => String(c || '').trim().toUpperCase())
        .filter((c) => /^[A-Z]{3}$/.test(c))
    )
  ];
  if (uniqueCodes.length === 0) return [];

  const results = await Promise.all(
    uniqueCodes.map(async (code) => {
      const rate = await fetchTwdRate(code, { forceRefresh });
      return rate > 0 ? { code, rate } : null;
    })
  );
  return results.filter(Boolean);
};
