export function parseLooseJson(input: string): unknown {
  const s = String(input).trim();

  if (!s) return "";

  // Try obvious JSON first: objects/arrays or quoted strings
  if (s.startsWith("{") || s.startsWith("[") || (s.startsWith('"') && s.endsWith('"'))) {
    try {
      return JSON.parse(s);
    } catch {
      // fall through
    }
  }

  // Allow single-quoted strings like 'hello'
  if (s.startsWith("'") && s.endsWith("'")) {
    try {
      const inner = s.slice(1, -1).replace(/\\"/g, '"');
      return inner;
    } catch {
      // fall through
    }
  }

  // Primitives
  if (s === "true") return true;
  if (s === "false") return false;
  if (s === "null") return null;

  // Numbers (integer/float/exp)
  if (/^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)) {
    const n = Number(s);
    if (!Number.isNaN(n)) return n;
  }

  // Fallback = plain string (preserve original input)
  return input;
}
