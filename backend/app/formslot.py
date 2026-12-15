"""FormSlot, the family's codebase memory for agents, reached over MCP on stdio as its own program. Android builds carry it as
jniLibs/arm64-v8a/libformslot.so (GPL-3.0, never linked into FormWeb); FORMWEB_FORMSLOT_BIN names it. On a computer a
formslot on PATH is used when there is one. One process per engine, started on first use, stopped with the engine."""
from __future__ import annotations

import atexit
import json
import os
import shutil
import subprocess
import threading

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool

from . import window_key
from .config import VERSION
from .engine import EngineError

PROTOCOL = '2025-11-25'
WAIT = 60.0
router = APIRouter()
_lock = threading.Lock()
_writing = threading.Lock()
_held: dict = {}


class FormSlotError(RuntimeError):
    pass


def program() -> str | None:
    given = os.environ.get('FORMWEB_FORMSLOT_BIN', '')
    if given and os.path.isfile(given) and os.access(given, os.X_OK):
        return given
    return shutil.which('formslot')


def _send(proc: subprocess.Popen, message: dict) -> None:
    with _writing:
        proc.stdin.write(json.dumps(message) + '\n')
        proc.stdin.flush()


def _read(proc: subprocess.Popen, waiting: dict) -> None:
    """The one reader of FormSlot's output: each answer goes to the call whose JSON-RPC id it carries, so a late answer
    never lands on another call."""
    for line in proc.stdout:
        try:
            got = json.loads(line)
        except ValueError:
            continue
        if not isinstance(got, dict):
            continue
        if 'method' in got:
            if got.get('method') == 'ping' and 'id' in got:
                try:
                    _send(proc, {'jsonrpc': '2.0', 'id': got['id'], 'result': {}})
                except (OSError, ValueError):
                    pass
            continue
        slot = waiting.get(got.get('id'))
        if slot is not None:
            slot['answer'] = got
            slot['ready'].set()
    for slot in list(waiting.values()):
        slot['ready'].set()


def _answer(proc: subprocess.Popen, mid: int) -> dict:
    waiting = _held['waiting']
    slot = waiting[mid]
    try:
        slot['ready'].wait(WAIT)
    finally:
        waiting.pop(mid, None)
    answer = slot.get('answer')
    if answer is None:
        raise FormSlotError('FormSlot gave no answer')
    if 'error' in answer:
        raise FormSlotError(str((answer['error'] or {}).get('message') or answer['error']))
    return answer.get('result') or {}


def _process() -> subprocess.Popen:
    proc = _held.get('proc')
    if proc is not None and proc.poll() is None:
        return proc
    path = program()
    if not path:
        raise FormSlotError('FormSlot is not in this build')
    proc = subprocess.Popen([path, 'mcp'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, bufsize=1)
    waiting: dict = {0: {'ready': threading.Event()}}
    _held.update(proc=proc, next=1, waiting=waiting)
    threading.Thread(target=_read, args=(proc, waiting), daemon=True, name='formslot-reader').start()
    try:
        _send(proc, {'jsonrpc': '2.0', 'id': 0, 'method': 'initialize', 'params': {'protocolVersion': PROTOCOL, 'capabilities': {}, 'clientInfo': {'name': 'formweb', 'version': VERSION}}})
        _held['server'] = _answer(proc, 0).get('serverInfo')
        _send(proc, {'jsonrpc': '2.0', 'method': 'notifications/initialized'})
    except (FormSlotError, OSError, ValueError):
        stop()
        raise
    return proc


def _call(method: str, params: dict) -> dict:
    with _lock:
        proc = _process()
        mid = _held['next']
        _held['next'] = mid + 1
        _held['waiting'][mid] = {'ready': threading.Event()}
        _send(proc, {'jsonrpc': '2.0', 'id': mid, 'method': method, 'params': params})
        return _answer(proc, mid)


def status() -> dict:
    if not program():
        return {'available': False, 'said': 'FormSlot is not in this build.', 'tools': []}
    try:
        tools = _call('tools/list', {}).get('tools') or []
    except (FormSlotError, OSError) as error:
        return {'available': False, 'said': f'FormSlot did not start: {error}', 'tools': []}
    return {'available': True, 'server': _held.get('server'), 'tools': [{'name': t.get('name'), 'description': t.get('description', '')} for t in tools if isinstance(t, dict)]}


def call(name: str, args: dict) -> dict:
    return _call('tools/call', {'name': name, 'arguments': args})


def stop() -> None:
    proc = _held.pop('proc', None)
    _held.clear()
    if proc is not None and proc.poll() is None:
        proc.terminate()


atexit.register(stop)


class Call(BaseModel):
    model_config = ConfigDict(extra='forbid')
    name: str = Field(min_length=1, max_length=128)
    arguments: dict = Field(default_factory=dict)


@router.get('/api/formslot')
async def formslot_status():
    from .service import studio
    studio.access.authorize('read')
    return await run_in_threadpool(status)


@router.post('/api/formslot/call')
async def formslot_call(body: Call):
    from .service import BLOCKED, studio
    studio.access.authorize('manage')
    if not window_key.window.get():
        raise EngineError(window_key.REFUSED, 403)
    if studio.agents_blocked:
        raise EngineError(BLOCKED, 403)
    try:
        return await run_in_threadpool(call, body.name, body.arguments)
    except (FormSlotError, OSError) as error:
        raise EngineError(str(error), 502) from error
