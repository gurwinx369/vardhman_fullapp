const fs = require('fs');
const path = require('path');
const base = require('./app.json').expo;

module.exports = () => {
  const localGoogleServices = path.resolve(__dirname, 'google-services.json');
  const googleServicesFile =
    process.env.GOOGLE_SERVICES_JSON ||
    (fs.existsSync(localGoogleServices) ? './google-services.json' : undefined);

  return {
    ...base,
    android: {
      ...base.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
    },
  };
};
