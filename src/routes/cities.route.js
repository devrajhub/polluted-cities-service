const { Router } = require('express');
const { fetchPollution } = require('../services/pollution.service');
const { getCityDescription } = require('../services/wiki.service');

const router = Router();

// Simple concurrency limiter
function createConcurrencyLimiter(maxConcurrency) {
  let running = 0;
  const queue = [];
  
  return function limit(fn) {
    return new Promise((resolve, reject) => {
      const run = async () => {
        running++;
        try {
          const result = await fn();
          resolve(result);
        } catch (error) {
          reject(error);
        } finally {
          running--;
                      if (queue.length > 0) {
              const next = queue.shift();
              next();
            }
        }
      };
      
      if (running < maxConcurrency) {
        run();
      } else {
        queue.push(run);
      }
    });
  };
}

const concurrencyLimit = createConcurrencyLimiter(Number(process.env.WIKI_CONCURRENCY || 5));

router.get('/cities', async (req, res) => {
  try {
    const items = await fetchPollution();

    // De-duplicate by (name,country); keep highest pollution
    const map = new Map();
    for (const it of items) {
      const key = `${it.name.toLowerCase()}|${it.country.toLowerCase()}`;
      const prev = map.get(key);
      if (!prev || it.pollution > prev.pollution) map.set(key, it);
    }
    const unique = Array.from(map.values());

    // Enrich with Wikipedia description (limited concurrency + caching inside service)
    const enriched = await Promise.all(
      unique.map((c) => concurrencyLimit(async () => ({
        ...c,
        description: await getCityDescription(c.name)
      })))
    );

    // Filter out cities without descriptions
    const citiesWithDescriptions = enriched.filter(city => city.description && city.description.trim().length > 0);

    // Sort by country asc, then pollution desc
    citiesWithDescriptions.sort((a, b) => a.country.localeCompare(b.country) || b.pollution - a.pollution);

    // Handle pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || citiesWithDescriptions.length;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedCities = citiesWithDescriptions.slice(startIndex, endIndex);

    // Format response according to requirements
    const response = {
      page: page,
      limit: limit,
      total: citiesWithDescriptions.length,
      cities: paginatedCities
    };

    res.json(response);
  } catch (e) {
    console.error('GET /cities failed:', e?.response?.status, e?.message);
    res.status(502).json({ error: 'Upstream error or data processing failure', detail: e?.message });
  }
});

module.exports = router;
