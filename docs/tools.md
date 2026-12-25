# Tool reference

[Back to the README](../README.md)

## Available MCP Tools (39 Total)

21 knowledge tools serve documentation offline; 18 live-control tools drive a
running TouchDesigner through the [td-bridge](../td-bridge/README.md) component.

### Core Operator Tools

#### get_operator
Get comprehensive details about a specific TouchDesigner operator including all parameters, tips, and code examples.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `name` | string | Yes | Operator name (e.g., 'Noise CHOP', 'Movie File In TOP') |
| `show_examples` | boolean | No | Show code examples and usage |
| `show_tips` | boolean | No | Show tips and performance notes |
| `version` | string | No | Include compatibility block showing when the operator was added or changed for this TD version |

```
Example: "Get detailed information about the Noise CHOP operator"
Example: "Get the Engine COMP documentation for TD 2022"
```

#### search_operators
Search for operators using contextual analysis and relevance ranking.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | Yes | Search query |
| `category` | string | No | Filter by category (CHOP, DAT, SOP, TOP, MAT, COMP, POP) |
| `subcategory` | string | No | Filter by subcategory (e.g., 'Audio', 'Filters') |
| `type` | string | No | Search mode: 'fuzzy' (default), 'exact', or 'tag' |
| `version` | string | No | Filter to operators compatible with a specific TD version (e.g., '2022') |
| `parameter_search` | boolean | No | Search within parameter names and descriptions |
| `show_details` | boolean | No | Show detailed results with keywords |
| `limit` | number | No | Maximum results (default: 10, max: 50) |

```
Example: "Search for audio processing operators in the CHOP category"
Example: "Find operators added in TD 2022"
```

#### list_operators
List available TouchDesigner operators with optional category filtering.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `category` | string | No | Filter by operator category |

```
Example: "List all TOP operators"
```

#### compare_operators
Compare two operators side by side -- parameters, categories, shared/unique features.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `operator_a` | string | Yes | First operator name |
| `operator_b` | string | Yes | Second operator name |
| `compare_parameters` | boolean | No | Include parameter comparison (default: true) |

```
Example: "Compare Blur TOP with Luma Blur TOP"
```

#### get_operator_examples
Get Python code examples, expressions, and usage patterns for a specific operator.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `operator` | string | Yes | Operator name |
| `example_type` | string | No | Type: 'all', 'python', 'expressions', or 'usage' |

```
Example: "Get Python examples for Movie File In TOP"
```

#### suggest_workflow
Get workflow suggestions for what operators commonly follow the current operator.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `current_operator` | string | Yes | Current operator name |

```
Example: "What operators typically follow a Movie File In TOP?"
```

### Tutorial Tools

#### get_tutorial
Access detailed TouchDesigner tutorial content with full sections, code, and links.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `name` | string | Yes | Tutorial name |
| `include_content` | boolean | No | Include full content sections |
| `include_toc` | boolean | No | Include table of contents |
| `include_links` | boolean | No | Include related links |

```
Example: "Get the 'Write a GLSL TOP' tutorial"
```

#### list_tutorials
List all available TouchDesigner tutorials with optional filtering.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `search` | string | No | Search term to filter tutorials |
| `limit` | number | No | Maximum results |
| `show_details` | boolean | No | Show tutorial summaries and keywords |

```
Example: "List all available tutorials"
```

#### search_tutorials
Search through tutorial content by keyword, topic, or content.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | Yes | Search query |
| `search_content` | boolean | No | Search within section content (default: true) |
| `limit` | number | No | Maximum results (default: 10) |

```
Example: "Search tutorials for GLSL shader examples"
```

### Python API Tools

#### get_python_api
Get documentation for a TouchDesigner Python class including members and methods.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `class_name` | string | Yes | Python class name (e.g., 'CHOP', 'Channel', 'App') |
| `show_members` | boolean | No | Show class members/properties |
| `show_methods` | boolean | No | Show class methods |
| `show_inherited` | boolean | No | Show inherited members and methods |
| `version` | string | No | Annotate each method/member with its introduction version and exclude API added after this TD version |

```
Example: "Get Python documentation for the CHOP class"
Example: "Get Python API for the App class as of TD 2021"
```

