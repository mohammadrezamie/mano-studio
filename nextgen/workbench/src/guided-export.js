/**
 * Build a self-contained annotated ASM export for a guided (non-standard) sequence.
 * All annotation text is emitted as comments; generated Assembly remains the body.
 */
function commentLines(value) {
  return value.split(/\r\n|[\n\r\u2028\u2029]/).map((line) => "# " + line);
}

export function buildGuidedAssembly({ language, guidance, notes = [], assembly }) {
  if (language !== "en" && language !== "fa") {
    throw new TypeError("Guided export language must be 'en' or 'fa'");
  }
  if (typeof guidance !== "string" || guidance.trim().length === 0) {
    throw new TypeError("Guided export requires a non-empty guidance identifier");
  }
  if (/[\r\n\u2028\u2029]/.test(guidance)) {
    throw new TypeError("Guided export guidance identifier must be a single line");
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
      note.trim().length > 0 &&
      note !== guidance &&
      notes.indexOf(note) === index,
  );
  const header = [
    "# Mano Studio",
    ...commentLines(subtitle),
    ...commentLines(guidance),
    ...uniqueNotes.flatMap(commentLines),
  ];
  const body = assembly.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  return header.join("\n") + "\n" + body + "\n";
}


// Assembly files may omit the terminal LF. Never trim instructions or notices
// to force them under the native export/reimport byte limit.
export function assemblyExportWithinLimit(content, limit) {
  const size = new TextEncoder().encode(content).length;
  if (size <= limit) return content;
  return size === limit + 1 && content.endsWith("\n") ? content.slice(0, -1) : null;
}
