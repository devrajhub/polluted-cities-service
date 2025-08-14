# Polluted Cities Service

A production-quality Node.js service that exposes a single endpoint `GET /cities` to fetch a list of the most polluted cities by country from a mock API, **filters out invalid/non-city entries**, **normalizes** the data, and **enriches** each valid city with a short Wikipedia description.

> Built with Express, Axios, in-memory caching, and limited concurrency to respect API rate limits.

## Features
- Fetch pollution data from a protected mock API (Basic Auth).
- Normalize incoming fields into `{ city, country, pollutionIndex }`.
- Filter-out corrupted/non-city records via **heuristics**.
- Enrich each city with a **Wikipedia summary**, with in-memory **caching**.
- Concurrency-limited enrichment to avoid rate spikes.
- Clean, maintainable structure and clear README.

## How do we determine whether something is a city?
We apply pragmatic heuristics to the `name` field:
- Reject if the name is missing/empty or not in a sane length range (2–50 chars).
- Reject if the name contains too many non-letter characters. We allow letters (incl. accents), spaces, dots, hyphens, and apostrophes: `^[A-Za-zÀ-ÖØ-öø-ÿ .'-]{2,50}$`
- Reject common placeholders or garbage values: `Unknown`, `N/A`, `Test`, `Sample`, `City`, `Country`, `State`, etc.
- Reject corrupted entries like "PowerPlant-East", "Monitoring Station A", "Unknown Area 22", etc.
- Reject entries with excessive mixed case (like "fRankfUrt") that indicate data corruption.
- The `country` must look like a valid country name (letters and spaces only, each token alpha-ish).
- `pollution` must be a finite positive number.

> **Assumption:** We prioritize filtering via heuristics to minimize calls to Wikipedia. Wikipedia is only used for enrichment, not for validation, in order to respect rate limits. Cities without Wikipedia descriptions are automatically filtered out.

## Limitations / Assumptions
- Wikipedia summaries are fetched from the **English** Wikipedia REST API. Cities without valid descriptions are automatically filtered out.
- In-memory cache is **process-local**; it resets on restart. For production, a distributed cache (e.g., Redis) is recommended.
- The service fetches data from the mock API using Bearer token authentication from `/auth/login`.
- We de-duplicate by `(name, country)` and keep the entry with the **highest** `pollution` value.
- Response is sorted by `country` (asc) and `pollution` (desc).
- Pagination is supported with `page` and `limit` query parameters.

## Getting Started

### 1) Install
```bash
npm install
```

### 2) Configure environment
Create `.env` from the example:
```bash
cp .env.example .env
```
Edit `.env` as needed. Defaults:
```
POLLUTION_API_BASE=https://be-recruitment-task.onrender.com
POLLUTION_API_PATH=        # leave empty to auto-try common paths; or set per /docs
POLLUTION_API_USERNAME=testuser
POLLUTION_API_PASSWORD=testpass

PORT=3000
CACHE_TTL_SECONDS=3600
WIKI_CONCURRENCY=5
```

> Check the API docs at `${POLLUTION_API_BASE}/docs`. If the actual endpoint differs, set `POLLUTION_API_PATH` accordingly (e.g., `/pollution/cities`).

### 3) Run
```bash
npm start
# Server: http://localhost:3000
```

### 4) Use
```bash
# Get all cities
curl http://localhost:3000/cities

# Get first 5 cities
curl "http://localhost:3000/cities?limit=5"

# Get cities from page 2 (5 per page)
curl "http://localhost:3000/cities?page=2&limit=5"

# Pretty print with jq (if available)
curl http://localhost:3000/cities | jq .
```
**Example response:**
```json
{
  "page": 1,
  "limit": 10,
  "total": 15,
  "cities": [
    {
      "name": "Berlin",
      "country": "Germany",
      "pollution": 54.5,
      "description": "Berlin is the capital and largest city of Germany, by both area and population..."
    },
    {
      "name": "Hamburg",
      "country": "Germany", 
      "pollution": 47.3,
      "description": "Hamburg, officially the Free and Hanseatic City of Hamburg, is the second-largest city in Germany..."
    }
  ]
}
```

## Project Structure
```
src/
  index.js              # server bootstrap
  app.js                # express app + routes
  routes/
    cities.route.js     # GET /cities with pagination
  services/
    pollution.service.js# mock API fetching + normalization + validation
    wiki.service.js     # Wikipedia enrichment + caching
  utils/
    http.js             # axios client with Bearer token support
    cityValidator.js    # heuristics for likely city / country
.env.example
package.json
README.md
```

## API Response Format

The `/cities` endpoint returns data in the following format:

```json
{
  "page": 1,
  "limit": 10,
  "total": 15,
  "cities": [
    {
      "name": "City Name",
      "country": "Country Name", 
      "pollution": 45.2,
      "description": "Wikipedia description of the city..."
    }
  ]
}
```

### Query Parameters
- `page` (optional): Page number for pagination (default: 1)
- `limit` (optional): Number of cities per page (default: all cities)

## Quality Practices
- Separation of concerns (routes / services / utils).
- Input normalization and validation.
- Resilient enrichment: concurrency-limited, in-memory cache with TTL.
- Clear error handling with sanitized messages (no secret leakage).
- Portable: only requires Node 18+ and npm.

## Notes on Rate Limits
- Wikipedia REST API calls are cached (`CACHE_TTL_SECONDS`, default 1 hour).
- Concurrent requests to Wikipedia are limited via `WIKI_CONCURRENCY` (default 5).
- Duplicate city lookups are avoided by de-duplication.


