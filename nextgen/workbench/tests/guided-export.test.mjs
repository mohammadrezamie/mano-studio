import test from "node:test";
import assert from "node:assert/strict";
import { buildGuidedAssembly } from "../src/guided-export.js";

const guidance =
  "MANO_SEQUENCE_STORE_CLOBBERS_AC";
const explanation =
  "This is not one named Mano instruction. The sequence reproduces the stated data result using standard instructions; timing, PC, SC and interrupt behavior are not equivalent.";
const storeNote =
  "The destination must be writable data memory. AC is overwritten.";

test("guided annotated ASM matches the installed native literal fixture byte-for-byte", () => {
  const actual = buildGuidedAssembly({
    language: "en",
    guidance,
    notes: [explanation, guidance, storeNote],
    assembly: "CLA\nINC\nSTA 200",
  });
  const expected =
    "# Mano Studio\n" +
    "# Guided sequence; not a single Mano instruction\n" +
    "# MANO_SEQUENCE_STORE_CLOBBERS_AC\n" +
    "# This is not one named Mano instruction. The sequence reproduces the stated data result using standard instructions; timing, PC, SC and interrupt behavior are not equivalent.\n" +
    "# The destination must be writable data memory. AC is overwritten.\n" +
    "CLA\nINC\nSTA 200\n";

  assert.equal(actual, expected);
  assert.equal(actual.split(guidance).length - 1, 1);
});

test("guided Persian export keeps Unicode annotation and de-duplicates repeated notes", () => {
  const actual = buildGuidedAssembly({
    language: "fa",
    guidance,
    notes: ["هشدار فارسی", "هشدار فارسی", guidance],
    assembly: "CLA\nINC",
  });
  assert.equal(
    actual,
    "# Mano Studio\n# توالی راهنما؛ خارج از دستور مستقل مانو\n" +
      "# MANO_SEQUENCE_STORE_CLOBBERS_AC\n# هشدار فارسی\nCLA\nINC\n",
  );
});

test("multiline annotations stay comments and guidance identifiers stay single-line", () => {
  const actual = buildGuidedAssembly({
    language: "en",
    guidance: "SAFE_GUIDANCE",
    notes: ["First line\nSTA 100", "Second\u2028HLT"],
    assembly: "CLA\r\nINC\r",
  });
  assert.equal(
    actual,
    "# Mano Studio\n" +
      "# Guided sequence; not a single Mano instruction\n" +
      "# SAFE_GUIDANCE\n" +
      "# First line\n# STA 100\n" +
      "# Second\n# HLT\n" +
      "CLA\nINC\n",
  );
  assert.throws(
    () =>
      buildGuidedAssembly({
        language: "en",
        guidance: "SAFE_GUIDANCE\nHLT",
        notes: [],
        assembly: "CLA",
      }),
    /single line/,
  );
});

test("guided export refuses to create an unlabelled sequence", () => {
  assert.throws(
    () =>
      buildGuidedAssembly({
        language: "en",
        guidance: "",
        assembly: "CLA",
      }),
    /non-empty guidance identifier/,
  );
});
