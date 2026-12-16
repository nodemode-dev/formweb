"""Files Android hands to FormWeb (a .fweb or .fpub opened or shared from another app): the shell copies each into the app's
own Inbox folder and names it to the window, which reads it here once, with its window key, and opens it as File > Import
does. The copy is removed when it has been read."""
import re

from fastapi import APIRouter
from starlette.background import BackgroundTask
from starlette.responses import FileResponse

from . import window_key
from .config import ANDROID, ROOT
from .engine import EngineError

router = APIRouter()
NAME = re.compile(r'^[A-Za-z0-9 ._()-]{1,124}$')


@router.get('/api/android/opened/{name}')
async def opened(name: str):
    from .service import studio
    studio.access.authorize('edit')
    if not ANDROID:
        raise EngineError('Endpoint not found.', 404)
    if not window_key.window.get():
        raise EngineError(window_key.REFUSED, 403)
    inbox = (ROOT / 'Inbox').resolve()
    path = (inbox / name).resolve()
    if not NAME.fullmatch(name) or name.startswith('.') or path.parent != inbox or not path.is_file():
        raise EngineError('That file is no longer waiting to be opened.', 404)
    return FileResponse(path, media_type='application/octet-stream', background=BackgroundTask(path.unlink, missing_ok=True))
