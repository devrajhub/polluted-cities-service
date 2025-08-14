const CITY_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ .'-]{2,50}$/; // allow accents, spaces, hyphen, apostrophe, dot
const BAD = new Set([
  'unknown','n/a','na','test','sample','city','country','state','null','undefined',
  'powerplant','station','monitoring','area','plaza','mayor'
]);

/**
 * Heuristic check whether a value looks like a real city name.
 */
function isLikelyCity(name) {
  if (!name || typeof name !== 'string') return false;
  const s = name.trim();
  if (!CITY_RE.test(s)) return false;
  if (BAD.has(s.toLowerCase())) return false;
  
  // Additional checks for corrupted data
  const lower = s.toLowerCase();
  if (lower.includes('powerplant') || lower.includes('station') || 
      lower.includes('monitoring') || lower.includes('area') ||
      lower.includes('plaza') || lower.includes('mayor')) {
    return false;
  }
  
  // Check for excessive mixed case (like "fRankfUrt")
  const mixedCaseCount = (s.match(/[a-z][A-Z]|[A-Z][a-z]/g) || []).length;
  if (mixedCaseCount > s.length * 0.3) { // More than 30% mixed case
    return false;
  }
  
  return true;
}

function isAlphaWord(word) {
  return /^[A-Za-zÀ-ÖØ-öø-ÿ.'-]+$/.test(word);
}

function isValidCountry(country) {
  if (!country || typeof country !== 'string') return false;
  const s = country.trim();
  if (s.length < 2 || s.length > 56) return false;
  // country may have spaces (e.g., "United States"), ensure each token is alpha-ish
  return s.split(/\s+/).every(isAlphaWord);
}

module.exports = { isLikelyCity, isValidCountry };
