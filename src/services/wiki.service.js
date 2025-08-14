const { http } = require('../utils/http');
const NodeCache = require('node-cache');

const cache = new NodeCache({ stdTTL: Number(process.env.CACHE_TTL_SECONDS || 3600), checkperiod: 120 });

async function getCityDescription(city) {
  const key = `wiki:${city.toLowerCase()}`;
  const cached = cache.get(key);
  if (cached) return cached;

  let text = '';
  try {
    text = await trySummary(city);
    if (!text) {
      const title = await searchTopTitle(city);
      if (title) text = await trySummary(title);
    }
  } catch (e) {
    // swallow errors; description is optional enrichment
    text = '';
  }

  cache.set(key, text || '');
  return text || '';
}

async function trySummary(title) {
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  const { data } = await http.get(url);
  // Avoid disambiguation pages; prefer standard extracts
  if (data && typeof data.extract === 'string' && data.extract.length) {
    if (data.type && data.type !== 'standard' && /disambiguation/i.test(data.type)) return '';
    return data.extract;
  }
  return '';
}

async function searchTopTitle(query) {
  const { data } = await http.get('https://en.wikipedia.org/w/api.php', {
    params: { action: 'opensearch', search: query, limit: 1, namespace: 0, format: 'json' }
  });
  const arr = Array.isArray(data?.[1]) ? data[1] : [];
  return arr[0] || null;
}

module.exports = { getCityDescription };
