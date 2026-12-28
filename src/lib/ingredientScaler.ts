/**
 * Scales numeric quantities in an ingredient string by a multiplier.
 * When multiplier is 1, returns the original string unchanged (preserving fractions).
 * For other multipliers, computes numeric results.
 */
export function scaleIngredient(line: string, multiplier: number): string {
  if (multiplier === 1) return line;
  return line.replace(
    /(\d+)\s*\/\s*(\d+)|\d+\.?\d*/g,
    (match, num, den) => {
      if (num && den) {
        const result = (parseInt(num) / parseInt(den)) * multiplier;
        // Try to represent as a simple fraction if clean
        if (result === Math.floor(result)) return String(result);
        // Common fractions
        const fracs: [number, string][] = [[0.25, '1/4'], [0.5, '1/2'], [0.75, '3/4'], [0.333, '1/3'], [0.667, '2/3']];
        const whole = Math.floor(result);
        const frac = result - whole;
        for (const [val, repr] of fracs) {
          if (Math.abs(frac - val) < 0.01) {
            return whole > 0 ? `${whole} ${repr}` : repr;
          }
        }
        return result % 1 === 0 ? String(result) : result.toFixed(2);
      }
      if (!match) return match;
      const result = parseFloat(match) * multiplier;
      if (result === Math.floor(result)) return String(result);
      const fracs: [number, string][] = [[0.25, '1/4'], [0.5, '1/2'], [0.75, '3/4'], [0.333, '1/3'], [0.667, '2/3']];
      const whole = Math.floor(result);
      const frac = result - whole;
      for (const [val, repr] of fracs) {
        if (Math.abs(frac - val) < 0.01) {
          return whole > 0 ? `${whole} ${repr}` : repr;
        }
      }
      return result % 1 === 0 ? String(result) : result.toFixed(2);
    }
  );
}

export function scaleIngredientsList(raw: string, multiplier: number): string {
  return raw.split('\n').map(line => scaleIngredient(line, multiplier)).join('\n');
}
