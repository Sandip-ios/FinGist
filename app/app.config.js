// Adds Firebase (needed for alerts on Android) once app/google-services.json is present.
// Everything else is in app.json.
const fs = require('fs');
const path = require('path');

module.exports = ({ config }) => {
  const firebase = path.join(__dirname, 'google-services.json');
  if (fs.existsSync(firebase)) {
    config.android = { ...config.android, googleServicesFile: './google-services.json' };
  }
  return config;
};
