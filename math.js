/**
 * Safe recursive-descent arithmetic evaluator (zero eval()).
 * Supports +, -, *, /, %, ^, parentheses, decimals, unary +/-, sqrt(), pi, and natural phrasing.
 */
(function (root) {
  function normalizeExpression(raw) {
    let text = String(raw || "").trim().toLowerCase();
    text = text.replace(/^(calculate|compute|what is|what's|solve|evaluate|math|hisab|حساب)\s+/i, "");
    text = text.replace(/square root of/g, "sqrt ");
    text = text.replace(/divided by/g, "/");
    text = text.replace(/multiplied by/g, "*");
    text = text.replace(/times/g, "*");
    text = text.replace(/plus/g, "+");
    text = text.replace(/minus/g, "-");
    text = text.replace(/\bmod\b/g, "%");
    text = text.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
    text = text.replace(/(\d)\s*x\s*(\d)/g, "$1*$2");
    text = text.replace(/\?$/, "");
    return text.trim();
  }

  function formatNumber(val) {
    if (Number.isInteger(val) && Math.abs(val) < 1e15) return String(val);
    return String(Number(val.toFixed(8)));
  }

  function evaluate(rawInput) {
    const src = normalizeExpression(rawInput);
    if (!src) return { ok: false, error: "No expression found." };

    let pos = 0;
    const skip = () => { while (pos < src.length && /\s/.test(src[pos])) pos++; };
    const match = (ch) => { skip(); if (src[pos] === ch) { pos++; return true; } return false; };

    function parseExpr() {
      let val = parseTerm();
      while (true) {
        if (match("+")) val += parseTerm();
        else if (match("-")) val -= parseTerm();
        else return val;
      }
    }

    function parseTerm() {
      let val = parsePower();
      while (true) {
        if (match("*")) val *= parsePower();
        else if (match("/")) {
          const d = parsePower();
          if (d === 0) throw new Error("Cannot divide by zero.");
          val /= d;
        } else if (match("%")) {
          const d = parsePower();
          if (d === 0) throw new Error("Cannot divide by zero.");
          val %= d;
        } else return val;
      }
    }

    function parsePower() {
      const base = parseUnary();
      if (match("^")) return Math.pow(base, parsePower());
      return base;
    }

    function parseUnary() {
      if (match("+")) return parseUnary();
      if (match("-")) return -parseUnary();
      return parsePrimary();
    }

    function parsePrimary() {
      skip();
      if (pos >= src.length) throw new Error("Unexpected end of expression.");
      if (match("(")) {
        const val = parseExpr();
        if (!match(")")) throw new Error("Missing closing parenthesis ')'.");
        return val;
      }
      if (src.startsWith("sqrt", pos)) {
        pos += 4;
        const inner = match("(") ? (() => {
          const v = parseExpr();
          if (!match(")")) throw new Error("Missing ')' after sqrt.");
          return v;
        })() : parseUnary();
        if (inner < 0) throw new Error("Cannot take square root of a negative number.");
        return Math.sqrt(inner);
      }
      if (src.startsWith("pi", pos)) {
        pos += 2;
        return Math.PI;
      }
      const start = pos;
      let seenDot = false;
      while (pos < src.length) {
        const c = src[pos];
        if (c >= "0" && c <= "9") pos++;
        else if (c === "." && !seenDot) { seenDot = true; pos++; }
        else break;
      }
      if (start === pos) throw new Error(`Unexpected token near '${src.slice(pos, pos + 10)}'.`);
      const num = Number(src.slice(start, pos));
      if (!Number.isFinite(num)) throw new Error("Invalid number.");
      return num;
    }

    try {
      const value = parseExpr();
      skip();
      if (pos < src.length) return { ok: false, error: `Unexpected token at '${src.slice(pos, pos + 10)}'.` };
      if (!Number.isFinite(value)) return { ok: false, error: "Result is undefined or out of range." };
      return { ok: true, value, formatted: formatNumber(value) };
    } catch (err) {
      return { ok: false, error: err.message || "Invalid arithmetic expression." };
    }
  }

  function looksLikeMath(raw) {
    const lower = String(raw || "").trim().toLowerCase();
    if (/^(calculate|compute|solve|evaluate|sqrt|square root of|hisab)\b/.test(lower)) return true;
    const norm = normalizeExpression(lower);
    const hasDigits = /\d/.test(norm);
    const hasOp = /[+\-*/%^]/.test(norm);
    const safeChars = /^[0-9+\-*/%^().\s]*(sqrt|pi)?[0-9+\-*/%^().\s]*$/.test(norm);
    return hasDigits && hasOp && safeChars;
  }

  const api = { normalizeExpression, evaluate, looksLikeMath, formatNumber };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.JarvisMath = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
