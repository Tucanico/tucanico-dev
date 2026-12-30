import { bufalaMeters, tucanicoTvMeters } from "./meters";
import { bufalaSections, tucanicoTvSections } from "./sections";

export const apps = [
  {
    name: "Tucanico TV",
    url: "https://tv.tucanico.dev/",
    statusUrl: "https://tv.tucanico.dev/api/status",
    statusTokenEnv: "TUCANICO_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_TUCANICO_MONITOR_ID",
    meters: tucanicoTvMeters,
    sections: tucanicoTvSections,
  },
  {
    name: "Bufala",
    url: "https://bufala.app/",
    statusUrl: "https://bufala.app/api/status",
    statusTokenEnv: "BUFALA_STATUS_TOKEN",
    monitorIdEnv: "BETTERSTACK_BUFALA_MONITOR_ID",
    meters: bufalaMeters,
    sections: bufalaSections,
  },
];
