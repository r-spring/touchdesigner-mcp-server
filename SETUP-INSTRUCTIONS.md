# TD-MCP Setup Instructions

This guide covers installing and configuring the TouchDesigner MCP Server (v3.1.0) for use with
VS Code/Codium and Claude Desktop. Read the [README](README.md) for an overview and the
[tool reference](docs/tools.md) for every option.

## Requirements

- Node.js 20.0 or higher - download from [nodejs.org](https://nodejs.org)
- npm (bundled with Node.js)
- An MCP-compatible client:
  - VS Code or VS Codium with an MCP extension (Roo Code, Claude Dev, etc.), **or**
  - Claude Desktop (macOS or Windows)

## Installation

The server installs straight from GitHub. (The npm package `@bottobot/td-mcp` is an old
version, 2.8.0, without the live-control tools.) Options A and B also need
[Git](https://git-scm.com).

### Option A: npx (recommended)

Nothing to install. Use the npx configuration shown below; npx downloads the server the
first time your AI app starts it.

### Option B: Global install

```bash
npm install -g github:r-spring/touchdesigner-mcp-server
```

After installation, `td-mcp` is available as a command on your PATH. Run the same command
again to update.

### Option C: Run from source

```bash
git clone https://github.com/r-spring/touchdesigner-mcp-server.git
cd touchdesigner-mcp-server
npm install
```

Use `node /absolute/path/to/touchdesigner-mcp-server/index.js` in place of `td-mcp`
in all configuration examples below.

## Configure Your MCP Client

### Claude Desktop

The configuration file location depends on your operating system:

| Platform | Path |
|----------|------|
| macOS    | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| Windows  | `%APPDATA%\Claude\claude_desktop_config.json` |

Add the server entry inside the `"mcpServers"` object:

**Global install:**
```json
{
  "mcpServers": {
    "td-mcp": {
      "command": "td-mcp"
    }
  }
}
```

**npx (no install):**
```json
{
  "mcpServers": {
    "td-mcp": {
      "command": "npx",
      "args": ["-y", "github:r-spring/touchdesigner-mcp-server"],
      "env": { "TD_MCP_TOKEN": "paste-your-token" }
    }
  }
}
```

`TD_MCP_TOKEN` is only needed to control a running TouchDesigner; see
[Connect TouchDesigner](#connect-touchdesigner). Restart Claude Desktop after saving the file.

### Claude Code

```bash
claude mcp add --env TD_MCP_TOKEN=paste-your-token --transport stdio td-mcp -- npx -y github:r-spring/touchdesigner-mcp-server
```

On Windows (not WSL), write `cmd /c npx` instead of `npx`.

### VS Code / Codium with MCP Extensions

VS Code itself reads `.vscode/mcp.json`:

```json
{
  "servers": {
    "td-mcp": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "github:r-spring/touchdesigner-mcp-server"],
      "env": { "TD_MCP_TOKEN": "paste-your-token" }
    }
  }
}
```

Extensions such as Roo Code have their own MCP settings file and use the `mcpServers` form
shown for Claude Desktop.

Reload the VS Code window after changing MCP settings.

### Any MCP-compatible client

The server uses the MCP stdio transport. Point your client at the `td-mcp` binary
(global install) or `npx -y github:r-spring/touchdesigner-mcp-server`. The server does **not** open a
network port: it talks to your client over stdin/stdout, and to TouchDesigner by calling the
bridge.

## Connect TouchDesigner

The 18 `td_*` tools need the bridge running inside TouchDesigner. In TouchDesigner, open the
Textport (`Alt+T`), paste this line and press Enter:

```python
import urllib.request as u; exec(u.urlopen('https://raw.githubusercontent.com/r-spring/touchdesigner-mcp-server/main/td-bridge/bootstrap.py').read().decode())
```

Copy the token it prints into `TD_MCP_TOKEN` in the configuration above, restart your AI app,
and ask it to run `td_status`. Paste the same line again whenever you want to update the
bridge; it keeps your token. Details and security notes are in the
[bridge guide](td-bridge/README.md).

## Verify the Installation

### Test server startup

```bash
td-mcp
```

You should see output similar to:

```
TD-MCP v3.1.0 Server Starting...
================================
TouchDesigner MCP Server for VS Code/Codium

[Server] Initializing operator data manager...
[Server] Initialization took 843ms (0.84s)
[Patterns] Loaded 32 workflow patterns

[Server] TD MCP v3.1.0 initialized successfully
[Server] Ready with 669 operators, 14 tutorials, and 209 Python classes
[Server] All 39 tools registered (21 knowledge + 18 live-control)
```

This diagnostic output is written to **stderr**, so it never corrupts the JSON-RPC stream on
stdout. Press Ctrl+C to stop. When launched by your MCP client, this output goes to the
client's log, not your terminal.

### Test from your AI assistant

Try one of these prompts:
- "List all available TouchDesigner tutorials"
- "Get the documentation for the Noise CHOP operator"
- "Search for audio analysis operators"
- "Compare Blur TOP with Luma Blur TOP"
- "What operators were added in TouchDesigner 2022?"
- "Show me a network template for an audio-reactive visualization"
- "What new features are in the latest experimental TouchDesigner build?"

## Available Tools (39 Total)

### Live-Control Tools

The 18 `td_*` tools are listed in the [tool reference](docs/tools.md#live-control-tools-18-total).

### Operator Tools

| Tool                       | Description                                              |
|----------------------------|----------------------------------------------------------|
| `get_operator`             | Full documentation for a specific operator               |
| `search_operators`         | Search operators with ranking and filtering              |
| `list_operators`           | List operators by category                               |
| `compare_operators`        | Side-by-side operator comparison                         |
| `get_operator_examples`    | Python code examples per operator                        |
| `suggest_workflow`         | Related operator suggestions with port wiring            |
| `get_operator_connections` | Upstream and downstream wiring guide for an operator     |
| `get_network_template`     | Complete network templates with Python scripts           |

### Tutorial Tools

| Tool               | Description                            |
|--------------------|----------------------------------------|
| `get_tutorial`     | Full tutorial content                  |
| `list_tutorials`   | Browse all tutorials                   |
| `search_tutorials` | Search tutorial content                |

### Python API Tools

| Tool                   | Description                            |
|------------------------|----------------------------------------|
| `get_python_api`       | Python class documentation             |
| `search_python_api`    | Search Python API                      |
| `list_python_classes`  | Browse Python API classes by category  |

### Version System Tools

| Tool               | Description                                                |
|--------------------|------------------------------------------------------------|
| `get_version_info` | Python version, new operators, and highlights for a TD release |
| `list_versions`    | All supported TD versions (099 through 2025) with highlights   |

### Experimental Techniques Tools

| Tool                          | Description                                            |
|-------------------------------|--------------------------------------------------------|
| `get_experimental_techniques` | Advanced technique library by category with code       |
| `search_experimental`         | Full-text search across all technique categories       |
| `get_glsl_pattern`            | Named GLSL shader patterns, paste-ready                |

### Experimental Build Tools

| Tool                       | Description                                                   |
|----------------------------|---------------------------------------------------------------|
| `get_experimental_build`   | Details for a specific experimental TD build series           |
| `list_experimental_builds` | List experimental series grouped by feature area              |

See the [tool reference](docs/tools.md) for full parameter documentation for each tool.

## Upgrading from Earlier Versions

### From v3.0.0

Nothing to change in your configuration if you run the server from GitHub or a clone. If you
installed a bridge before, paste the line from [Connect TouchDesigner](#connect-touchdesigner)
again to update it. If your configuration still names an npm package, change it to
`github:r-spring/touchdesigner-mcp-server`.

### From v2.8.0

No breaking changes to tool names, parameters, or responses. v3.0.0 is a modernization
release: the operator catalog grows to 661 (with the previously missing POP family members),
Python classes are expanded to 214 (deduplicated from 68), version data is rewritten from live Derivative sources,
and several boot/packaging bugs are fixed (published-package crash, "Ready with 0 operators",
stdout/JSON-RPC corruption). Node.js 20.0+ is now required. Restart your MCP client after
upgrading.

### From v2.7.0 or earlier

No breaking changes to tool names or parameters. Optional version-aware parameters added in
v2.8.0 (`version` on `search_operators`, `get_operator`, `suggest_workflow`,
`search_python_api`, and `get_python_api`) remain additive. Restart your MCP client after
upgrading.

## Troubleshooting

### Server won't start
- Verify Node.js version: `node --version` must show 20.0.0 or higher
- Run `npm install` if running from source
- Check that `wiki/data/` contains JSON files

### MCP client can't connect
- Verify your MCP configuration JSON is valid (no trailing commas)
- Reload VS Code window after configuration changes
- Check the Output panel for MCP-related error messages
- Confirm `td-mcp` is on your PATH: `which td-mcp` (or `where td-mcp` on Windows)

### Search returns no results
- Try simpler, shorter search terms
- Remove category filters
- Enable `parameter_search: true`

### Startup says "limited functionality"
- Check preceding log lines for the specific error
- Common causes: corrupted JSON in `wiki/data/`, Node.js below v18

### Python API tool returns no results
- Class names are case-sensitive: use `CHOP`, `TOP`, `SOP`, not lowercase
- Use `list_python_classes` first to see exact available class names

### get_experimental_build returns an error
- Use `list_experimental_builds` first to see valid series IDs
- Valid series IDs follow the format `YYYY.NNNNN` (e.g., `2026.20000`)
- Omit the `series_id` parameter to get the latest experimental series

## How the Server Works

This is a pure MCP stdio server. Your MCP client:

1. Spawns `td-mcp` as a child process
2. Sends JSON-RPC messages over stdin
3. Reads responses from stdout
4. The process stays alive for the session
5. When the session ends, the client terminates the process

The server reads all documentation from local JSON files bundled with the package.
The lookup tools make no network requests and work without TouchDesigner. The `td_*` tools
connect only to the bridge in your own TouchDesigner.

## Support

- [GitHub Issues](https://github.com/r-spring/touchdesigner-mcp-server/issues)
- [TouchDesigner Docs](https://docs.derivative.ca)
