import { bytes } from "./format";
import { whatsappLevels } from "./levels";

// Each function returns the usage bars of an app:
// [{ label, value, total, share, level? }], with `share` from 0 to 1.

export function tucanicoTvMeters({ server, checks }) {
  const { disk, storageBox, memory, traffic } = server;
  // The app decides when a figure is a problem, and says so in its checks.
  const levelOf = (key) => checks.find((check) => check.key === key)?.level;

  return [
    {
      label: "Server disk",
      value: disk.usedGb,
      total: `${disk.totalGb} GB`,
      share: disk.usedGb / disk.totalGb,
      level: levelOf("disk"),
    },
    {
      label: "Storage box",
      value: storageBox.usedTb,
      total: `${storageBox.totalTb} TB`,
      share: storageBox.usedTb / storageBox.totalTb,
      level: levelOf("storagebox-space"),
    },
    {
      label: "Memory",
      value: memory.usedGb,
      total: `${memory.totalGb} GB`,
      share: memory.usedGb / memory.totalGb,
      level: levelOf("memory"),
    },
    {
      label: "Traffic this month",
      value: bytes(traffic.bytesOut),
      total: bytes(traffic.includedBytes),
      share: traffic.bytesOut / traffic.includedBytes,
    },
  ];
}

export function bufalaMeters({ whatsapp }) {
  if (!whatsapp) return [];

  const levels = whatsappLevels(whatsapp);
  return [
    {
      label: "WhatsApp messages today",
      value: whatsapp.messagesToday,
      total: whatsapp.dayLimit,
      share: whatsapp.messagesToday / whatsapp.dayLimit,
      level: levels.messages,
    },
    {
      label: "WhatsApp replies this month",
      value: whatsapp.repliesThisMonth,
      total: `${whatsapp.freeRepliesPerMonth} free`,
      share: whatsapp.repliesThisMonth / whatsapp.freeRepliesPerMonth,
      level: levels.replies,
    },
  ];
}
