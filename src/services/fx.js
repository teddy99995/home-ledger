const FX_TTL_MS = 5 * 60 * 1000;
const tableCache = new Map();
const inflight = new Map();

const fetchRateTable = async (code, { forceRefresh = false } = {}) => {
  const clean = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(clean)) return null;

  if (!forceRefresh) {
    const cached = tableCache.get(clean);
    if (cached && Date.now() - cached.ts < FX_TTL_MS) {
      return cached.rates;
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
      if (json.result === 'success' && json.rates && typeof json.rates === 'object') {
        tableCache.set(clean, { rates: json.rates, ts: Date.now() });
        return json.rates;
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

export const fetchTwdRate = async (code, { forceRefresh = false } = {}) => {
  const rates = await fetchRateTable(code, { forceRefresh });
  return rates?.TWD > 0 ? Number(rates.TWD.toFixed(4)) : null;
};

export const fetchCrossRate = async (fromCode, toCode, { forceRefresh = false } = {}) => {
  const from = String(fromCode || '').trim().toUpperCase();
  const to = String(toCode || '').trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || from === to) return null;

  const table = await fetchRateTable(from, { forceRefresh });
  if (!table || !(table[to] > 0)) return null;

  const crossRate = Number(table[to].toFixed(4));
  const fromTwdRate = table.TWD > 0 ? Number(table.TWD.toFixed(4)) : null;
  const toTwdRate =
    table.TWD > 0 && table[to] > 0 ? Number((table.TWD / table[to]).toFixed(4)) : null;

  return { crossRate, fromTwdRate, toTwdRate };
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
