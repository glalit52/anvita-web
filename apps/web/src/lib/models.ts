/** Model tiers the composer offers. The backend maps each tier to a concrete model. */
export type ModelTier = "auto" | "fast" | "balanced" | "precise";

export const MODEL_TIERS: { id: ModelTier; label: string; hint: string; costFactor: number }[] = [
  { id: "auto", label: "Auto", hint: "Medha picks per step: fast for lookups, precise for drafting and analysis", costFactor: 1 },
  { id: "fast", label: "Fast", hint: "Quick answers and simple lookups — cheapest", costFactor: 0.5 },
  { id: "balanced", label: "Balanced", hint: "Good for most work: summaries, emails, reports", costFactor: 1 },
  { id: "precise", label: "Precise", hint: "Deep reasoning for finance, legal and long analysis — costs more", costFactor: 2.2 },
];

export function modelTier(id: string | undefined) {
  return MODEL_TIERS.find((m) => m.id === id) ?? MODEL_TIERS[0];
}
