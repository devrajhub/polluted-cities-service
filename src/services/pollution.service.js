const { http } = require('../utils/http');
const { isLikelyCity, isValidCountry } = require('../utils/cityValidator');

async function getAuthToken() {
  try {
    const { data } = await http.post('https://be-recruitment-task.onrender.com/auth/login', {
      username: process.env.POLLUTION_API_USERNAME || 'testuser',
      password: process.env.POLLUTION_API_PASSWORD || 'testpass'
    });
    return data.token;
  } catch (error) {
    throw new Error(`Authentication failed: ${error.message}`);
  }
}

async function fetchPollutionData(token, country = 'DE', page = 1) {
  try {
    const { data } = await http.get(`https://be-recruitment-task.onrender.com/pollution?country=${country}&page=${page}&limit=100`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    return data;
  } catch (error) {
    throw new Error(`Failed to fetch pollution data: ${error.message}`);
  }
}

async function fetchPollution() {
  // Get authentication token
  const token = await getAuthToken();
  
  // Fetch data for multiple countries (we'll start with DE and can expand)
  const countries = ['DE']; // Start with just Germany for testing
  const allResults = [];
  
  for (const country of countries) {
    try {
      let page = 1;
      let hasMorePages = true;
      
      while (hasMorePages) {
        const response = await fetchPollutionData(token, country, page);
        
        if (response.results && Array.isArray(response.results)) {
          // Add country info to each result
          const resultsWithCountry = response.results.map(item => ({
            ...item,
            country: country
          }));
          allResults.push(...resultsWithCountry);
        }
        
        // Check if there are more pages
        hasMorePages = response.meta && response.meta.totalPages > page;
        page++;
      }
    } catch (error) {
      console.warn(`Failed to fetch data for country ${country}:`, error.message);
      // Continue with other countries
    }
  }
  
  if (allResults.length === 0) {
    throw new Error('No pollution data could be fetched from any country');
  }
  
  // Normalize & validate
  const items = allResults.map(normalize).filter(isValid);
  
  // Convert country codes to full names
  const itemsWithCountryNames = items.map(item => ({
    ...item,
    country: getCountryName(item.country)
  }));
  
  return itemsWithCountryNames;
}

function normalize(r) {
  const city = String(r.name || r.city || r.town || '').trim();
  const country = String(r.country || r.ctry || r.nation || '').trim();
  const pollution = toNumber(r.pollution || r.pollutionIndex || r.aqi || r.index || r.value);
  return { name: city, country, pollution };
}

function getCountryName(countryCode) {
  const countryMap = {
    'DE': 'Germany',
    'US': 'United States',
    'IN': 'India',
    'CN': 'China',
    'GB': 'United Kingdom',
    'FR': 'France',
    'IT': 'Italy',
    'ES': 'Spain',
    'CA': 'Canada',
    'AU': 'Australia'
  };
  return countryMap[countryCode] || countryCode;
}

function toNumber(x) {
  const n = Number(x);
  return Number.isFinite(n) ? n : NaN;
}

function isValid(x) {
  const cityValid = isLikelyCity(x.name);
  const countryValid = isValidCountry(x.country);
  const pollutionValid = Number.isFinite(x.pollution) && x.pollution > 0;
  
  return cityValid && countryValid && pollutionValid;
}

module.exports = { fetchPollution };
