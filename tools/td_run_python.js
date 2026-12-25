/**
 * td_run_python — Execute arbitrary Python in a running TouchDesigner instance
 * via the td_mcp bridge's `run_python` command.
 *
 * SECURITY: this is ARBITRARY CODE EXECUTION inside TouchDesigner. It is OFF by
 * default: the owner has to set TD_MCP_ALLOW_PYTHON=1 in the MCP server's
 * environment. The model cannot turn it on from a tool call. Use the structured tools (td_build_template,
 * td_set_parameter, td_connect, ...) for normal work; reach for td_run_python
 * only when a task genuinely needs ad-hoc Python that the structured commands
 * cannot express.
 *
 * @module tools/td_run_python
 */

import { z } from "zod";
import { sendCommand, mcpResult, mcpText } from "./td-live/client.js";

// Tool schema — raw zod shape inputSchema (MCP SDK v1.x).
export const schema = {
  title: "TD Run Python (live, UNSAFE)",
  description:
    "Run ARBITRARY Python code inside a running TouchDesigner instance via the " +
    "td_mcp bridge. WARNING: this is arbitrary code execution with full access " +
    "to the TouchDesigner project and the host Python environment. It is DISABLED " +
    "BY DEFAULT and only runs when the user has set TD_MCP_ALLOW_PYTHON=1 in the " +
    "MCP server's environment; otherwise nothing is sent. Prefer the " +
    "structured live-control tools (td_build_template, td_set_parameter, " +
    "td_connect, td_list_network, ...) for normal operations and only use this " +
    "for ad-hoc Python that those cannot express. Assign to `result` to " +
    "return a value. Returns it plus any errors, warnings and scriptErrors from the bridge.",
  inputSchema: {
    code: z
      .string()
      .describe(
        "Python source to execute in TouchDesigner. Runs in the project's Python " +
        "context (op, ops, app and me are predefined). Set `result` to return a value."
      )
  }
};

// Tool handler. The bridge runs Python only for requests that carry allow_python,
// and this sends it only when the owner opted in through the environment.
export async function handler({ code } = {}) {
  if (!/^(1|true|yes|on)$/i.test(process.env.TD_MCP_ALLOW_PYTHON || "")) {
    return mcpText(
      "td_run_python is off. Only the user can turn it on: set TD_MCP_ALLOW_PYTHON=1 in this " +
      "MCP server's environment and restart it. It allows any Python code to run inside " +
      "TouchDesigner. The other td_* tools work without it."
    );
  }
  const res = await sendCommand("run_python", { code, allow_python: true });
  return mcpResult(res);
}