#### search_python_api
Search across TouchDesigner Python classes, methods, and members.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | Yes | Search query |
| `search_in` | string | No | Where to search: 'all', 'classes', 'methods', 'members' |
| `category` | string | No | Filter by category |
| `version` | string | No | Filter classes, methods, and members to those available in the specified TD version |
| `limit` | number | No | Maximum results |

```
Example: "Search Python API for audio methods"
Example: "Find Python API methods available in TD 2020"
```

#### list_python_classes
List all available Python API classes grouped by category.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `category` | string | No | Filter by category (e.g., 'Operator', 'General') |
| `search` | string | No | Search term to filter classes |
| `show_details` | boolean | No | Show member/method counts |

```
Example: "List all Python API classes in the Operator category"
```

### Version System Tools

#### get_version_info
Get detailed information about a specific TouchDesigner stable release: which Python version
it bundles, new operators introduced, key features, Python API additions, and breaking changes.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `version` | string | Yes | TD version string (e.g., '2025', '2022', '2019', '099') |

```
Example: "What Python version does TouchDesigner 2025 use?"
Example: "What operators were added in TouchDesigner 2025?"
```

#### list_versions
List all supported TD versions (099, 2019, 2020, 2021, 2022, 2023, 2025) with a quick-reference
table showing the bundled Python version and support status for each release, plus the full
Python version timeline.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| *(none required)* | — | — | Returns all versions with highlights |

```
Example: "List all supported TouchDesigner versions"
Example: "Show the Python version timeline for TouchDesigner"
```

### Experimental Techniques Tools

#### get_experimental_techniques
Browse a curated library of advanced TouchDesigner techniques by category. Returns
descriptions, difficulty ratings, version requirements, operator chains, uniform tables,
and full working code snippets.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `category` | string | Yes | Technique category. Aliases accepted: 'glsl', 'gpu-compute', 'machine-learning', 'generative-systems', 'audio-visual', 'networking', 'python-advanced' |
| `technique_id` | string | No | ID of a specific technique within the category |

```
Example: "Show me GLSL raymarching techniques in TouchDesigner"
Example: "Get GPU compute techniques using numpy"
```

**Available Categories:**

| Category | Alias(es) | Techniques |
|----------|-----------|-----------|
| glsl | shader, raymarching, sdf | Raymarching, reaction-diffusion, feedback, procedural noise |
| gpu-compute | gpu, cuda | Script TOP numpy, CUDA, Shared Memory, GPU instancing |
| machine-learning | ml, ai | Engine COMP, ONNX, Stable Diffusion, MediaPipe, Body Track |
| generative-systems | generative, lsystem | L-systems, Game of Life, strange attractors, boids |
| audio-visual | audio, fft | FFT geometry, beat detection, granular synthesis, MIDI |
| networking | network, osc, ndi | OSC, WebSocket, NDI, TDAbleton, multi-machine |
| python-advanced | python, numpy, opencv | asyncio, tdu.Dependency, threading, numpy, OpenCV |

#### search_experimental
Full-text search across all 7 experimental technique categories. Results ranked by weighted
field scoring (name, tags, description, notes, code).

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | Yes | Search query |
| `category_filter` | string | No | Restrict search to one category |
| `show_code` | boolean | No | Include code snippets in results |
| `limit` | number | No | Maximum results (default: 10, max: 30) |

```
Example: "Search experimental techniques for reaction diffusion"
Example: "Find GPU instancing examples in the experimental library"
```

#### get_glsl_pattern
Retrieve a specific named GLSL pattern with complete, paste-ready shader code. Covers 10
named patterns across raymarching, reaction-diffusion, feedback, procedural noise, cellular
automata, and GPU particle simulation. Also provides three reusable GLSL utility libraries.
Use `pattern: "list"` to enumerate all available patterns.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `pattern` | string | Yes | Pattern name or 'list' to see all available patterns |
| `include_utilities` | boolean | No | Include GLSL utility library code (default: false) |

```
Example: "Get the raymarching GLSL pattern"
Example: "List all available GLSL patterns"
Example: "Get the reaction diffusion shader pattern"
```

### Core Enhancement Tools

#### get_operator_connections
Get a wiring guide for a specific operator: what operators typically connect upstream as
inputs and downstream as outputs, with exact port numbers, rationale, and workflow pattern
names. Covers 20+ common operators across all families.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `operator` | string | Yes | Operator name (with or without family suffix; case-insensitive) |

