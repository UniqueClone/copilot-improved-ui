/**
 * Settings schema and defaults for Copilot UI Improver.
 */

export type ChatWidthMode = "normal" | "wide" | "full" | "custom";
export type ThemeVariant = "system" | "lightPlus" | "dim" | "darkHC" | "custom";

export interface Settings {
  enableWidthEnhancer: boolean;
  chatWidthMode: ChatWidthMode;
  customWidthValue: string;

  enableFontAdjust: boolean;
  baseFontSizePx: number;

  enableLineHeightAdjust: boolean;
  lineHeight: number;

  enableCompactMode: boolean;

  enableCodeBlockTools: boolean;
  codeBlockAutoExpand: boolean;

  enableDistractionHiding: boolean;
  hideSidebar: boolean;
  hideFooter: boolean;

  enableStickyInput: boolean;

  enableExport: boolean;
  exportIncludeTimestamps: boolean;

  enableThemeTweaks: boolean;
  theme: ThemeVariant;
  customCSS: string;

  enableKeyboardShortcuts: boolean;

  enablePromptCounters: boolean;
  showTokenEstimate: boolean;

  enableAccessibility: boolean;
  highContrast: boolean;
  dyslexicFont: boolean;

  enableAutoExpandAnswers: boolean;

  enableMiniPanel: boolean;

  enableLineLengthGuard: boolean;
  maxLineChars: number;

  enableConversationUtilities: boolean;

  lastVersion: string;
}

/**
 * Default settings baseline.
 */
export const defaultSettings: Settings = {
  enableWidthEnhancer: true,
  chatWidthMode: "wide",
  customWidthValue: "1400px",

  enableFontAdjust: true,
  baseFontSizePx: 16,

  enableLineHeightAdjust: true,
  lineHeight: 1.5,

  enableCompactMode: false,

  enableCodeBlockTools: true,
  codeBlockAutoExpand: true,

  enableDistractionHiding: false,
  hideSidebar: true,
  hideFooter: true,

  enableStickyInput: true,

  enableExport: true,
  exportIncludeTimestamps: true,

  enableThemeTweaks: true,
  theme: "system",
  customCSS: "",

  enableKeyboardShortcuts: true,

  enablePromptCounters: true,
  showTokenEstimate: false,

  enableAccessibility: false,
  highContrast: false,
  dyslexicFont: false,

  enableAutoExpandAnswers: true,

  enableMiniPanel: true,

  enableLineLengthGuard: false,
  maxLineChars: 110,

  enableConversationUtilities: true,

  lastVersion: "0.1.0"
};

/**
 * Performs migration when new fields are introduced.
 */
export function migrateSettings(raw: Partial<Settings> | undefined): Settings {
  if (!raw) return { ...defaultSettings };
  const merged: Settings = { ...defaultSettings, ...raw };

  // Example migrations (future versions):
  // if (!raw.lastVersion || semverLt(raw.lastVersion, "0.2.0")) { ... }

  return merged;
}

// Utility simple semantic version compare (very lightweight).
export function semverLt(a: string, b: string): boolean {
  const pa = a.split(".").map(n => parseInt(n, 10));
  const pb = b.split(".").map(n => parseInt(n, 10));
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na < nb) return true;
    if (na > nb) return false;
  }
  return false;
}
