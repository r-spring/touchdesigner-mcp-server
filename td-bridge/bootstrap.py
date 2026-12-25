"""
td_mcp bridge — one-time bootstrap.

Run it in TouchDesigner's Textport (Alt+T) by pasting this one line:

    import urllib.request as u; exec(u.urlopen('https://raw.githubusercontent.com/r-spring/touchdesigner-mcp-server/main/td-bridge/bootstrap.py').read().decode())

or paste this whole file. Running it again updates an existing bridge in place and
keeps its token and sandbox. It constructs, using ONLY documented TD APIs:

    /td_mcp                     Base COMP   (the bridge container)
      ├─ router      Text DAT   (holds router.py — the Web Server callbacks)
      ├─ webserver   Web Server DAT  (port 9981, active, callbacks -> router)
      ├─ tokengen    Execute DAT     (mints + stores the auth token at start)
      └─ token       Text DAT   (private store for the minted token)
    /td_mcp/sandbox             Base COMP   (where all live-control edits land)

After running, the token is printed to the Textport. Copy it and set it as the
TD_MCP_TOKEN environment variable for the MCP server (see td-bridge/README.md).

Documented APIs used (see also router.py for the per-call doc citations):
  * root.create(baseCOMP, name)                       — COMP_Class.create
  * COMP.create(textDAT / webserverDAT / executeDAT, name) — COMP_Class.create
  * op.par.<name>.val = ...                            — Par_Class
  * DAT.text = ...                                     — DAT_Class
  * op.nodeX / op.nodeY                                — OP_Class
"""

# ---------------------------------------------------------------------------
# 0) Where router.py comes from: this file if it can be read, else the copy on
#    GitHub. To use your own checkout (or to work offline), set ROUTER_PY_PATH to
#    its absolute path.
# ---------------------------------------------------------------------------
ROUTER_PY_PATH = 'router.py'   # e.g. 'C:/dev/touchdesigner-mcp-server/td-bridge/router.py'
ROUTER_URL = ('https://raw.githubusercontent.com/r-spring/touchdesigner-mcp-server/'
              'main/td-bridge/router.py')

BRIDGE_PATH = '/td_mcp'
SANDBOX_PATH = '/td_mcp/sandbox'
WEB_PORT = 9981
# Address the bridge listens on (builds 2025.33070+). '127.0.0.1' = this machine
# only. To drive TouchDesigner from another computer, put that network card's IP
# here (or on the Web Server DAT's 'Local Address' parameter) and keep the token.
LOCAL_ADDRESS = '127.0.0.1'


def _is_router(src):
    return 'def onHTTPRequest(' in src and '_COMMANDS' in src


def _read_router_source(current=''):
    """
    Return (source, where it came from). Tries the local file, then GitHub. If
    neither works, a router that is already installed is kept as it is, so a
    failed update never breaks a working bridge.
    """
    problems = []
    try:
        with open(ROUTER_PY_PATH, 'r', encoding='utf-8') as fh:
            src = fh.read()
        if _is_router(src):
            return src, ROUTER_PY_PATH
        problems.append('%s is not the bridge router' % ROUTER_PY_PATH)
    except Exception as e:
        problems.append(str(e))
    try:
        import urllib.request
        with urllib.request.urlopen(ROUTER_URL, timeout=15) as res:
            src = res.read().decode('utf-8')
        if _is_router(src):
            return src, 'GitHub'
        problems.append('unexpected reply from GitHub')
    except Exception as e:
        problems.append('download failed: %s' % e)
    if _is_router(current):
        return current, 'NOT UPDATED, kept the installed copy (%s)' % '; '.join(problems)
    return ("# TODO: paste the contents of td-bridge/router.py here.\n"
            "def onHTTPRequest(dat, request, response):\n"
            "    response['statusCode'] = 503\n"
            "    response['statusReason'] = 'Router not installed'\n"
            "    response['data'] = 'paste router.py into this DAT'\n"
            "    return response\n"), 'MISSING, paste router.py into /td_mcp/router (%s)' % '; '.join(problems)


