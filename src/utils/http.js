const axios = require('axios');

const http = axios.create({ 
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  }
});

module.exports = { http };
