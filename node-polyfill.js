// Polyfill para Node.js < 22.1.0 (agrega URL.parse requerido por Expo SDK 58)
if (typeof URL.parse !== 'function') {
  URL.parse = function (url, base) {
    try {
      return base !== undefined ? new URL(url, base) : new URL(url);
    } catch {
      return null;
    }
  };
}