```
Example: "What connects to and from a Render TOP?"
Example: "Show me the typical connections for a Noise CHOP"
```

#### get_network_template
Return a complete, ready-to-use network template for a common TouchDesigner use case.
Each template includes an operator list, a port-level connection table, parameter settings,
and a ready-to-paste Python script that builds the network. Use `template: "list"` to see
all available templates.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `template` | string | Yes | Template name or 'list' to enumerate all templates |

**Available Templates:**

| Template | Description |
|----------|-------------|
| `video-player` | File-based video playback with level and output controls |
| `generative-art` | Noise-driven generative visual network |
| `audio-reactive` | Audio analysis feeding visual parameters |
| `data-visualization` | Table DAT driven chart and display network |
| `live-performance` | Multi-layer compositing setup for live use |

```
Example: "Give me a network template for audio-reactive visuals"
Example: "List all available network templates"
```

### Experimental Build Tools

TouchDesigner ships two parallel release tracks: stable releases (the official line went
099 → 2019 → 2020 → 2021 → 2022 → 2023 → 2025; there was never an official TD 2024) and
experimental/beta build series with unreleased features. These tools give you full access
to the experimental track.

#### get_experimental_build
Get detailed information about a specific experimental TD build series or the latest experimental series.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `series_id` | string | No | Experimental series ID (e.g. '2026.20000'). Omit for the latest experimental series. |
| `show_features` | boolean | No | Include new features list (default: true) |
| `show_breaking_changes` | boolean | No | Include breaking changes vs stable (default: true) |
| `show_python_api` | boolean | No | Include Python API additions (default: true) |
| `show_operators` | boolean | No | Include experimental operators (default: true) |

```
Example: "What new features are in the latest experimental TouchDesigner build?"
Example: "Get breaking changes for experimental series 2026.20000"
```

#### list_experimental_builds
List recent experimental TD build series grouped by feature area (rendering, Python API, operators, UI, networking).

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `feature_area` | string | No | Filter by area: 'rendering', 'Python API', 'operators', 'UI', 'networking' |
| `stability_status` | string | No | 'experimental' (active) or 'graduated' (became stable) |
| `show_feature_flags` | boolean | No | Include feature flag tables (default: false) |
| `show_operators` | boolean | No | Include experimental operator lists (default: true) |
| `show_breaking_changes` | boolean | No | Include breaking change summaries (default: false) |

```
Example: "List experimental TD builds with rendering changes"
Example: "Which experimental build series introduced POPs?"
```

**Tracked Experimental Series:**

| Series ID | Year | Status | Headline Feature |
|-----------|------|--------|-----------------|
| 2026.20000 | 2026 | **Active experimental** (build 2026.20987) | Python 3.14.3 free-threading, sRGB Linear default, better POP instancing |
| 2025.30000 | 2025 | Graduated (TD 2025) | POPs (Point Operators) flagship family, Python 3.11.10 |
| 2021.30000 | 2021 | Graduated (TD 2022) | Vulkan becomes sole graphics API (OpenGL retired), Python 3.9.5 |

All series are sourced from the live Derivative release notes (provenance recorded in
`wiki/data/versions/experimental-builds.json`). The 2025.30000 series led into the official
2025 release; the 2021 experimental build first moved TouchDesigner to Vulkan, which became
the default in the 2022 release.

### Live-Control Tools (18 Total)

These tools drive a **running TouchDesigner instance** — the assistant can build
operator networks, set parameters, wire connections, and *see* the rendered
output. They require the user-installed bridge component: follow
[td-bridge/README.md](../td-bridge/README.md) (paste `bootstrap.py` into TD's
textport once), then set the environment variables it prints:

| Variable | Default | Meaning |
|----------|---------|---------|
| `TD_MCP_TOKEN` | *(required)* | Shared secret minted by the bridge at startup |
| `TD_MCP_HOST` | `127.0.0.1` | Bridge host |
| `TD_MCP_PORT` | `9981` | Bridge port |
| `TD_MCP_TIMEOUT_MS` | `8000` | Per-request timeout (renders default to 20000) |
| `TD_MCP_ALLOW_PYTHON` | off | Set to `1` to let `td_run_python` run any Python code inside TouchDesigner |

All mutations are confined to the `/td_mcp/sandbox` COMP unless explicitly
overridden. On TouchDesigner 2025.33070 or newer the bridge listens on `127.0.0.1`
only; older builds have no such setting and listen on every interface, so block the
port at your firewall there. Last verified in-app against TouchDesigner **2025.32820**.

