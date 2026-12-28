import asyncio
import json
import logging
from typing import Any

from .config import CORE_BIN

LOG = logging.getLogger('formweb.core')


class EngineError(Exception):
    def __init__(self, message: str, status: int = 400):
        super().__init__(message)
        self.status = status


HISTORY_LIMIT = 32 * 1024 * 1024


def json_size(value) -> int:
    """Bytes of value as the Rust engine writes it: no spaces, text as UTF-8."""
    return len(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode('utf-8', 'surrogatepass'))


def fitting_checkpoint(checkpoint):
    """checkpoint without its oldest steps, so that every FormWeb accepts it, or None when the site alone is over the limit."""
    kept = {**checkpoint, 'undo': list(checkpoint['undo']), 'redo': list(checkpoint['redo'])}
    total = len(json.dumps({**checkpoint, 'undo': [], 'redo': []}))
    sizes = {key: [len(json.dumps(step)) + 2 for step in kept[key]] for key in ('undo', 'redo')}
    total += sum(sizes['undo']) + sum(sizes['redo'])
    for key in ('undo', 'redo'):
        while total > HISTORY_LIMIT and kept[key]:
            kept[key].pop(0)
            total -= sizes[key].pop(0)
    return kept if total <= HISTORY_LIMIT else None


def joined_checkpoint(site, checkpoint):
    """The checkpoint to restore for a stored site: the stored one, or, when that is older than the site, its document as the
    last undo step. None when there is no history of this site."""
    if not checkpoint or checkpoint['site'].get('id') != site.get('id'):
        return None
    if checkpoint['site'] == site:
        return checkpoint
    return fitting_checkpoint({**checkpoint, 'site': site, 'undo': (checkpoint['undo'] + [checkpoint['site']])[-100:], 'redo': []})


class RustEngine:
    def __init__(self):
        self.lock = asyncio.Lock()
        self.process: asyncio.subprocess.Process | None = None
        self.stderr_task: asyncio.Task | None = None
        self.request_id = 0
        self.cached_state: dict[str, Any] | None = None
        self.commands: list[str] = []
        self.cached_checkpoint: dict[str, Any] | None = None

    async def start(self):
        async with self.lock:
            await self._start()
            info = await self._exchange('hello', {})
            self.commands = info.get('commands', [])
            self.cached_state = await self._exchange('state', {})
            self.cached_checkpoint = await self._exchange('checkpoint', {})

    async def _start(self):
        if not CORE_BIN.is_file():
            raise EngineError(f'Rust engine missing: {CORE_BIN}. Run ./formweb build.', 503)
        self.process = await asyncio.create_subprocess_exec(str(CORE_BIN), stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE, limit=64 * 1024 * 1024)
        self.stderr_task = asyncio.create_task(self._drain_stderr())

    async def _drain_stderr(self):
        process = self.process
        if process and process.stderr:
            while line := await process.stderr.readline():
                LOG.warning('%s', line.decode(errors='replace').rstrip())

    async def _exchange(self, method: str, params: dict[str, Any]):
        process = self.process
        if not process or process.returncode is not None or not process.stdin or not process.stdout:
            raise EngineError('Rust engine is unavailable.', 503)
        self.request_id += 1
        request_id = self.request_id
        request = json.dumps({'id': request_id, 'method': method, 'params': params}, ensure_ascii=False, separators=(',', ':'))
        try:
            process.stdin.write(request.encode() + b'\n')
            await process.stdin.drain()
            line = await asyncio.wait_for(process.stdout.readline(), timeout=30)
            if not line:
                raise EngineError('Rust engine stopped before acknowledging the request.', 503)
            reply = json.loads(line)
            if reply.get('id') != request_id:
                raise ValueError('Rust engine protocol response mismatch.')
        except (OSError, asyncio.TimeoutError, ValueError) as error:
            await self._stop()
            raise EngineError('Rust engine transport interrupted; the last acknowledged document will be recovered.', 503) from error
        if not reply.get('ok'):
            message = str(reply.get('error', 'Engine operation failed.'))
            raise EngineError(message, 409 if 'revision conflict' in message.lower() else 400)
        return reply.get('result')

    async def request(self, method: str, params: dict[str, Any] | None = None):
        await self.lock.acquire()
        return await asyncio.shield(asyncio.ensure_future(self._request(method, params)))

    async def _request(self, method: str, params: dict[str, Any] | None = None):
        try:
            if not self.process or self.process.returncode is not None:
                last = self.cached_state
                checkpoint = joined_checkpoint(last['site'], self.cached_checkpoint) if last else None
                await self._stop()
                await self._start()
                if checkpoint:
                    await self._exchange('restore', {'checkpoint': checkpoint, 'restoreRevision': last['revision']})
                elif last:
                    await self._exchange('load', {'site': last['site'], 'restoreRevision': last['revision']})
            result = await self._exchange(method, params or {})
            if method == 'checkpoint':
                self.cached_checkpoint = result
            elif isinstance(result, dict) and 'site' in result and 'revision' in result:
                self.cached_state = result
                if method in ('new', 'load', 'restore'):
                    self.cached_checkpoint = None
            return result
        finally:
            self.lock.release()

    async def _stop(self):
        if self.process and self.process.returncode is None:
            self.process.terminate()
            try:
                await asyncio.wait_for(self.process.wait(), 3)
            except asyncio.TimeoutError:
                self.process.kill()
                await self.process.wait()
        if self.stderr_task:
            self.stderr_task.cancel()
        self.process = None

    async def close(self):
        async with self.lock:
            await self._stop()
