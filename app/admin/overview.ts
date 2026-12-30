import { apps } from "./apps";
import { getDemoStatus } from "./demos";
import { getAppStatus } from "./status";

// Every tile of the admin, which is also what the morning email looks at.
export const getOverview = () => Promise.all([...apps.map(getAppStatus), getDemoStatus()]);
