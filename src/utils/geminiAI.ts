/**
 * Legacy compatibility exports. Clinical generation is intentionally unavailable outside Dawki's
 * governed boundary. These functions reject so an accidental caller cannot silently obtain an
 * unreviewed model answer.
 */
function disabled(): never {
  throw new Error('clinical_ai_disabled_use_dawki_governed_boundary');
}

export async function analyzeFeverPatterns(data: unknown): Promise<never> {
  void data;
  return disabled();
}

export async function predictOutbreakTrends(data: unknown): Promise<never> {
  void data;
  return disabled();
}

export async function generateClinicalRecommendations(data: unknown): Promise<never> {
  void data;
  return disabled();
}

export async function detectAnomalies(data: unknown): Promise<never> {
  void data;
  return disabled();
}
