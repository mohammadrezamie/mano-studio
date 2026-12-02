/**
 * Build a self-contained annotated ASM export for a guided (non-standard) sequence.
 * The guidance identifier is emitted exactly once; supplemental notes may contain
 * the identifier too because they are assembled by the UI from the same result.
 */
export function buildGuidedAssembly({ language, guidance, notes = [], assembly }) {
  if (language !== "en" && language !== "fa") {
    throw new TypeError("Guided export language must be 'en' or 'fa'");
  }
  if (typeof guidance !== "string" || guidance.length === 0) {
    throw new TypeError("Guided export requires a non-empty guidance identifier");
  }
  if (!Array.isArray(notes) || typeof assembly !== "string") {
    throw new TypeError("Guided export notes and assembly must be valid");
  }

  const subtitle =
    language === "fa"
      ? "توالی راهنما؛ خارج از دستور مستقل مانو"
      : "Guided sequence; not a single Mano instruction";
  const uniqueNotes = notes.filter(
    (note, index) =>
      typeof note === "string" &&
      note.length > 0 &&
      note !== guidance &&
      notes.indexOf(note) === index,
  );
  const header = [
    "# Mano Studio",
    "# " + subtitle,
    "# " + guidance,
    ...uniqueNotes.map((note) => "# " + note),
  ];
  return header.join("\n") + "\n" + assembly + "\n";
}
