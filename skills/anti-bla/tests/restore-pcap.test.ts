import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanPcap } from "../scripts/lib/pcap.ts";

const FX = join(import.meta.dir, "fixtures");

test("BLA 3.7.0 bankrupt PCAP (answer flood included) restores byte for byte", () => {
  const c = cleanPcap(readFileSync(join(FX, "restore-pcap", "app.bla370-seed1.pcap")));
  expect(c?.dropped).toBe(170);
  expect(c?.buffer.equals(readFileSync(join(FX, "app.pcap")))).toBe(true);
});
