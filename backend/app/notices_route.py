"""GET /api/notices: the full licence texts of the third-party software in this build, as plain text, for Settings >
About. The file is THIRD-PARTY-NOTICES.txt, made by setup/notices.py: at the repository root when run from source, and
frozen beside the engine in the desktop app."""
from fastapi import APIRouter
from starlette.responses import PlainTextResponse

from . import timeline_plugin
from .config import NOTICES_PATH
from .engine import EngineError

router = APIRouter()
NOTICES_CAP = 16 * 1024 * 1024


def notices_path():
    return NOTICES_PATH


@router.get('/api/notices', response_class=PlainTextResponse)
def notices():
    try:
        with open(notices_path(), 'r', encoding='utf-8') as handle:
            text = handle.read(NOTICES_CAP + 1)
    except OSError as error:
        raise EngineError('The third-party notices are not in this build. THIRD-PARTY-NOTICES.txt beside the app holds them.', 404) from error
    if len(text) > NOTICES_CAP:
        raise EngineError('The third-party notices file is larger than expected, so it was not sent.', 500)
    return PlainTextResponse(text + timeline_plugin.notice())
