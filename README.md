<p align="center">
<a href="https://robertspring.ca"><img src="https://img.shields.io/badge/robertspring.ca-5B5BD6?style=for-the-badge&logo=firefoxbrowser&logoColor=white" alt="My website: robertspring.ca"></a>
<a href="https://buymeacoffee.com/r.spring"><img src="https://img.shields.io/badge/Buy_me_a_beer-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black" alt="Buy me a beer"></a>
<a href="https://ko-fi.com/rspring"><img src="https://img.shields.io/badge/Ko--fi-FF5E5B?style=for-the-badge&logo=kofi&logoColor=white" alt="Support me on Ko-fi"></a>
<a href="https://github.com/sponsors/r-spring"><img src="https://img.shields.io/badge/Sponsor_on_GitHub-EA4AAA?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub"></a>
<a href="https://github.com/r-spring/touchdesigner-mcp-server"><img src="https://img.shields.io/badge/Star_this_repo-24292F?style=for-the-badge&logo=github&logoColor=white" alt="Star this repo"></a>
</p>

<p align="center"><img src="docs/media/icon.svg" width="96" alt=""></p>

<h1 align="center">TouchDesigner MCP Server</h1>

<p align="center"><b>Tell your AI what you want to see. It builds the network in TouchDesigner while you watch.</b></p>

<p align="center">
<a href="https://github.com/r-spring/touchdesigner-mcp-server/releases/latest"><img src="https://img.shields.io/github/v/release/r-spring/touchdesigner-mcp-server" alt="Latest release"></a>
<a href="https://derivative.ca/download"><img src="https://img.shields.io/badge/TouchDesigner-2025.33550-7b5cf0" alt="TouchDesigner 2025.33550"></a>
<a href="docs/tools.md"><img src="https://img.shields.io/badge/MCP-39_tools-0078D4" alt="39 MCP tools"></a>
<a href="docs/tools.md#core-operator-tools"><img src="https://img.shields.io/badge/operators-669-3fb950" alt="669 operators"></a>
<a href="https://nodejs.org"><img src="https://img.shields.io/badge/Node.js-20%2B-5FA04E?logo=nodedotjs&logoColor=white" alt="Node.js 20 or newer"></a>
<a href="https://github.com/r-spring/touchdesigner-mcp-server/commits/main"><img src="https://img.shields.io/github/last-commit/r-spring/touchdesigner-mcp-server" alt="Last commit"></a>
<a href="LICENSE"><img src="https://img.shields.io/github/license/r-spring/touchdesigner-mcp-server" alt="MIT license"></a>
<a href="#no-telemetry"><img src="https://img.shields.io/badge/telemetry-none-2ea44f" alt="No telemetry"></a>
</p>

<p align="center"><b>Like it? Sponsor it. If people sponsor it, I'll work on it.</b></p>

![You ask for visuals that pulse with your microphone; the AI looks up the operators, builds a seven-operator network, checks it for errors and looks at the result](docs/media/hero.svg)

*An illustration of the built-in `audio-reactive` template. The operators, wires and the expression are the ones it really builds.*

## Why I made this

I wanted an AI tool that could develop visuals in TouchDesigner for me. I've been making some basic things in TD for a while, but it has one of the steepest learning curves of any creative software I've ever used. How nice would it be just to ask an LLM "Please make a 720p, animated in realtime, constantly evolving, reaction diffusion simulation in TouchDesigner" and then have it spit one out? Super duper nice is the answer in my opinion.

Like every project I undertake where I know very little, I thought it would be pretty straightforward! LOL! When I started I had no idea just how much time and tokens I would end up sinking into this one.

The big problem is that AI models learned TouchDesigner from old versions, so they make up operators and parameters that don't exist. This server gives them the real ones. And my ultimate dream, full integration directly into TouchDesigner itself, is in here now.

## What it does

**It knows TouchDesigner.** All of this comes from Derivative's own docs and is stored on your machine:

- **669 operators** in all seven families, with every documented parameter and the name you use for it in Python
- **209 Python classes** with their members, methods and code samples
- **32 workflow patterns, 14 tutorials** and a library of shaders and advanced techniques
- **What changed when**, from TouchDesigner 099 to 2025.33550, plus the 2026.20000 experimental builds

**It drives TouchDesigner.** With the bridge installed, your AI can create operators, set parameters, wire them up, write shaders, read the errors and *look at the picture* to see if it worked. It builds in its own sandbox, so the rest of your project stays as it is.

## Get started

