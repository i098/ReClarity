// BLA 3.4.3+ `.enclave` code island with no section name (issue 125). BLA writes the island without a
// section header when the PE has no free section slot (the payload goes into the `\0.dep-v0\0` trailer)
// or the ELF shared library has no section headers (the payload sits in a new R-X PT_LOAD only).
// Shapes from bla-agents dist/shields/formats/native.js: buildWindowsPeDecoyCodeAndRttiPayload and
// buildLinuxElfDecoyCodeAndRttiPayload. Reads only; callers patch.
import { enclaveSections } from "./native.ts";

const STRIDE = 64;
/** First bytes of each 64-byte function island: x86-64 `endbr64; push rbp; mov rbp, rsp`, i386 `push ebp; mov ebp, esp; sub esp, 0x18`, arm64 `bti c; stp x29, x30, [sp, #-32]!`. */
const PROLOGUES = ["f30f1efa554889e5", "5589e583ec18", "5f2403d5fd7bbea9"].map((h) => Buffer.from(h, "hex"));
const SHAPES = [
  // PE: CodeView RSDS + PDB path, then `\0.enclave\0`, MSVC RTTI names and the Win32 dispatch table.
  { head: Buffer.from("\0.enclave\0.?AVEnclaveRing0Transport@sgx@security@@\0", "latin1"), tail: Buffer.from("\0IsDebuggerPresent\0CheckRemoteDebuggerPresent\0", "latin1"), rsds: true },
  // ELF: 16 zero bytes, Itanium RTTI names, then the POSIX dispatch table.
  { head: Buffer.from("_ZTS31EnclaveRing0AttestationVerifier\0_ZTS28Tpm2Pcr0MonotonicQuoteSealer\0", "latin1"), tail: Buffer.from("libc.so.6\0dlopen\0dlsym\0dl_iterate_phdr\0prctl\0", "latin1"), rsds: false },
];
const RSDS = Buffer.from("RSDS", "latin1");

/** File ranges `[offset, size]` of BLA `.enclave` islands found by their payload (function islands, RTTI names, dispatch table) and not inside a section named `.enclave`. Each range runs from the first island to the 16-byte pad after the dispatch table. */
// shortcut: a PE whose zero section slack got only the function islands (no names, no table) is not found; add a code-shape match when a sample needs it.
export function unnamedEnclaveIslands(b: Buffer): [number, number][] {
  const named = enclaveSections(b);
  const out: [number, number][] = [];
  for (const s of SHAPES) {
    for (let at = b.indexOf(s.head); at >= 0; at = b.indexOf(s.head, at + 1)) {
      const end = b.indexOf(s.tail, at);
      if (end < 0 || end - at > 4096 || named.some(([o, n]) => at >= o && at < o + n)) continue;
      let data = at - 16;
      if (s.rsds) {
        data = b.lastIndexOf(RSDS, at);
        if (data < 0 || at - data > 512) continue;
      }
      const prologue = PROLOGUES.find((p) => data >= STRIDE && b.subarray(data - STRIDE, data - STRIDE + p.length).equals(p));
      if (!prologue) continue;
      let start = data - STRIDE;
      while (start >= STRIDE && b.subarray(start - STRIDE, start - STRIDE + prologue.length).equals(prologue)) start -= STRIDE;
      const stop = end + s.tail.length;
      out.push([start, Math.min(b.length, stop + ((16 - ((stop - start) % 16)) % 16)) - start]);
    }
  }
  return out;
}
