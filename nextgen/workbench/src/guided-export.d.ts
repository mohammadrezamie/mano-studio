export type GuidedExportLanguage = "en" | "fa";

export function buildGuidedAssembly(args: {
  language: GuidedExportLanguage;
  guidance: string;
  notes?: readonly string[];
  assembly: string;
}): string;
