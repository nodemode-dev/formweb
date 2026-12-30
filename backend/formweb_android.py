import importlib
import json
import logging
import os
import re
import socket
import threading
import time
from pathlib import Path

START_LIMIT = 90.0
COOKIE = 'formweb-window'
VISITORS = re.compile(r'/api/(?:runtime/.+|forms/[^/]+/[^/]+|clips/[0-9a-f]{64}/[0-9a-f]{64}\.[a-z0-9]+|providers/commerce/webhook)')
_HELD: dict = {}


class OwnWindowOnly:
    """Every app on the device can reach 127.0.0.1, so what is under /api/ answers only the app's own window here:
    the window key comes in its header, or for a read or a socket in the cookie the shell sets before the page loads.
    VISITORS is what previews and published sites call from a sealed frame, which gets no cookie."""

    def __init__(self, app, window_key) -> None:
        from starlette.requests import cookie_parser

        self.app, self.window_key, self.cookies = app, window_key, cookie_parser

    def admits(self, scope) -> bool:
        path = '/' + str(scope.get('path', '')).lstrip('/')
        if not path.startswith('/api/') or VISITORS.fullmatch(path):
            return True
        headers = {k.decode('latin-1').lower(): v.decode('latin-1') for k, v in scope.get('headers', [])}
        if self.window_key.valid(headers.get(self.window_key.HEADER)):
            return True
        return (scope['type'] == 'websocket' or scope.get('method') in ('GET', 'HEAD')) and self.window_key.valid(self.cookies(headers.get('cookie', '')).get(COOKIE))

    async def __call__(self, scope, receive, send) -> None:
        if scope['type'] == 'lifespan' or self.admits(scope):
            await self.app(scope, receive, send)
            return
        if scope['type'] == 'websocket':
            await send({'type': 'websocket.close', 'code': 4403})
            return
        body = json.dumps({'detail': self.window_key.REFUSED}).encode('utf-8')
        await send({'type': 'http.response.start', 'status': 403, 'headers': [(b'content-type', b'application/json'), (b'content-length', str(len(body)).encode())]})
        await send({'type': 'http.response.body', 'body': body})


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        probe.bind(('127.0.0.1', 0))
        return probe.getsockname()[1]


def _environment(home: str, native: str, port: int) -> Path:
    data = Path(home) / 'FormWeb'
    resources = Path(importlib.import_module('formweb_res').__file__).resolve().parent
    os.environ['HOME'] = home
    os.environ['FORMWEB_PLATFORM'] = 'android'
    os.environ['FORMWEB_HOME'] = str(data)
    os.environ['FORMWEB_DATA_DIR'] = str(data / 'Data')
    os.environ['FORMWEB_PORT'] = str(port)
    os.environ['FORMWEB_WINDOW_KEY_STDOUT'] = '1'
    os.environ['FORMWEB_FRONTEND_DIST'] = str(resources / 'frontend_dist')
    os.environ['FORMWEB_NOTICES'] = str(resources / 'THIRD-PARTY-NOTICES.txt')
    os.environ['FORMWEB_LIBRARY_DIR'] = str(resources / 'library')
    os.environ['FORMPORTAL_ROOT'] = str(data / 'portal')
    os.environ.setdefault('TMPDIR', str(Path(home) / 'tmp'))
    Path(os.environ['TMPDIR']).mkdir(parents=True, exist_ok=True)
    for variable, name in (('FORMWEB_CORE_BIN', 'libformweb_core.so'), ('FORMWEB_FORMSLOT_BIN', 'libformslot.so')):
        program = Path(native) / name if native else None
        if program and program.is_file():
            os.environ[variable] = str(program)
    data.mkdir(parents=True, exist_ok=True)
    return data


def start(home: str, native: str = '', secret: str = '') -> str:
    if _HELD.get('address'):
        return _HELD['address']
    port = _free_port()
    data = _environment(home, native, port)
    if secret:
        from app.llm import providers
        providers.hold_key(bytes.fromhex(secret))

    import uvicorn

    log = logging.getLogger('formweb')
    from app import window_key
    from app.main import app

    server = uvicorn.Server(uvicorn.Config(OwnWindowOnly(app, window_key), host='127.0.0.1', port=port, loop='asyncio', http='h11', ws='wsproto',
                                           lifespan='on', log_level='info', access_log=False, timeout_graceful_shutdown=2))
    failure: list[BaseException] = []

    def serve() -> None:
        try:
            server.run()
        except BaseException as error:
            failure.append(error)
            log.exception('the engine stopped on an error')

    thread = threading.Thread(target=serve, name='formweb-engine', daemon=True)
    thread.start()
    deadline = time.monotonic() + START_LIMIT
    while not server.started:
        if failure or not thread.is_alive():
            raise RuntimeError(f'the engine stopped before it served: {failure[0] if failure else "no reason given"}')
        if time.monotonic() > deadline:
            raise RuntimeError(f'the engine did not start within {int(START_LIMIT)} seconds')
        time.sleep(0.05)
    log.info('android engine serving on 127.0.0.1:%s with data in %s', port, data)
    _HELD.update(server=server, thread=thread, address=f'http://127.0.0.1:{port}\n{window_key.KEY}')
    return _HELD['address']


def alive() -> bool:
    thread = _HELD.get('thread')
    server = _HELD.get('server')
    return bool(thread and thread.is_alive() and server and not server.should_exit)


def stop() -> None:
    server = _HELD.get('server')
    if server is not None:
        server.should_exit = True
