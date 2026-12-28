/**
 * Detect time/duration mentions in a cooking step string.
 * Returns the detected duration in seconds, or null if none found.
 */
export function detectTimerSeconds(step: string): number | null {
  // Patterns: "15 min", "15 mins", "15 minutes", "15 minutos", "20 min.", "5-7 minutes" (uses first number)
  // Also: "1 hour", "1 hora", "2 hours", "2 horas", "1h30", "1:30"
  const hourPatterns = /(\d+)\s*(?:hours?|horas?|hrs?|h)\b/i;
  const minPatterns = /(\d+)\s*(?:minutes?|mins?|minutos?|min\.?)\b/i;
  const secPatterns = /(\d+)\s*(?:seconds?|segundos?|secs?|seg\.?)\b/i;

  let totalSeconds = 0;
  let found = false;

  const hourMatch = step.match(hourPatterns);
  if (hourMatch) {
    totalSeconds += parseInt(hourMatch[1]) * 3600;
    found = true;
  }

  const minMatch = step.match(minPatterns);
  if (minMatch) {
    totalSeconds += parseInt(minMatch[1]) * 60;
    found = true;
  }

  const secMatch = step.match(secPatterns);
  if (secMatch) {
    totalSeconds += parseInt(secMatch[1]);
    found = true;
  }

  return found ? totalSeconds : null;
}

export function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}
