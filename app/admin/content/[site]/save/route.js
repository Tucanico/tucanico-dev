import { commitEdit } from "../../edit";
import { commitMessage } from "../../message";

export function POST(request, { params }) {
  return commitEdit(request, params, (site, { data }) => ({
    data,
    messageFor: (schema, before) => commitMessage(schema, before, data),
  }));
}
