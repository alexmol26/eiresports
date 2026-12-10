// Reads a Netlify environment variable (works in every Netlify function runtime).
export const env = (name) => {
  try { const v = globalThis.Netlify?.env?.get(name); if (v) return v; } catch {}
  return process.env[name] || "";
};
