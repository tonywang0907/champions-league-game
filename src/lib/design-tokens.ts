/**
 * Warm Linear-style semantic tokens (defined in globals.css).
 * Dark charcoal actions, stone surfaces, no blue accent family.
 */
export const DESIGN_TOKENS = {
  primary: "var(--md-primary)",
  onPrimary: "var(--md-on-primary)",
  primaryContainer: "var(--md-primary-container)",
  onPrimaryContainer: "var(--md-on-primary-container)",

  secondary: "var(--md-secondary)",
  tertiary: "var(--md-tertiary)",

  background: "var(--md-background)",
  surface: "var(--md-surface)",
  surfaceContainerLow: "var(--md-surface-container-low)",
  surfaceContainer: "var(--md-surface-container)",

  onSurface: "var(--md-on-surface)",
  onSurfaceVariant: "var(--md-on-surface-variant)",
  outline: "var(--md-outline)",
  outlineVariant: "var(--md-outline-variant)",

  success: "var(--md-success)",
  error: "var(--md-error)",
} as const;