def build():
    # -- Bridge Base COMP at /td_mcp ----------------------------------------
    # op('/') is the documented root component. create(Type, name) — COMP_Class.
    root_comp = op('/')
    bridge = op(BRIDGE_PATH)
    if bridge is None:
        bridge = root_comp.create(baseCOMP, 'td_mcp')   # COMP_Class.create
    bridge.nodeX, bridge.nodeY = 0, 0                    # OP_Class members

    # -- Sandbox Base COMP at /td_mcp/sandbox -------------------------------
    sandbox = op(SANDBOX_PATH)
    if sandbox is None:
        sandbox = bridge.create(baseCOMP, 'sandbox')    # COMP_Class.create
    sandbox.nodeX, sandbox.nodeY = 0, -200

    # -- router Text DAT (the Web Server callbacks) -------------------------
    router = bridge.op('router')
    if router is None:
        router = bridge.create(textDAT, 'router')       # COMP_Class.create
    source, source_from = _read_router_source(str(router.text or ''))
    router.text = source                                # DAT_Class.text
    router.nodeX, router.nodeY = 0, 0

    # -- token Text DAT (private store) -------------------------------------
    token_dat = bridge.op('token')
    if token_dat is None:
        token_dat = bridge.create(textDAT, 'token')     # COMP_Class.create
    token_dat.nodeX, token_dat.nodeY = 200, -100
    # Keep it out of the way: it just holds the secret string.

    # -- tokengen Execute DAT (mints token at start) ------------------------
    tokengen = bridge.op('tokengen')
    if tokengen is None:
        tokengen = bridge.create(executeDAT, 'tokengen')  # COMP_Class.create
    tokengen.nodeX, tokengen.nodeY = 200, 0
    # Turn on the Start trigger so onStart() fires when the project loads /
    # when this DAT is created. Execute DAT par names (VERIFY): 'start'.
    try:
        tokengen.par.start = 1                          # Par_Class (VERIFY 'start')
    except Exception:
        pass
    # The Execute DAT body: mint a random token with secrets.token_hex and
    # store it in the private 'token' Text DAT, then print it. Uses only the
    # standard library + documented DAT.text assignment.
    tokengen.text = (
        "import secrets\n"
        "\n"
        "def onStart():\n"
        "    comp = me.parent()                # bridge Base COMP (OP_Class)\n"
        "    tok = comp.op('token')\n"
        "    if tok is not None and not str(tok.text).strip():\n"
        "        tok.text = secrets.token_hex(32)   # DAT_Class.text\n"
        "    if tok is not None:\n"
        "        print('[td_mcp] TD_MCP_TOKEN =', str(tok.text).strip())\n"
        "    return\n"
        "\n"
        "# Stubs so the Execute DAT does not error on missing callbacks.\n"
        "def onCreate():\n"
        "    onStart()\n"
        "    return\n"
        "def onExit():\n"
        "    return\n"
    )

    # Mint the token immediately for this session if empty (so the user does
    # not have to reload). secrets.token_hex — stdlib.
    import secrets
    if not str(token_dat.text).strip():
        token_dat.text = secrets.token_hex(32)          # DAT_Class.text

    # -- webserver Web Server DAT -------------------------------------------
    web = bridge.op('webserver')
    if web is None:
        web = bridge.create(webserverDAT, 'webserver')  # COMP_Class.create
    web.nodeX, web.nodeY = 400, 0
    # Web Server DAT parameter machine-names, VERIFIED IN-APP against build
    # 2025.32820: pageindex active restart port callbacks secure privatekey
    # certificate password verifyclient minprotocol language extension customext
    # wordwrap.
    #   port      — connection port
    #   callbacks — DAT holding the callbacks (op reference / path)
    #   active    — start/stop the server
    #   secure    — TLS on/off (left default = off)
    #   localaddress — IP address to listen on; blank means every interface.
    # 'localaddress' was added in build 2025.33070 (release notes) and does not
    # exist on 2025.32820, so it is set only when present. On older builds the
    # server listens on all interfaces, and localhost-only protection relies on
    # the token + the Origin/Referer CSRF guard in router.py + the OS firewall.
    # See the security model in td-bridge/README.md.
    local_only = getattr(web.par, 'localaddress', None)
    if local_only is not None:
        if not str(local_only.eval()).strip():          # keep a user's own choice on rebuild
            local_only.val = LOCAL_ADDRESS
    web.par.port = WEB_PORT                             # Par_Class
    try:
        # callbacks par takes a DAT reference / path. Assign the router DAT.
        web.par.callbacks = router                      # Par_Class (VERIFY: op vs path)
    except Exception:
        web.par.callbacks = router.path
    web.par.active = 1                                  # Par_Class — start server

    print('=' * 64)
    print('[td_mcp] Bridge built.')
    print('[td_mcp]   bridge   :', bridge.path)
    print('[td_mcp]   sandbox  :', sandbox.path)
    print('[td_mcp]   router   :', source_from)
    print('[td_mcp]   web server: port', WEB_PORT, '(active =', web.par.active.eval(), ')')
    if local_only is not None:
        print('[td_mcp]   listening on:', local_only.eval())
    else:
        print('[td_mcp]   listening on: ALL interfaces (this build has no Local Address')
        print('[td_mcp]                 parameter; 2025.33070 or newer binds to localhost)')
    print('[td_mcp]')
    print('[td_mcp] SET THIS ENV VAR FOR THE MCP SERVER:')
    print('[td_mcp]   TD_MCP_TOKEN =', str(token_dat.text).strip())
    print('[td_mcp]   TD_MCP_HOST  = 127.0.0.1   (default)')
    print('[td_mcp]   TD_MCP_PORT  =', WEB_PORT, '  (default)')
    print('=' * 64)
    return bridge


# Run on paste-into-Textport.
build()