| Tool | Purpose |
|------|---------|
| `td_status` | Liveness / version probe of the bridge |
| `td_create_operator` | Create an operator (documented `COMP.create`) |
| `td_set_parameter` | Set value / expression / pulse; labels + menu labels accepted |
| `td_get_parameters` | Read names, labels, values, expressions, valid menu tokens |
| `td_set_text` | Set DAT contents (Python, tables, GLSL) via `DAT.text` |
| `td_connect` | Wire outputs to inputs (port-level). Operators of different families cannot be wired, so it sets the parameter that refers to the source instead |
| `td_delete` / `td_clear` | Remove one operator / all children of a COMP |
| `td_list_network` | Enumerate operators + wiring under a COMP |
| `td_get_errors` | Read errors / warnings / script errors |
| `td_layout` | Tidy node positions into a grid |
| `td_set_resolution` | Set a TOP's output resolution |
| `td_render` | Render a TOP frame and return the image to the assistant |
| `td_sample` | Read a single TOP pixel or CHOP channel value |
| `td_build_template` | Compile a named multi-branch network template |
| `td_build_pattern` | Build one of the 32 workflow patterns from patterns.json |
| `td_build_glsl` | Build a GLSL technique (shader DAT + GLSL TOP + uniforms) |
| `td_run_python` | Free-form Python (off unless `TD_MCP_ALLOW_PYTHON=1`) |

## Operator Categories

| Category | Count | Description |
|----------|-------|-------------|
| **CHOP** | 171 | Channel Operators - Audio, control signals, and data streams |
| **TOP** | 148 | Texture Operators - 2D image and video processing |
| **SOP** | 113 | Surface Operators - 3D geometry creation and manipulation |
| **POP** | 106 | Point Operators - Point/particle geometry (new in TD 2025) |
| **DAT** | 75 | Data Operators - Text, tables, and data handling |
| **COMP** | 43 | Component Operators - UI elements and containers |
| **MAT** | 13 | Material Operators - 3D rendering materials and shaders |
| **Total** | **669** | All seven operator families |

## Available Tutorials

### Core Tutorials
- **Anatomy of a CHOP** - Understanding channel operator internals
- **Build a List COMP** - Create dynamic UI lists
- **Introduction to Python Tutorial** - Essential guide for TouchDesigner Python scripting

### Advanced Development
- **Write a GLSL TOP** - Create custom GPU-accelerated image effects
- **Write a GLSL Material** - Custom GLSL materials for rendering
- **Write a C++ CHOP** - Develop native audio/data processing operators
- **Write a C++ TOP** - Build custom texture operators in C++
- **Write a C++ Plugin** - Advanced C++ integration for TouchDesigner plugins
- **Write a CUDA DLL** - GPU programming with CUDA for TouchDesigner

### Inter-Process Communication
- **Write a Shared Memory CHOP** - Inter-process data communication
- **Write a Shared Memory TOP** - Share textures between processes

### Video & Integration
- **Video Streaming User Guide** - Complete guide for video streaming workflows
- **TouchDesigner Video Server Specification Guide** - Professional video server setup
- **TDBitwig User Guide** - Integration with Bitwig Studio DAW

## Python API Documentation

The server includes documentation for **209 Python API classes** with **1,107 members and 690 methods** covering:

- Core operator classes (CHOP, TOP, SOP, DAT, MAT, COMP)
- Utility classes (Channel, Cell, Page, etc.)
- System classes (App, Project, Monitor, etc.)
- UI classes (Panel, Widget, etc.)
- Advanced features (WebRTC, NDI, MIDI, OSC, etc.)

## Architecture

The TD-MCP server is built with:
- **Pure MCP Implementation** - Clean stdio-based server following MCP standards
- **Direct Search Algorithm** - Fast, reliable search without external index dependencies
- **OperatorDataManager** - Centralized data management with 669 operators loaded into memory
- **Local Data Processing** - All operator data is processed and served locally
- **Modular Tool System** - Each of the 39 MCP tools is independently maintained
- **Dual Release Track Support** - Stable releases (099–2025) and experimental build series both fully documented

## Project Structure

