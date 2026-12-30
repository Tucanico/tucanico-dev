import { commitEdit } from "../../edit";
import { commitMessage } from "../../message";
import type { JsonObject, SiteContext } from "../../types";

export function POST(request: Request, { params }: SiteContext) {
  return commitEdit(request, params, (site, { data }) => ({
    data,
    // Only called once the data fits the schema.
    messageFor: (schema, before) => commitMessage(schema, before, data as JsonObject),
  }));
}
