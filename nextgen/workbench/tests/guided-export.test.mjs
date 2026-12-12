import test from "node:test";
import assert from "node:assert/strict";
import { assemblyExportWithinLimit, buildGuidedAssembly } from "../src/guided-export.js";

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


test("Assembly export budgets complete UTF-8 bytes and only omits an optional final newline",()=>{
 const content="# توضیح فارسی\nBUN 000\n";
 const bytes=new TextEncoder().encode(content).length;
 assert.equal(assemblyExportWithinLimit(content,bytes),content);
 assert.equal(assemblyExportWithinLimit(content,bytes-1),content.slice(0,-1));
 assert.equal(assemblyExportWithinLimit(content,bytes-2),null);
 assert.equal(assemblyExportWithinLimit(content.slice(0,-1),bytes-2),null);

 const annotated=buildGuidedAssembly({language:"fa",guidance:"MANO_SEQUENCE_DATA_STATE_ONLY",assembly:"CLA"});
 const withNotice=annotated+"\n# Round-trip notice: the original memory layout is not reproduced.\n";
 const budget=new TextEncoder().encode(withNotice).length;
 assert.equal(assemblyExportWithinLimit(withNotice,budget-1),withNotice.slice(0,-1));
 assert.equal(assemblyExportWithinLimit(withNotice,budget-2),null);
});


test("Persian guided store export equals the native literal fixture",()=>{
 const expected="# Mano Studio\n# توالی راهنما؛ خارج از دستور مستقل مانو\n# MANO_SEQUENCE_STORE_CLOBBERS_AC\n# این ریزعملیات یک دستور مستقل مانو نیست. توالی پیشنهادی با دستورهای استاندارد نتیجه داده‌ای موردنظر را ایجاد می‌کند؛ زمان‌بندی، PC، SC و رفتار وقفه معادل نیستند.\n# مقصد باید حافظه داده قابل‌نوشتن باشد. مقدار قبلی AC از بین می‌رود.\nCLA\nINC\nSTA 200\n";
 const notes=["این ریزعملیات یک دستور مستقل مانو نیست. توالی پیشنهادی با دستورهای استاندارد نتیجه داده‌ای موردنظر را ایجاد می‌کند؛ زمان‌بندی، PC، SC و رفتار وقفه معادل نیستند.","مقصد باید حافظه داده قابل‌نوشتن باشد. مقدار قبلی AC از بین می‌رود."];
 assert.equal(buildGuidedAssembly({language:"fa",guidance,notes,assembly:"CLA\nINC\nSTA 200"}),expected);
});