```
td-mcp/
├── index.js                         # Main MCP server entry point (39 tools)
├── tools/                           # MCP tool implementations (39 tools)
│   ├── get_operator.js              # Full operator documentation
│   ├── search_operators.js          # Operator search with ranking
│   ├── suggest_workflow.js          # Workflow chain suggestions
│   ├── list_operators.js            # List/filter operators
│   ├── get_tutorial.js              # Tutorial content access
│   ├── list_tutorials.js            # Tutorial listing
│   ├── search_tutorials.js          # Tutorial content search
│   ├── get_python_api.js            # Python class documentation
│   ├── search_python_api.js         # Python API search
│   ├── list_python_classes.js       # Python class browsing
│   ├── get_operator_examples.js     # Code examples per operator
│   ├── compare_operators.js         # Side-by-side comparison
│   ├── get_version_info.js          # Stable version details
│   ├── list_versions.js             # All stable versions
│   ├── get_experimental_techniques.js # Advanced technique library
│   ├── search_experimental.js       # Search techniques
│   ├── get_glsl_pattern.js          # Named GLSL shader patterns
│   ├── get_operator_connections.js  # Operator wiring guide
│   ├── get_network_template.js      # Full network templates
│   ├── get_experimental_build.js    # Experimental build series details
│   └── list_experimental_builds.js  # List experimental series by area
├── wiki/                            # Documentation system
│   ├── data/
│   │   ├── processed/               # 669 operator JSON files
│   │   ├── tutorials/               # 14 tutorial JSON files
│   │   ├── python-api/              # 209 Python class JSON files
│   │   ├── experimental/            # 7 advanced technique JSON files
│   │   └── versions/               # Version compatibility data
│   │       ├── version-manifest.json
│   │       ├── operator-compatibility.json
│   │       ├── python-api-compatibility.json
│   │       ├── release-highlights.json
│   │       └── experimental-builds.json  # Experimental track data
│   ├── utils/
│   │   └── version-filter.js        # Version utilities + experimental support
│   ├── operator-data-manager.js     # Core documentation engine
│   └── operator-data-python-api.js  # Python API data manager
├── data/
│   └── patterns.json                # 32 workflow patterns + transitions
├── scripts/                         # Data maintenance scripts
│   ├── validate.js                  # Every check: data, tool output, docs
│   ├── rescrape-operators.js        # Refresh operators from the docs
│   ├── build-maps.js                # Rebuild create tokens + parameter names
│   └── scrape-python-class.js       # Refresh Python classes from the docs
└── package.json
```

## Troubleshooting

### Server won't start
- Ensure Node.js 20.0+ is installed: `node --version`
- See the [setup guide](../SETUP-INSTRUCTIONS.md)

### Search returns no results
- Try broader search terms
- Remove category filters
- Enable `parameter_search` to search within parameter names
- Check spelling of operator names

### Operator not found
- Use the full operator name including family: `Noise CHOP` not just `Noise`
- Use `search_operators` first to find the exact name
- Use `list_operators` with a category filter to browse available operators

### LLM not using the MCP tools
- Explicitly mention TouchDesigner in your prompt
- Ask the LLM to "use the td-mcp tools" to look up operator information
- Remind the LLM to check parameters with `get_operator` before generating code

## Development

To contribute or modify the server:

```bash
# Clone the repository
git clone https://github.com/r-spring/touchdesigner-mcp-server.git

# Install dependencies
cd touchdesigner-mcp-server
npm install

# Run the server locally
node index.js

# Validate syntax
node --check index.js

# Run every check (data, tool output, docs counts)
node scripts/validate.js

# Pick up a new TouchDesigner release from docs.derivative.ca (pass the date)
node scripts/rescrape-operators.js 2026-12-25T00:00:00.000Z
node scripts/build-maps.js 2026-12-25T00:00:00.000Z
node scripts/scrape-python-class.js --refresh 2026-12-25T00:00:00.000Z
```

### Adding a New Tool

1. Create a new file in `tools/` following the existing pattern (export `schema` and `handler`)
2. Import and register the tool in `index.js`
3. Document the tool here, and add it to the table in the README

### Adding Operator Data

Operator data lives in `wiki/data/processed/` as JSON files. Each file follows the schema with fields: `id`, `name`, `displayName`, `category`, `subcategory`, `description`, `parameters`, `tips`, `warnings`, `pythonExamples`, `codeExamples`, and `version`.

