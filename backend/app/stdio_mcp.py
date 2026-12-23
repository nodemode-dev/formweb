"""MCP on standard input and output: the running FormWeb does the work, and the lists are answered here when it is closed."""
import asyncio
import json
import os
import sys
import time
import urllib.error
import urllib.request
from urllib.parse import urlparse

from mcp import types
from mcp.server.lowlevel import Server
from mcp.server.stdio import stdio_server

from . import mcp_server, runtime
from .config import AUTH_TOKEN, DATA_DIR, PORT, VERSION
from .mcp_domains import INSTRUCTIONS

CALL_LIMIT = 130
OPEN_LIMIT = 60
LOOK_LIMIT = 2
CLOSED = 'FormWeb is not open, and this needs its window. Open FormWeb (or run ./formweb serve) and turn on Agents, then try again.'


class Refused(Exception):
    def __init__(self, status, detail):
        super().__init__(detail)
        self.status = status


def endpoint() -> str:
    own = os.getenv('FORMWEB_MCP_URL')
    if not own:
        return f'http://127.0.0.1:{runtime.read_port(DATA_DIR) or PORT}/mcp'
    parsed = urlparse(own)
    if parsed.scheme != 'http' or parsed.hostname not in ('127.0.0.1', 'localhost', '::1') or parsed.username or parsed.password or parsed.path != '/mcp' or parsed.query or parsed.fragment:
        raise ValueError('FORMWEB_MCP_URL must point to a loopback http://host:port/mcp endpoint.')
    return own


def _open(request, limit):
    return urllib.request.build_opener(urllib.request.ProxyHandler({})).open(request, timeout=limit)


def running() -> bool:
    try:
        with _open(endpoint().removesuffix('/mcp') + '/api/health', LOOK_LIMIT) as answer:
            return json.loads(answer.read()).get('app') == 'formweb'
    except (OSError, ValueError, AttributeError):
        return False


def ask(method, params, agent=''):
    headers = {'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-11-25'}
    if AUTH_TOKEN:
        headers['Authorization'] = 'Bearer ' + AUTH_TOKEN
    if agent.isprintable() and agent.isascii() and agent:
        headers[mcp_server.CLIENT_HEADER] = agent[:60]
    body = json.dumps({'jsonrpc': '2.0', 'id': 1, 'method': method, 'params': params}).encode()
    try:
        with _open(urllib.request.Request(endpoint(), data=body, headers=headers, method='POST'), CALL_LIMIT) as answer:
            reply = json.loads(answer.read())
    except urllib.error.HTTPError as error:
        try:
            detail = json.loads(error.read()).get('detail') or error.reason
        except (ValueError, AttributeError):
            detail = error.reason
        raise Refused(error.code, str(detail)) from None
    if 'error' in reply:
        raise Refused(400, reply['error'].get('message', 'the call failed'))
    return reply['result']


def bring_up(open_app) -> bool:
    if open_app is None or os.environ.get('FORMAI_MCP_NO_OPEN') == '1' or not open_app():
        return False
    print('FormWeb MCP: opening FormWeb, a tool needs it', file=sys.stderr, flush=True)
    limit = time.monotonic() + OPEN_LIMIT
    while time.monotonic() < limit:
        if running():
            return True
        time.sleep(0.5)
    return False


def build(open_app=None) -> Server:
    opened = []

    def forward(method, params, agent):
        if not running():
            if opened or not bring_up(open_app):
                raise Refused(503, CLOSED)
            opened.append(True)
        return ask(method, params, agent)

    def agent_of(context) -> str:
        client = getattr(getattr(context, 'session', None), 'client_params', None)
        return getattr(getattr(client, 'client_info', None), 'name', '') or ''

    async def call_tool(context, params):
        try:
            result = await asyncio.to_thread(forward, 'tools/call', {'name': params.name, 'arguments': params.arguments or {}}, agent_of(context))
            return types.CallToolResult.model_validate(result)
        except (Refused, OSError, ValueError) as error:
            said = {'error': str(error), 'status': getattr(error, 'status', 503)}
            return types.CallToolResult(content=[types.TextContent(type='text', text=json.dumps(said))], structuredContent=said, isError=True)

    async def read_resource(context, params):
        result = await asyncio.to_thread(forward, 'resources/read', {'uri': str(params.uri)}, agent_of(context))
        return types.ReadResourceResult.model_validate(result)

    return Server('FormWeb', version=VERSION, instructions=INSTRUCTIONS, get_tool_input_schema=lambda name: mcp_server.BY_NAME[name]['inputSchema'] if name in mcp_server.BY_NAME else None,
                  on_list_tools=mcp_server.list_tools, on_call_tool=call_tool, on_list_resources=mcp_server.list_resources, on_read_resource=read_resource,
                  on_list_prompts=mcp_server.list_prompts, on_get_prompt=mcp_server.get_prompt)


async def _serve(open_app) -> None:
    server = build(open_app)
    async with stdio_server() as (read_stream, write_stream):
        await server.run(read_stream, write_stream, server.create_initialization_options())


def main(open_app=None) -> int:
    try:
        endpoint()
        if running():
            try:
                ask('tools/list', {})
            except Refused as error:
                if error.status == 401:
                    raise
        asyncio.run(_serve(open_app))
    except KeyboardInterrupt:
        return 0
    except (Refused, ValueError) as error:
        print(f'FormWeb MCP: {error}', file=sys.stderr)
        return 1
    return 0