You need [Node.js](https://nodejs.org) 20 or newer and an AI app that speaks MCP.

### 1. Put the bridge in TouchDesigner

Open the Textport (`Alt+T`), paste this line and press Enter:

```python
import urllib.request as u; exec(u.urlopen('https://raw.githubusercontent.com/r-spring/touchdesigner-mcp-server/main/td-bridge/bootstrap.py').read().decode())
```

It downloads [`bootstrap.py`](td-bridge/bootstrap.py) from this repo and runs it. It prints a line that starts with `TD_MCP_TOKEN =`. Copy the token, and keep it private: anyone who has it can control your TouchDesigner.

**Updating?** Paste the same line again. Your token and your networks stay.

*Only want the lookup tools? Skip this step and leave the token out of step 2.*

### 2. Add the server to your AI app

**Claude Code**

```bash
claude mcp add --env TD_MCP_TOKEN=paste-your-token --transport stdio td-mcp -- npx -y github:r-spring/touchdesigner-mcp-server
```

On Windows, write `cmd /c npx` instead of `npx`.

**Claude Desktop, Roo Code and most other apps**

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

In VS Code's own `.vscode/mcp.json`, the outer key is `servers` instead of `mcpServers`. The [setup guide](SETUP-INSTRUCTIONS.md) covers the rest.

### 3. Ask for something

> Check that TouchDesigner is connected, then build the audio-reactive template and show me the result.

> Make a slow, glowing feedback tunnel out of noise. Look at it, and keep tweaking until it doesn't look like garbage.

> What does the Delaunay POP do, and what should I plug into it?

If your AI starts guessing from memory, tell it to **use the td-mcp tools**.

## The tools

| | |
| --- | --- |
| **Look things up** | `get_operator` `search_operators` `list_operators` `compare_operators` `get_operator_examples` `get_operator_connections` |
| **Plan a network** | `suggest_workflow` `get_network_template` `get_glsl_pattern` `get_experimental_techniques` `search_experimental` |
| **Python and tutorials** | `get_python_api` `search_python_api` `list_python_classes` `get_tutorial` `list_tutorials` `search_tutorials` |
| **Versions** | `get_version_info` `list_versions` `get_experimental_build` `list_experimental_builds` |
| **Build live** | `td_create_operator` `td_set_parameter` `td_connect` `td_set_text` `td_set_resolution` `td_layout` `td_delete` `td_clear` |
| **Build a lot at once** | `td_build_template` `td_build_pattern` `td_build_glsl` |
| **See what happened** | `td_status` `td_list_network` `td_get_parameters` `td_get_errors` `td_render` `td_sample` |
| **Anything else** | `td_run_python` runs any Python, so it's off until you set `TD_MCP_ALLOW_PYTHON=1` |

Every option is in the [tool reference](docs/tools.md).

## No telemetry

The server sends nothing to me or anyone else. The documentation is in files on your disk, and the only thing it talks to is your own TouchDesigner. The bridge needs its token for every command. On TouchDesigner 2025.33070 or newer it only listens on your own computer; on older builds, block port 9981 in your firewall. More in the [bridge guide](td-bridge/README.md).

## How well does it work?

Looking things up works pretty darn well. Building live is newer. It was last run in a real TouchDesigner on build 2025.32820, where it built and rendered a feedback network from start to finish. The changes for 2025.33550 pass the automated tests, which run against a stand-in, not the real thing.

You can check it on your own setup. With TouchDesigner open and the bridge installed, run this in a terminal and paste your token when it asks:

```bash
npx -y github:r-spring/touchdesigner-mcp-server live-test
```

It builds every template, pattern and shader in a test COMP of its own, reports what works, and cleans up after itself.

## Please complain!

If something is broken or missing, [PLEASE COMPLAIN](https://github.com/r-spring/touchdesigner-mcp-server/issues)! Tell me what you asked for, what you got and which TouchDesigner build you're on. I'm just one guy with only so many tokens to burn, so if you want more of this, [buy me a beer](https://buymeacoffee.com/r.spring) or [sponsor me on GitHub](https://github.com/sponsors/r-spring) and I'll work on it.

<p align="center">
<a href="https://buymeacoffee.com/r.spring"><img src="https://img.shields.io/badge/Buy_me_a_beer-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black" alt="Buy me a beer"></a>
<a href="https://ko-fi.com/rspring"><img src="https://img.shields.io/badge/Ko--fi-FF5E5B?style=for-the-badge&logo=kofi&logoColor=white" alt="Support me on Ko-fi"></a>
<a href="https://github.com/sponsors/r-spring"><img src="https://img.shields.io/badge/Sponsor_on_GitHub-EA4AAA?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor on GitHub"></a>
<a href="https://github.com/r-spring/touchdesigner-mcp-server"><img src="https://img.shields.io/badge/Star_this_repo-24292F?style=for-the-badge&logo=github&logoColor=white" alt="Star this repo"></a>
</p>

---

[Setup guide](SETUP-INSTRUCTIONS.md) · [Tool reference](docs/tools.md) · [Bridge guide](td-bridge/README.md) · [Architecture](MCP-ARCHITECTURE.md) · [Changelog](CHANGELOG.md) · [MIT](LICENSE)

<sub>An independent project, not made by or affiliated with Derivative. TouchDesigner is Derivative's; the operator and Python docs come from [docs.derivative.ca](https://docs.derivative.ca).</sub>
