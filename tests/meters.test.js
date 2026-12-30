import { expect, test } from "vitest";
import { bufalaMeters, tucanicoTvMeters } from "../app/admin/meters";

test("Tucanico TV bars take their level from the matching check", () => {
  const meters = tucanicoTvMeters({
    server: {
      disk: { usedGb: 36, totalGb: 40 },
      storageBox: { usedTb: 1, totalTb: 5 },
      memory: { usedGb: 1, totalGb: 4 },
      traffic: { bytesOut: 3732915972, includedBytes: 20000000000000 },
    },
    checks: [
      { key: "disk", level: "warning" },
      { key: "memory", level: "ok" },
    ],
  });
  expect(meters.map(({ level }) => level)).toEqual(["warning", undefined, "ok", undefined]);
  expect(meters[0]).toMatchObject({ value: 36, total: "40 GB", share: 0.9 });
  expect(meters[3]).toMatchObject({ value: "3.7 GB", total: "20 TB" });
});

test("Bufala bars warn above 80% and disappear when WhatsApp was not read", () => {
  const whatsapp = { messagesToday: 290, dayLimit: 300, repliesThisMonth: 800, freeRepliesPerMonth: 1000 };
  expect(bufalaMeters({ whatsapp }).map(({ level }) => level)).toEqual(["warning", "ok"]);
  expect(bufalaMeters({ whatsapp: null })).toEqual([]);
});
