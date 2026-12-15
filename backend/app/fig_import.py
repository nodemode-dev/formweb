"""Import of .fig design files (issue #52). FormWeb reads .fig files and never writes them.

A .fig file is a zip holding `canvas.fig`, `meta.json` and `images/<sha1 in hex>`, or a bare `canvas.fig`: the eight
bytes `fig-kiwi` (or `fig-jam.`), a little-endian u32 version, then chunks, each a little-endian u32 length and its
bytes. The first chunk is the kiwi schema in its binary form and the second the message it describes, each compressed
with raw deflate or zstd. Because the schema travels in the file, the decoder below reads every field by its name.

The file is untrusted: sizes are capped before anything is unpacked, and nothing reaches the site except engine
commands built here, which the engine validates as one batch. Every Figma page picked becomes a design board page;
frames, groups, shapes, text, images and vectors become elements; colour and number variables become site tokens
with variable collections; prototype interactions become board flows."""
import io
import json
import math
import re
import secrets
import struct
import unicodedata
import zipfile
import zlib

from .config import MAX_IMAGE_BYTES, MAX_PROJECT_ARCHIVE_BYTES
from .engine import EngineError

MAX_FIG_BYTES = MAX_PROJECT_ARCHIVE_BYTES
MAX_CANVAS = 256 * 1024 * 1024
MAX_ENTRIES = 20000
MAX_UNPACKED = 1024 * 1024 * 1024
MAX_IMAGE_IN_FILE = 64 * 1024 * 1024
MAX_DEFINITIONS = 4096
MAX_FIELDS = 2048
MAX_TREE = 64
MAX_SYMBOL_DEPTH = 12
MAX_BATCH = 60000
MAX_SITE_NODES = 60000
MAX_CLIP = 4000
MAX_BOARD_PAGES = 64
MAX_SITE_PAGES = 200
MAX_COLLECTIONS = 32
MAX_MODES = 16
MAX_TOKENS = 500
MAX_VARIABLES = 1500
MARGIN = 80
EDGE = 160
MIN_W, MIN_H = 1600, 1000
BOARD_COLOR = '#e9e9ec'
ZSTD = b'\x28\xb5\x2f\xfd'
HEADERS = (b'fig-kiwi', b'fig-jam.')
IMAGE_NAME = re.compile(r'^images/([0-9a-f]{40})$')
SHAPES = {'RECTANGLE', 'ROUNDED_RECTANGLE', 'ELLIPSE'}
CONTAINERS = {'FRAME', 'GROUP', 'SYMBOL', 'INSTANCE', 'SECTION', 'BOOLEAN_OPERATION'}
VECTORS = {'VECTOR', 'STAR', 'LINE', 'REGULAR_POLYGON', 'BOOLEAN_OPERATION'}
OWN = {'guid', 'phase', 'parentIndex', 'type', 'name', 'transform', 'size', 'visible', 'symbolData', 'overriddenSymbolID', 'prototypeInteractions',
       'prototypeStartingPoint', 'stackPositioning', 'stackChildPrimaryGrow', 'stackChildAlignSelf', 'internalOnly', 'derivedSymbolData', 'mask',
       'gridColumnAnchor', 'gridRowAnchor', 'gridColumnSpan', 'gridRowSpan'}
STYLE_FIELDS = (('styleIdForFill', ('fillPaints',)), ('styleIdForStrokeFill', ('strokePaints',)), ('styleIdForEffect', ('effects',)),
                ('styleIdForText', ('fontName', 'fontSize', 'lineHeight', 'letterSpacing', 'textCase', 'textDecoration', 'fontVariations')))
SKIP = {'SLICE', 'VARIABLE', 'VARIABLE_SET', 'CANVAS', 'DOCUMENT', 'NONE', 'BRUSH', 'CODE_LIBRARY', ''}
BLENDS = {'DARKEN', 'MULTIPLY', 'COLOR_BURN', 'LIGHTEN', 'SCREEN', 'COLOR_DODGE', 'OVERLAY', 'SOFT_LIGHT', 'HARD_LIGHT', 'DIFFERENCE', 'EXCLUSION',
          'HUE', 'SATURATION', 'COLOR', 'LUMINOSITY'}
WEIGHTS = (('thin', 100), ('hairline', 100), ('extralight', 200), ('ultralight', 200), ('light', 300), ('regular', 400), ('normal', 400),
           ('book', 400), ('medium', 500), ('semibold', 600), ('demibold', 600), ('extrabold', 800), ('ultrabold', 800), ('bold', 700),
           ('black', 900), ('heavy', 900))
JUSTIFY = {'MIN': 'flex-start', 'CENTER': 'center', 'MAX': 'flex-end', 'SPACE_BETWEEN': 'space-between', 'SPACE_AROUND': 'space-around',
           'SPACE_EVENLY': 'space-between', 'SPACE_EVENLY_CSS': 'space-evenly'}
ALIGN = {'MIN': 'flex-start', 'CENTER': 'center', 'MAX': 'flex-end', 'BASELINE': 'baseline'}
FIT = {'FILL': 'cover', 'FIT': 'contain', 'STRETCH': 'fill', 'TILE': 'cover'}
TRIGGERS = {'ON_CLICK': 'click', 'ON_PRESS': 'click', 'MOUSE_UP': 'click', 'MOUSE_DOWN': 'click', 'ON_HOVER': 'hover', 'MOUSE_IN': 'hover',
            'AFTER_TIMEOUT': 'delay'}
TRANSITIONS = {'INSTANT_TRANSITION': 'instant', 'DISSOLVE': 'dissolve', 'SMART_ANIMATE': 'dissolve',
               'SLIDE_FROM_RIGHT': 'slide-left', 'MOVE_FROM_RIGHT': 'slide-left', 'SLIDE_FROM_LEFT': 'slide-right', 'MOVE_FROM_LEFT': 'slide-right',
               'SLIDE_FROM_BOTTOM': 'slide-up', 'MOVE_FROM_BOTTOM': 'slide-up', 'SLIDE_FROM_TOP': 'slide-down', 'MOVE_FROM_TOP': 'slide-down',
               'PUSH_FROM_RIGHT': 'push-left', 'PUSH_FROM_LEFT': 'push-right'}
EASINGS = {'LINEAR': 'linear', 'IN_CUBIC': 'ease-in', 'OUT_CUBIC': 'ease-out', 'INOUT_CUBIC': 'ease-in-out'}
NOT_FIG = ('This is not a .fig file FormWeb can read: it is neither a zip holding canvas.fig nor a canvas.fig itself. '
           'Save the design as a .fig file (File > Save local copy) and choose that file. Nothing was imported.')
DAMAGED = 'The .fig file is damaged or cut short, so it could not be read. Save a new copy and try again. Nothing was imported.'


class _Short(Exception):
    pass


class _Reader:
    __slots__ = ('data', 'at', 'end')

    def __init__(self, data: bytes):
        self.data, self.at, self.end = data, 0, len(data)

    def byte(self) -> int:
        if self.at >= self.end:
            raise _Short
        self.at += 1
        return self.data[self.at - 1]

    def uint(self) -> int:
        shift = value = 0
        while True:
            part = self.byte()
            value |= (part & 127) << shift
            if part < 128:
                return value
            shift += 7
            if shift > 63:
                raise _Short

    def int(self) -> int:
        value = self.uint()
        return (value >> 1) ^ -(value & 1)

    def float(self) -> float:
        first = self.byte()
        if first == 0:
            return 0.0
        if self.at + 3 > self.end:
            raise _Short
        bits = first | self.data[self.at] << 8 | self.data[self.at + 1] << 16 | self.data[self.at + 2] << 24
        self.at += 3
        bits = ((bits << 23) | (bits >> 9)) & 0xFFFFFFFF
        return struct.unpack('<f', bits.to_bytes(4, 'little'))[0]

    def string(self) -> str:
        stop = self.data.find(b'\0', self.at)
        if stop < 0:
            raise _Short
        text = self.data[self.at:stop].decode('utf-8', 'replace')
        self.at = stop + 1
        return text

    def count(self) -> int:
        value = self.uint()
        if value > self.end - self.at + 1:
            raise _Short
        return value

    def bytes(self) -> bytes:
        size = self.count()
        self.at += size
        return self.data[self.at - size:self.at]


BUILTIN = {-1: lambda r: r.byte() != 0, -2: _Reader.byte, -3: _Reader.int, -4: _Reader.uint, -5: _Reader.float, -6: _Reader.string,
           -7: _Reader.int, -8: _Reader.uint}


def _schema(data: bytes) -> list:
    reader = _Reader(data)
    definitions = []
    for _ in range(min(reader.count(), MAX_DEFINITIONS + 1)):
        name, kind = reader.string(), reader.byte()
        fields = [(reader.string(), reader.int(), reader.byte(), reader.uint()) for _ in range(min(reader.count(), MAX_FIELDS + 1))]
        definitions.append((name, kind, fields))
    if len(definitions) > MAX_DEFINITIONS or any(len(fields) > MAX_FIELDS for _, _, fields in definitions):
        raise _Short
    return definitions


def _decoders(definitions: list) -> dict:
    made: list = [None] * len(definitions)

    def one(kind: int, array: bool):
        if kind < 0:
            base = BUILTIN.get(kind)
            if base is None:
                raise _Short
        elif kind < len(definitions):
            def base(reader, index=kind):
                return made[index](reader)
        else:
            raise _Short
        if not array:
            return base
        if kind == -2:
            return _Reader.bytes
        return lambda reader: [base(reader) for _ in range(reader.count())]

    for index, (name, kind, fields) in enumerate(definitions):
        if kind == 0:
            names = {value: field for field, _, _, value in fields}
            made[index] = lambda reader, names=names: names.get(reader.uint(), '')
        elif kind == 1:
            parts = [(field, one(type_, bool(array))) for field, type_, array, _ in fields]
            made[index] = lambda reader, parts=parts: {field: read(reader) for field, read in parts}
        elif kind == 2:
            by_id = {value: (field, one(type_, bool(array))) for field, type_, array, value in fields}

            def message(reader, by_id=by_id):
                out = {}
                while True:
                    tag = reader.uint()
                    if tag == 0:
                        return out
                    entry = by_id.get(tag)
                    if entry is None:
                        raise _Short
                    out[entry[0]] = entry[1](reader)
            made[index] = message
        else:
            raise _Short
    return {name: made[index] for index, (name, _, _) in enumerate(definitions)}


def _inflate(chunk: bytes) -> bytes:
    if chunk[:4] == ZSTD:
        try:
            import zstandard
        except ImportError as error:
            raise EngineError('This .fig file is compressed with Zstandard, which FormWeb for Android cannot read. Import it in FormWeb on a computer, then open the saved .fweb here.', 422) from error
        try:
            with zstandard.ZstdDecompressor().stream_reader(io.BytesIO(chunk)) as stream:
                out = stream.read(MAX_CANVAS + 1)
        except zstandard.ZstdError as error:
            raise EngineError(DAMAGED, 422) from error
    else:
        out = b''
        for bits in (-15, 15):
            try:
                inflater = zlib.decompressobj(bits)
                out = inflater.decompress(chunk, MAX_CANVAS + 1)
                break
            except zlib.error:
                continue
        else:
            raise EngineError(DAMAGED, 422)
    if len(out) > MAX_CANVAS:
        raise EngineError('The design in this .fig file unpacks to more than 256 MiB, more than FormWeb reads at once. Split it into smaller files. Nothing was imported.', 413)
    return out


def _canvas(data: bytes) -> dict:
    if data[:8] not in HEADERS or len(data) < 12:
        raise EngineError(NOT_FIG, 415)
    at, chunks = 12, []
    while at + 4 <= len(data) and len(chunks) < 8:
        size = struct.unpack_from('<I', data, at)[0]
        at += 4
        if at + size > len(data):
            raise EngineError(DAMAGED, 422)
        chunks.append(data[at:at + size])
        at += size
    if len(chunks) < 2:
        raise EngineError(DAMAGED, 422)
    try:
        definitions = _schema(_inflate(chunks[0]))
        decoders = _decoders(definitions)
        if 'Message' not in decoders:
            raise _Short
        message = decoders['Message'](_Reader(_inflate(chunks[1])))
    except (_Short, RecursionError, struct.error) as error:
        raise EngineError(DAMAGED, 422) from error
    return message


class _Images:
    """The pictures of a .fig zip by SHA-1, each unpacked only when the conversion asks for it."""

    def __init__(self, archive: zipfile.ZipFile, entries: dict):
        self.archive, self.entries = archive, entries

    def __len__(self) -> int:
        return len(self.entries)

    def get(self, digest: str) -> bytes:
        entry = self.entries.get(digest)
        try:
            return self.archive.read(entry) if entry else b''
        except (zipfile.BadZipFile, zlib.error, ValueError, NotImplementedError):
            return b''


def read(data: bytes) -> dict:
    """The decoded message, the images by their SHA-1 in hex and the file's name, from the bytes of a .fig file."""
    if len(data) > MAX_FIG_BYTES:
        raise EngineError('The .fig file is larger than 512 MiB, the most an import takes. Nothing was imported.', 413)
    if data[:8] in HEADERS:
        return {'message': _canvas(data), 'images': {}, 'name': ''}
    if data[:2] != b'PK':
        raise EngineError(NOT_FIG, 415)
    try:
        archive = zipfile.ZipFile(io.BytesIO(data))
        entries = archive.infolist()
    except (zipfile.BadZipFile, ValueError) as error:
        raise EngineError(DAMAGED, 422) from error
    if len(entries) > MAX_ENTRIES or sum(entry.file_size for entry in entries) > MAX_UNPACKED:
        raise EngineError('The .fig file holds more than FormWeb unpacks at once. Nothing was imported.', 413)
    names = {entry.filename: entry for entry in entries}
    if 'canvas.fig' not in names or names['canvas.fig'].file_size > MAX_CANVAS:
        raise EngineError(NOT_FIG, 415)
    try:
        message = _canvas(archive.read('canvas.fig'))
        images = _Images(archive, {found.group(1): entry for name, entry in names.items()
                                   if (found := IMAGE_NAME.match(name)) and entry.file_size <= MAX_IMAGE_IN_FILE})
        meta = json.loads(archive.read('meta.json')) if 'meta.json' in names and names['meta.json'].file_size <= 65536 else {}
    except (zipfile.BadZipFile, zlib.error, ValueError, NotImplementedError) as error:
        raise EngineError(DAMAGED, 422) from error
    title = meta.get('file_name') if isinstance(meta, dict) else ''
    return {'message': message, 'images': images, 'name': title if isinstance(title, str) else ''}


def fit_image(data: bytes) -> bytes:
    """A picture over the asset store's 8 MiB, as WebP at full size if that fits, else scaled down until it does."""
    from PIL import Image, UnidentifiedImageError
    try:
        picture = Image.open(io.BytesIO(data))
        picture.load()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        return b''
    picture = picture.convert('RGBA' if picture.mode in ('RGBA', 'LA', 'P') else 'RGB')
    for scale in (1.0, 0.8, 0.64, 0.5, 0.4, 0.3, 0.2):
        size = (max(1, round(picture.width * scale)), max(1, round(picture.height * scale)))
        out = io.BytesIO()
        (picture if scale == 1.0 else picture.resize(size, Image.LANCZOS)).save(out, 'WEBP', quality=92, method=4)
        if out.tell() < MAX_IMAGE_BYTES - 1024:
            return out.getvalue()
    return b''


def _key(guid) -> str:
    return f"{guid.get('sessionID', 0)}:{guid.get('localID', 0)}" if isinstance(guid, dict) else ''


class Document:
    """The node tree of a decoded message: nodes by GUID, children in their stored order."""

    def __init__(self, decoded: dict):
        message = decoded['message']
        self.images = decoded['images']
        self.name = decoded['name']
        self.blobs = [blob.get('bytes', b'') if isinstance(blob, dict) else b'' for blob in message.get('blobs') or []]
        self.nodes: dict = {}
        kids: dict = {}
        for change in message.get('nodeChanges') or []:
            if not isinstance(change, dict) or change.get('phase') == 'REMOVED':
                continue
            key = _key(change.get('guid'))
            if not key:
                continue
            self.nodes[key] = change
            parent = change.get('parentIndex') or {}
            if parent.get('guid'):
                kids.setdefault(_key(parent['guid']), []).append((str(parent.get('position', '')), key))
        self.children = {parent: [key for _, key in sorted(items)] for parent, items in kids.items()}
        self.root = next((key for key, node in self.nodes.items() if node.get('type') == 'DOCUMENT'), '')
        self.keyed = {node['key']: key for key, node in self.nodes.items() if isinstance(node.get('key'), str)}

    def ref(self, value) -> str:
        """The node a reference names: `{guid}` inside this file, or `{assetRef: {key}}` for a library item copied into it."""
        if not isinstance(value, dict):
            return ''
        if isinstance(value.get('guid'), dict):
            return _key(value['guid'])
        asset = value.get('assetRef')
        return self.keyed.get(asset.get('key'), '') if isinstance(asset, dict) else ''

    def kids(self, key: str) -> list:
        return [child for child in self.children.get(key, []) if child in self.nodes]

    def pages(self) -> list:
        return [key for key in self.kids(self.root) if self.nodes[key].get('type') == 'CANVAS' and not self.nodes[key].get('internalOnly')]

    def boards(self, page: str) -> list:
        """The page's top-level layers, a section's own layers taking its place, each with its offset."""
        out = []

        def walk(key: str, dx: float, dy: float, depth: int):
            for child in self.kids(key):
                node = self.nodes[child]
                if node.get('visible') is False:
                    continue
                if node.get('type') == 'SECTION' and depth < 4:
                    x, y = _place(node)
                    walk(child, dx + x, dy + y, depth + 1)
                else:
                    out.append((child, dx, dy))
        walk(page, 0.0, 0.0, 0)
        return out

    def count(self, key: str, depth: int = 0) -> int:
        if depth > MAX_TREE:
            return 0
        return sum(1 + self.count(child, depth + 1) for child in self.kids(key))


def _place(node: dict) -> tuple:
    matrix = node.get('transform') or {}
    return float(matrix.get('m02', 0.0)), float(matrix.get('m12', 0.0))


def _num(value: float) -> str:
    if not math.isfinite(value):
        return '0'
    text = f'{round(value, 3):.3f}'.rstrip('0').rstrip('.')
    return '0' if text in ('-0', '') else text


IDENTITY = (1.0, 0.0, 0.0, 1.0, 0.0, 0.0)


def _compose(outer: tuple, inner: tuple) -> tuple:
    a, b, c, d, e, f = outer
    p, q, r, s, t, u = inner
    return (a * p + c * q, b * p + d * q, a * r + c * s, b * r + d * s, a * t + c * u + e, b * t + d * u + f)


def _over(base: dict, change: dict) -> dict:
    """`change` laid over `base`. A change that sets paints, effects or type without a style takes the style away, as it
    detaches the layer from that style in Figma."""
    merged = {**base, **change}
    for field, names in STYLE_FIELDS:
        if field not in change and any(name in change for name in names):
            merged.pop(field, None)
    return merged


def _bounds(node: dict) -> tuple | None:
    """A layer's box in its parent's space, through its whole matrix: x, y, width, height of the bounding box."""
    size = node.get('size') or {}
    w, h = float(size.get('x', 0.0)), float(size.get('y', 0.0))
    matrix = node.get('transform') or {}
    a, b, c, d, e, f = (float(matrix.get(name, value)) for name, value in (('m00', 1.0), ('m10', 0.0), ('m01', 0.0), ('m11', 1.0), ('m02', 0.0), ('m12', 0.0)))
    xs = [a * x + c * y + e for x, y in ((0, 0), (w, 0), (0, h), (w, h))]
    ys = [b * x + d * y + f for x, y in ((0, 0), (w, 0), (0, h), (w, h))]
    if not all(math.isfinite(v) for v in xs + ys):
        return None
    return min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys)


def _px(value: float) -> str:
    return _num(value) + 'px'


def _rgba(color: dict, opacity: float = 1.0) -> str:
    def part(name: str) -> int:
        value = color.get(name, 0.0)
        return max(0, min(255, round(float(value) * 255))) if isinstance(value, (int, float)) and math.isfinite(value) else 0
    alpha = color.get('a', 1.0)
    alpha = max(0.0, min(1.0, (float(alpha) if isinstance(alpha, (int, float)) and math.isfinite(alpha) else 1.0) * opacity))
    if alpha >= 0.999:
        return '#{:02x}{:02x}{:02x}'.format(part('r'), part('g'), part('b'))
    return f"rgba({part('r')}, {part('g')}, {part('b')}, {_num(alpha) if alpha >= 0.01 else '0'})"


def _slug(text: str, fallback: str, limit: int = 40) -> str:
    plain = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', plain).strip('-')[:limit].strip('-') or fallback


def _free(base: str, taken: set) -> str:
    name, number = base, 2
    while name in taken:
        name = f'{base}-{number}'
        number += 1
    taken.add(name)
    return name


def _family(name: str) -> str:
    clean = re.sub(r"[^A-Za-z0-9 _.'-]", '', name or '').strip()[:80]
    return f'"{clean}", sans-serif' if clean else ''


def _invert(matrix: dict):
    a, c, e = (float(matrix.get(k, d)) for k, d in (('m00', 1.0), ('m01', 0.0), ('m02', 0.0)))
    b, d, f = (float(matrix.get(k, d)) for k, d in (('m10', 0.0), ('m11', 1.0), ('m12', 0.0)))
    det = a * d - b * c
    if not math.isfinite(det) or abs(det) < 1e-12:
        return None
    return lambda x, y: ((d * (x - e) - c * (y - f)) / det, (-b * (x - e) + a * (y - f)) / det)


def _commands(blob: bytes) -> list | None:
    """A path blob as (letter, coordinates) pairs: command bytes 0 close, 1 move, 2 line, 3 quad, 4 cubic, then f32 pairs."""
    out, at, end = [], 0, len(blob)
    sizes = {1: (2, 'M'), 2: (2, 'L'), 3: (4, 'Q'), 4: (6, 'C')}
    while at < end:
        command = blob[at]
        at += 1
        if command == 0:
            out.append(('Z', ()))
            continue
        size = sizes.get(command)
        if size is None or at + 4 * size[0] > end:
            return None
        values = struct.unpack_from('<' + 'f' * size[0], blob, at)
        at += 4 * size[0]
        if not all(math.isfinite(v) for v in values):
            return None
        out.append((size[1], values))
    return out if out and out[0][0] == 'M' else None


def _format(commands: list, matrix: dict | None = None, digits: int = 2) -> str:
    def place(x: float, y: float) -> tuple:
        if not matrix:
            return x, y
        return (float(matrix.get('m00', 1.0)) * x + float(matrix.get('m01', 0.0)) * y + float(matrix.get('m02', 0.0)),
                float(matrix.get('m10', 0.0)) * x + float(matrix.get('m11', 1.0)) * y + float(matrix.get('m12', 0.0)))
    parts = []
    for letter, values in commands:
        points = [place(values[i], values[i + 1]) for i in range(0, len(values), 2)]
        number = _num if digits == 2 else (lambda v: str(round(v)))
        parts.append(letter + ' '.join(f'{number(x)} {number(y)}' for x, y in points))
    return ' '.join(parts)


def _path(blob: bytes) -> str | None:
    commands = _commands(blob)
    text = _format(commands) if commands else ''
    return text if text and len(text) <= 250000 else None


def _box_path(kind: str, w: float, h: float, radii: list) -> list:
    """A rectangle with its corner radii, or an ellipse, as path commands in the layer's own space."""
    k = 0.5523
    if kind == 'ELLIPSE':
        rx, ry = w / 2, h / 2
        return [('M', (rx, 0)), ('C', (rx + rx * k, 0, w, ry - ry * k, w, ry)), ('C', (w, ry + ry * k, rx + rx * k, h, rx, h)),
                ('C', (rx - rx * k, h, 0, ry + ry * k, 0, ry)), ('C', (0, ry - ry * k, rx - rx * k, 0, rx, 0)), ('Z', ())]
    tl, tr, br, bl = (max(0.0, min(r, w / 2, h / 2)) for r in radii)
    return [('M', (tl, 0)), ('L', (w - tr, 0)), ('C', (w - tr + tr * k, 0, w, tr - tr * k, w, tr)), ('L', (w, h - br)),
            ('C', (w, h - br + br * k, w - br + br * k, h, w - br, h)), ('L', (bl, h)), ('C', (bl - bl * k, h, 0, h - bl + bl * k, 0, h - bl)),
            ('L', (0, tl)), ('C', (0, tl - tl * k, tl - tl * k, 0, tl, 0)), ('Z', ())]


class Convert:
    """Turns the picked pages of a Document into engine commands for `site`, within the site's and a batch's limits."""

    def __init__(self, doc: Document, site: dict, image_url, font_url=None):
        self.doc, self.site, self.image_url, self.font_url = doc, site, image_url, font_url or (lambda family: '')
        self.prefix = 'fig' + secrets.token_hex(3)
        self.serial = 0
        self.commands: list = []
        self.tail: list = []
        self.budget = 0
        self.ids: dict = {}
        self.boards: dict = {}
        self.flows: dict = {}
        self.starts: dict = {}
        self.pending: list = []
        self.variant_nodes: dict = {}
        self.swap_groups: dict = {}
        self.tokens: dict = {}
        self.counts = {'left': 0, 'masks': 0, 'vectors': 0, 'images': 0, 'flows': 0, 'paints': 0}
        self.origin: dict = {}
        self.families: set = set()
        self.set_modes: dict = {}
        self.mode_of: dict = {}
        self.collection_of: dict = {}
        self.mode_stack: list = []
        self.mode_choices: dict = {}
        self.missing_fonts: set = set()
        self.track = False
        self.expected: dict = {}
        self.warnings: list = []

    def fresh(self, kind: str) -> str:
        self.serial += 1
        return f'{self.prefix}-{kind}-{self.serial}'

    def run(self, picks: list) -> tuple:
        pages = self.doc.pages()
        chosen = [key for key in pages if key in picks] if picks else pages
        if not chosen:
            raise EngineError('Pick at least one page of the .fig file to import.')
        site_pages = self.site.get('pages') or []
        extensions = self.site.get('extensions') or {}
        group = extensions.get('boards') if isinstance(extensions.get('boards'), dict) else {}
        board_pages = dict(group.get('pages') or {})
        room = min(MAX_SITE_PAGES - len(site_pages), MAX_BOARD_PAGES - len(board_pages))
        if room <= 0:
            raise EngineError('The site already has as many design board pages as it can hold (64), so no page could be added. Nothing was imported.', 409)
        if len(chosen) > room:
            self.warnings.append(f'{len(chosen) - room} of the picked pages were left out: the site can hold {room} more design board pages.')
            chosen = chosen[:room]
        self.variables()
        self.budget = min(MAX_BATCH - 16 - 4 * len(chosen) - len(self.tail), MAX_SITE_NODES - len(self.site.get('nodes') or {}) - len(chosen) - 8)
        if self.budget <= 0:
            raise EngineError('The site already holds as many elements as it can (10,000), so nothing could be added. Nothing was imported.', 409)
        slugs = {str(page.get('slug', '')).strip('/').lower() for page in site_pages}
        names = {page.get('name') for page in site_pages}
        opened = []
        for key in chosen:
            page_id, root = self.fresh('page'), self.fresh('root')
            node = self.doc.nodes[key]
            name = _free(str(node.get('name') or 'Figma page')[:80] or 'Figma page', names)
            slug = _free(_slug(name, 'figma-page'), slugs)
            color = node.get('backgroundColor')
            board_pages[page_id] = {'color': _rgba(color) if isinstance(color, dict) else BOARD_COLOR}
            self.commands.append({'command': 'page.add', 'params': {'id': page_id, 'root': root, 'name': name, 'slug': '/' + slug}})
            size_at = len(self.commands)
            self.commands.append({})
            self.commands.append({'command': 'page.update', 'params': {'id': page_id, 'patch': {'seo': {'title': name, 'description': '', 'noindex': True}}}})
            width, height = self.page(key, page_id, root)
            self.commands[size_at] = {'command': 'node.update', 'params': {'id': root, 'patch': {'styles': {
                'position': 'relative', 'width': _px(width), 'min-height': _px(height), 'background': board_pages[page_id]['color'], 'margin': '0'}}}}
            opened.append(page_id)
        self.resolve_flows()
        value = {'pages': board_pages}
        flows = {**(group.get('flows') or {}), **self.flows}
        starts = {**(group.get('starts') or {}), **self.starts}
        if flows:
            value['flows'] = flows
        if starts:
            value['starts'] = starts
        self.commands.append({'command': 'extension.set', 'params': {'group': 'boards', 'value': value}})
        design = (self.site.get('extensions') or {}).get('design') or {}
        fonts = dict(design.get('fonts') or {}) if isinstance(design, dict) else {}
        have = {str(font.get('family', '')).lower() for font in fonts.values() if isinstance(font, dict)}
        for family in sorted(self.families):
            if family.lower() in have or len(fonts) >= 16:
                continue
            src = self.font_url(family)
            if src:
                fonts[_free(_slug(family, 'font', 28), set(fonts))] = {'family': family, 'src': src, 'weight': '100 900', 'display': 'swap'}
            else:
                self.missing_fonts.add(family)
        if fonts != (design.get('fonts') if isinstance(design, dict) else None) and fonts:
            self.commands.append({'command': 'design.set', 'params': {'key': 'fonts', 'value': fonts}})
        if self.mode_choices:
            design = (self.site.get('extensions') or {}).get('design') or {}
            before = design.get('modes') if isinstance(design, dict) and isinstance(design.get('modes'), dict) else {}
            self.commands.append({'command': 'design.set', 'params': {'key': 'modes', 'value': {**before, **self.mode_choices}}})
        return self.tail + self.commands, opened

    def page(self, key: str, page_id: str, root: str) -> tuple:
        boards = self.doc.boards(key)
        if not boards:
            return MIN_W, MIN_H
        spots = []
        for child, dx, dy in boards:
            x, y = _place(self.doc.nodes[child])
            size = self.doc.nodes[child].get('size') or {}
            spots.append((child, x + dx, y + dy, float(size.get('x', 0.0)), float(size.get('y', 0.0))))
        left = min(spot[1] for spot in spots)
        top = min(spot[2] for spot in spots)
        width = height = 0.0
        for child, x, y, w, h in spots:
            bx, by = x - left + MARGIN, y - top + MARGIN
            made = self.element(child, root, {'mode': 'board', 'x': bx, 'y': by}, ({}, {}, (), 0, {}), 0)
            if made:
                self.boards[child] = (made, page_id)
                width, height = max(width, bx + w), max(height, by + h)
                start = self.doc.nodes[child].get('prototypeStartingPoint')
                if isinstance(start, dict) and page_id not in self.starts:
                    self.starts[page_id] = made
        return max(MIN_W, math.ceil(width + EDGE)), max(MIN_H, math.ceil(height + EDGE))

    def symbol_of(self, node: dict) -> str:
        for guid in (node.get('overriddenSymbolID'), (node.get('symbolData') or {}).get('symbolID')):
            key = _key(guid)
            if key in self.doc.nodes:
                return key
        return ''

    def resolved(self, key: str, ctx: tuple) -> dict | None:
        """The layer as drawn: its component's fields under an instance's own, then the overrides and the layout Figma derived."""
        node = self.doc.nodes.get(key) or self.variant_nodes.get(key)
        if node is None:
            return None
        overrides, derived, path, _, props = ctx
        at = path + (key,)
        if path and (at in overrides or at in derived):
            node = _over(node, overrides.get(at, {}))
            node = {**node, **derived.get(at, {})}
        for bound in node.get('componentPropRefs') or []:
            value = props.get(_key((bound or {}).get('defID'))) if isinstance(bound, dict) else None
            if not isinstance(value, dict):
                continue
            field = bound.get('componentPropNodeField')
            if field == 'VISIBLE' and isinstance(value.get('boolValue'), bool):
                node = {**node, 'visible': value['boolValue']}
            elif field == 'TEXT_DATA' and isinstance(value.get('textValue'), dict):
                node = {**node, 'textData': value['textValue']}
            elif field == 'OVERRIDDEN_SYMBOL_ID' and isinstance(value.get('guidValue'), dict):
                node = {**node, 'overriddenSymbolID': value['guidValue']}
        if node.get('type') == 'INSTANCE':
            symbol = self.symbol_of(node)
            if symbol:
                node = _over({name: value for name, value in self.doc.nodes[symbol].items() if name not in OWN}, node)
        for field, names in STYLE_FIELDS:
            style = self.doc.nodes.get(self.doc.ref(node.get(field)))
            if style:
                node = {**node, **{name: style[name] for name in names if name in style}}
        return node

    def element(self, key: str, parent: str, where: dict, ctx: tuple, depth: int) -> str:
        """One layer and everything inside it, in the variable modes it and its ancestors choose."""
        node = self.resolved(key, ctx)
        chosen = {}
        for entry in ((node or {}).get('variableModeBySetMap') or {}).get('entries') or []:
            owner = self.doc.ref(entry.get('variableSetID')) if isinstance(entry, dict) else ''
            if owner:
                chosen[owner] = _key(entry.get('variableModeID'))
        self.mode_stack.append({**(self.mode_stack[-1] if self.mode_stack else {}), **chosen})
        try:
            made = self.draw(key, parent, where, ctx, depth)
        finally:
            self.mode_stack.pop()
        for owner, mode in chosen.items():
            if made and owner in self.collection_of and (owner, mode) in self.mode_of:
                self.mode_choices.setdefault(made, {})[self.collection_of[owner]] = self.mode_of[(owner, mode)]
        return made

    def draw(self, key: str, parent: str, where: dict, ctx: tuple, depth: int) -> str:
        node = self.resolved(key, ctx)
        if node is None:
            return ''
        kind = node.get('type', '')
        if kind in SKIP:
            return ''
        if depth > MAX_TREE or self.budget <= 0:
            self.counts['left'] += 1 + self.doc.count(key)
            return ''
        hidden = node.get('visible') is False
        origin = 'I' + ';'.join(ctx[2] + (key,)) if ctx[2] else key
        matrix = node.get('transform') or {}
        own = tuple(float(matrix.get(name, value)) for name, value in (('m00', 1.0), ('m10', 0.0), ('m01', 0.0), ('m11', 1.0), ('m02', 0.0), ('m12', 0.0)))
        frame = (*own[:4], 0.0, 0.0) if where['mode'] == 'board' else _compose(where.get('frame', IDENTITY), own)
        if kind in VECTORS and kind != 'BOOLEAN_OPERATION' or (kind == 'BOOLEAN_OPERATION' and node.get('fillGeometry')):
            made = self.vector(node, parent, where, hidden)
            if made:
                self.origin[made] = origin
                self.expect(made, frame, node)
            return made
        size = node.get('size') or {}
        w, h = float(size.get('x', 0.0)), float(size.get('y', 0.0))
        styles = self.box(node, where, w, h)
        tag, text, attrs, runs = 'div', '', {}, []
        if kind in ('TEXT', 'TEXT_PATH'):
            tag = 'p'
            text, runs = self.characters(node)
            self.text(node, styles)
            link = (node.get('hyperlink') or {}).get('url', '')
            if isinstance(link, str) and re.match(r'^https?://[^\s"<>]{1,2000}$', link):
                tag, attrs = 'a', {'href': link}
        fills = [paint for paint in node.get('fillPaints') or [] if isinstance(paint, dict) and paint.get('visible') is not False]
        image = next((paint for paint in reversed(fills) if paint.get('type') == 'IMAGE'), None)
        kids = self.doc.kids(key) if tag == 'div' else []
        inner = ctx
        if kind == 'INSTANCE' and not kids:
            kids, inner = self.instance(node, ctx, key)
        if tag == 'div':
            self.fill(node, [paint for paint in fills if paint is not image], styles)
        src = ''
        if image is not None:
            src = self.image_url(bytes((image.get('image') or {}).get('hash') or b'').hex())
            if not src:
                self.counts['images'] += 1
        crop = image is not None and image.get('imageScaleMode') == 'STRETCH' and _invert(image.get('transform') or {}) is not None
        if src and kind in SHAPES and not kids and len(fills) == 1 and not crop:
            tag, attrs = 'img', {'src': src, 'alt': ''}
            styles['object-fit'] = FIT.get(image.get('imageScaleMode', 'FILL'), 'cover')
            styles['max-width'] = 'none'
            src = ''
        if kind in ('FRAME', 'SYMBOL', 'INSTANCE') and not node.get('frameMaskDisabled'):
            styles['overflow'] = 'hidden'
        if kind == 'ELLIPSE':
            styles['border-radius'] = '50%'
        if hidden:
            styles['display'] = 'none'
        overlay = styles.pop('__stroke', None)
        plan = {}
        if kind in ('FRAME', 'SYMBOL', 'INSTANCE') and node.get('stackMode') in ('HORIZONTAL', 'VERTICAL') and self.flowable(node):
            plan = self.flow_plan(node, kids, inner, styles)
        url = self.url_of(node) if tag == 'div' else ''
        if url:
            styles.setdefault('display', 'block')
        id_ = self.add(parent, 'a' if url else tag, node.get('name') or kind.title(), text, {'href': url} if url else attrs, styles)
        self.origin[id_] = origin
        self.expect(id_, frame, node)
        self.ids.setdefault(key, id_)
        self.interactions(node, id_)
        if src:
            self.image_fill(id_, image, src, w, h, crop)
        line = self.add(id_, 'span', 'Lines', '', {}, {'display': 'block'}) if runs and styles.get('display') == 'flex' else id_
        for run_text, run_styles, link in runs:
            if self.budget <= 0:
                self.counts['left'] += 1
                break
            self.add(line, 'a' if link else 'span', 'Text', run_text, {'href': link} if link else {}, run_styles)
        self.children(node, kind, id_, kids, inner, depth, plan, frame)
        if overlay and tag == 'div':
            self.add(id_, 'div', 'Stroke', '', {}, overlay)
        self.variants(key, node, id_, parent, where, ctx, depth)
        return id_

    def variants(self, key: str, node: dict, id_: str, parent: str, where: dict, ctx: tuple, depth: int):
        """Interactive components: each variant a hover or click changes this layer to is drawn hidden right after it, placed the
        same way, and a swap flow shows it in this layer's place. Variants of one group are drawn once and point back at each other."""
        swaps = []
        for interaction in node.get('prototypeInteractions') or []:
            if not isinstance(interaction, dict):
                continue
            event = interaction.get('event') or {}
            trigger = TRIGGERS.get(event.get('interactionType'))
            for action in interaction.get('actions') or []:
                if trigger and isinstance(action, dict) and action.get('navigationType') == 'SWAP_STATE' and action.get('connectionType') == 'INTERNAL_NODE':
                    swaps.append((trigger, event, action))
        if not swaps:
            return
        group = self.swap_groups.get(key) or {(self.symbol_of(node) if node.get('type') == 'INSTANCE' else key): id_}
        for trigger, event, action in swaps:
            target = _key(action.get('transitionNodeID'))
            symbol = self.doc.nodes.get(target)
            if target not in group:
                if not symbol or symbol.get('type') != 'SYMBOL' or len(group) >= 16 or self.budget <= 1 + self.doc.count(target):
                    self.counts['flows'] += 1
                    continue
                synthetic = f'{key}~{target}'
                own = {name: value for name, value in node.items() if name in OWN and name not in ('symbolData', 'derivedSymbolData', 'overriddenSymbolID', 'prototypeInteractions', 'guid')}
                for name in ('componentPropAssignments', 'variableModeBySetMap'):
                    if name in node:
                        own[name] = node[name]
                base = self.doc.nodes.get(self.symbol_of(node) if node.get('type') == 'INSTANCE' else key) or {}
                if (base.get('size') or {}) == (node.get('size') or {}) and 'size' in symbol:
                    own['size'] = symbol['size']
                own.update({'type': 'INSTANCE', 'name': symbol.get('name') or node.get('name') or 'Variant', 'symbolData': {'symbolID': action['transitionNodeID']}, 'visible': False})
                self.variant_nodes[synthetic] = own
                self.swap_groups[synthetic] = group
                group[target] = ''
                made = self.element(synthetic, parent, where, ctx, depth)
                if not made:
                    del group[target]
                    self.counts['flows'] += 1
                    continue
                group[target] = made
            self.pending.append((id_, trigger, event, {**action, '__variant': (group, target)}))

    def expect(self, id_: str, frame: tuple, node: dict):
        """With `track` on, where Figma's own transforms put this element's box on its board, for checking the drawing."""
        if self.track:
            size = node.get('size') or {}
            w, h = float(size.get('x', 0.0)), float(size.get('y', 0.0))
            a, b, c, d, e, f = frame
            xs = [a * x + c * y + e for x, y in ((0, 0), (w, 0), (0, h), (w, h))]
            ys = [b * x + d * y + f for x, y in ((0, 0), (w, 0), (0, h), (w, h))]
            self.expected[id_] = (min(xs), min(ys), max(xs) - min(xs), max(ys) - min(ys))

    def children(self, node: dict, kind: str, id_: str, kids: list, ctx: tuple, depth: int, plan: dict, frame: tuple = None):
        stack = node.get('stackMode') if kind in ('FRAME', 'SYMBOL', 'INSTANCE') else None
        if stack in ('HORIZONTAL', 'VERTICAL') and not self.flowable(node):
            stack = None
        cells = self.grid_cells(node) if stack == 'GRID' else None
        reverse = stack in ('HORIZONTAL', 'VERTICAL') and bool(node.get('stackReverseZIndex'))
        host = id_
        for index, child in enumerate(kids):
            child_node = self.resolved(child, ctx)
            if child_node is None:
                continue
            if child_node.get('mask') and child_node.get('visible') is not False:
                clip = self.clip(child_node)
                if clip:
                    host = self.add(id_, 'div', str(child_node.get('name') or 'Mask'), '', {}, {
                        'position': 'absolute', 'left': '0', 'top': '0', 'width': '100%', 'height': '100%', **clip})
                else:
                    self.counts['masks'] += 1
                continue
            absolute = child_node.get('stackPositioning') == 'ABSOLUTE' or host != id_
            if stack in ('HORIZONTAL', 'VERTICAL') and not absolute:
                mode = {'mode': 'flow', 'axis': stack, 'strokes': bool(node.get('bordersTakeSpace')), 'plan': plan.get(child, {})}
                if reverse:
                    mode['z'] = len(kids) - index
                matrix = child_node.get('transform') or {}
                if max(abs(float(matrix.get('m00', 1.0)) - 1), abs(float(matrix.get('m01', 0.0))), abs(float(matrix.get('m10', 0.0))), abs(float(matrix.get('m11', 1.0)) - 1)) > 1e-4:
                    slot = self.slot(child_node, id_, mode)
                    if slot:
                        self.element(child, slot[0], {'mode': 'slot', 'x': slot[1], 'y': slot[2], 'frame': frame}, ctx, depth + 1)
                        continue
            elif cells is not None and not absolute:
                mode = {'mode': 'grid', 'cells': cells}
            else:
                mode = {'mode': 'absolute'}
            mode['frame'] = frame or IDENTITY
            self.element(child, host, mode, ctx, depth + 1)

    def slot(self, node: dict, parent: str, mode: dict) -> tuple | None:
        """A turned or flipped layer in auto layout takes the room of its bounding box, as in Figma: a slot of that size in the
        flow, with the layer placed inside it by its own matrix."""
        size = node.get('size') or {}
        w, h = float(size.get('x', 0.0)), float(size.get('y', 0.0))
        matrix = node.get('transform') or {}
        a, b, c, d = (float(matrix.get(name, value)) for name, value in (('m00', 1.0), ('m10', 0.0), ('m01', 0.0), ('m11', 1.0)))
        xs = [a * x + c * y for x, y in ((0, 0), (w, 0), (0, h), (w, h))]
        ys = [b * x + d * y for x, y in ((0, 0), (w, 0), (0, h), (w, h))]
        if not all(math.isfinite(v) for v in xs + ys):
            return None
        styles = {'position': 'relative', 'width': _px(max(xs) - min(xs)), 'height': _px(max(ys) - min(ys)), 'flex-shrink': '0'}
        self.flow_margins(node, mode, styles)
        if node.get('visible') is False:
            styles['display'] = 'none'
        return self.add(parent, 'div', str(node.get('name') or 'Layer'), '', {}, styles), -min(xs), -min(ys)

    def instance(self, node: dict, ctx: tuple, key: str) -> tuple:
        overrides, derived, path, symbols, outer = ctx
        symbol = self.symbol_of(node)
        if not symbol or symbols >= MAX_SYMBOL_DEPTH:
            return [], ctx
        props: dict = {}
        owner = self.doc.nodes[symbol]
        holders = [owner, self.doc.nodes.get(_key((owner.get('parentIndex') or {}).get('guid')), {})]
        for holder in holders:
            for definition in holder.get('componentPropDefs') or []:
                if isinstance(definition, dict) and isinstance(definition.get('initialValue'), dict):
                    props.setdefault(_key(definition.get('id')), definition['initialValue'])
        for assignment in node.get('componentPropAssignments') or []:
            if not isinstance(assignment, dict):
                continue
            target = _key(assignment.get('defID'))
            linked = _key(((((assignment.get('varValue') or {}).get('value') or {}).get('propRefValue') or {}).get('defId')))
            if linked and linked in outer:
                props[target] = outer[linked]
            elif isinstance(assignment.get('value'), dict):
                props[target] = assignment['value']
        inner = path + (key,)
        over, made = dict(overrides), dict(derived)
        for source, target in (((node.get('symbolData') or {}).get('symbolOverrides') or [], over), (node.get('derivedSymbolData') or [], made)):
            for change in source:
                if not isinstance(change, dict):
                    continue
                guids = [_key(guid) for guid in ((change.get('guidPath') or {}).get('guids') or [])]
                if not guids or not all(guids):
                    continue
                fields = {name: value for name, value in change.items() if name not in ('guid', 'guidPath', 'parentIndex', 'type', 'phase')}
                if fields:
                    target.setdefault(inner + tuple(guids), fields)
        return self.doc.kids(symbol), (over, made, inner, symbols + 1, props)

    def add(self, parent: str, tag: str, name: str, text: str, attrs: dict, styles: dict) -> str:
        id_ = self.fresh('el')
        self.budget -= 1
        clean = {name: value for name, value in styles.items() if value not in ('', None)}
        self.commands.append({'command': 'node.add', 'params': {'parent': parent, 'node': {
            'id': id_, 'tag': tag, 'name': str(name)[:200], 'text': text, 'attrs': attrs, 'styles': clean}}})
        return id_

    def box(self, node: dict, where: dict, w: float, h: float) -> dict:
        styles: dict = {'box-sizing': 'border-box'}
        mode = where['mode']
        if mode in ('board', 'slot', 'absolute'):
            x, y = (where['x'], where['y']) if mode in ('board', 'slot') else _place(node)
            styles.update({'position': 'absolute', 'left': _px(x), 'top': _px(y), 'width': _px(w), 'height': _px(h)})
            matrix = node.get('transform') or {}
            a, b, c, d = (float(matrix.get(name, value)) for name, value in (('m00', 1.0), ('m10', 0.0), ('m01', 0.0), ('m11', 1.0)))
            if max(abs(a - 1), abs(b), abs(c), abs(d - 1)) > 1e-4 and all(math.isfinite(v) for v in (a, b, c, d)):
                styles.update({'transform-origin': '0 0', 'transform': 'matrix(' + ', '.join('0' if abs(v) < 5e-7 else f'{v:.6f}'.rstrip('0').rstrip('.') for v in (a, b, c, d)) + ', 0, 0)'})
        elif mode == 'grid':
            columns, rows = where['cells']
            column, row = _key(node.get('gridColumnAnchor')), _key(node.get('gridRowAnchor'))
            styles.update({'position': 'relative', 'width': _px(w), 'height': _px(h), 'justify-self': 'start', 'align-self': 'start'})
            if column in columns:
                styles['grid-column'] = f"{columns.index(column) + 1} / span {max(1, int(node.get('gridColumnSpan') or 1))}"
            if row in rows:
                styles['grid-row'] = f"{rows.index(row) + 1} / span {max(1, int(node.get('gridRowSpan') or 1))}"
            if node.get('stackChildAlignSelf') == 'STRETCH':
                styles['align-self'] = 'stretch'
                styles.pop('height')
        else:
            row = where['axis'] == 'HORIZONTAL'
            styles.update({'position': 'relative', 'width': _px(w), 'height': _px(h), 'flex-shrink': '0'})
            self.flow_margins(node, where, styles)
            if float(node.get('stackChildPrimaryGrow') or 0) > 0:
                styles['flex-grow'] = '1'
        opacity = node.get('opacity')
        if isinstance(opacity, (int, float)) and opacity < 0.999:
            styles['opacity'] = _num(max(0.0, opacity))
        if node.get('blendMode') in BLENDS:
            styles['mix-blend-mode'] = node['blendMode'].lower().replace('_', '-')
        stack = node.get('stackMode')
        if stack == 'GRID' and node.get('type') in ('FRAME', 'SYMBOL', 'INSTANCE'):
            styles['display'] = 'grid'
            styles['column-gap'] = _px(float(node.get('gridColumnGap') or 0))
            styles['row-gap'] = _px(float(node.get('gridRowGap') or 0))
            self.grid_cells(node, styles)
            self.padding(node, styles)
        if stack in ('HORIZONTAL', 'VERTICAL') and node.get('type') in ('FRAME', 'SYMBOL', 'INSTANCE') and self.flowable(node):
            justify = node.get('stackPrimaryAlignItems', 'MIN')
            styles.update({'display': 'flex', 'flex-direction': 'row' if stack == 'HORIZONTAL' else 'column',
                           'justify-content': JUSTIFY.get(justify, 'flex-start'), 'align-items': ALIGN.get(node.get('stackCounterAlignItems', 'MIN'), 'flex-start')})
            if not JUSTIFY.get(justify, '').startswith('space-'):
                styles['column-gap' if stack == 'HORIZONTAL' else 'row-gap'] = _px(max(0.0, float(node.get('stackSpacing') or 0)))
            if node.get('stackWrap') == 'WRAP':
                styles['flex-wrap'] = 'wrap'
                counter = node.get('stackCounterSpacing')
                if isinstance(counter, (int, float)) and math.isfinite(counter):
                    styles['row-gap' if stack == 'HORIZONTAL' else 'column-gap'] = _px(max(0.0, counter))
                else:
                    styles['align-content'] = 'space-between'
            self.padding(node, styles)
        self.corners(node, styles)
        self.effects(node, styles)
        self.stroke(node, styles)
        return styles

    def flow_margins(self, node: dict, where: dict, styles: dict):
        """The margins of a layer in auto layout: the room its stroke takes when the parent includes strokes, plus the
        offsets the parent's plan gives it where CSS flexbox alone would place it elsewhere than Figma did."""
        row = where['axis'] == 'HORIZONTAL'
        room = self.stroke_room(node) if where.get('strokes') else [0.0] * 4
        plan = where.get('plan') or {}
        if 'main' in plan:
            room[3 if row else 0] += plan['main']
        if 'cross' in plan:
            room[0 if row else 3] += plan['cross']
            styles['align-self'] = 'flex-start'
        if any(room):
            styles['margin'] = ' '.join(_px(v) for v in room)
        if 'z' in where:
            styles['z-index'] = str(where['z'])

    def flow_plan(self, node: dict, kids: list, ctx: tuple, styles: dict) -> dict:
        """Where CSS flexbox would put each child of an auto layout frame, checked against where Figma put it. When the main
        axis differs anywhere (overflowing space-between, negative gaps, Figma's own rounding), the frame keeps its children by
        explicit margins from a plain start; a child whose cross position differs gets its own. Returns the per-child offsets."""
        row = node.get('stackMode') == 'HORIZONTAL'
        size = node.get('size') or {}
        width, height = float(size.get('x', 0.0)), float(size.get('y', 0.0))
        top, right, bottom, left = (float(v[:-2]) for v in styles.get('padding', '0px 0px 0px 0px').split())
        items = []
        for child in kids:
            child_node = self.resolved(child, ctx)
            if child_node is None or child_node.get('type') in SKIP:
                continue
            if child_node.get('mask'):
                return {}
            if child_node.get('visible') is False or child_node.get('stackPositioning') == 'ABSOLUTE':
                continue
            box = _bounds(child_node)
            if box is None:
                return {}
            room = self.stroke_room(child_node) if node.get('bordersTakeSpace') else [0.0] * 4
            items.append((child, box, room))
        if not items or node.get('stackWrap') == 'WRAP':
            return {}
        start, inner = (left, width - left - right) if row else (top, height - top - bottom)
        cross_start, cross_inner = (top, height - top - bottom) if row else (left, width - left - right)
        outer = [(box[2] + room[3] + room[1]) if row else (box[3] + room[0] + room[2]) for _, box, room in items]
        actual = [(box[0] - room[3]) if row else (box[1] - room[0]) for _, box, room in items]
        justify = styles.get('justify-content', 'flex-start')
        gap = 0.0 if justify.startswith('space-') else max(0.0, float(node.get('stackSpacing') or 0))
        count = len(items)
        free = inner - sum(outer) - gap * (count - 1)
        offset, step = 0.0, gap
        if justify == 'center' or (justify in ('space-around', 'space-evenly') and free < 0):
            offset = free / 2
        elif justify == 'flex-end':
            offset = free
        elif justify == 'space-between' and free > 0 and count > 1:
            step = free / (count - 1)
        elif justify == 'space-around' and free > 0:
            offset, step = free / count / 2, free / count
        elif justify == 'space-evenly' and free > 0:
            offset = step = free / (count + 1)
        predicted, at = [], start + offset
        for length in outer:
            predicted.append(at)
            at += length + step
        plan: dict = {}
        gaps = [actual[i + 1] - actual[i] - outer[i] for i in range(count - 1)]
        uniform = not gaps or max(gaps) - min(gaps) <= 2.0
        if uniform and any(abs(p - a) > 0.5 for p, a in zip(predicted, actual)):
            styles['justify-content'] = 'flex-start'
            styles['column-gap' if row else 'row-gap'] = '0px'
            end = start
            for (child, _, _), length, position in zip(items, outer, actual):
                plan[child] = {'main': position - end}
                end = position + length
        align = styles.get('align-items', 'flex-start')
        for child, box, room in items:
            length = (box[3] + room[0] + room[2]) if row else (box[2] + room[3] + room[1])
            real = (box[1] - room[0]) if row else (box[0] - room[3])
            guess = cross_start + {'center': (cross_inner - length) / 2, 'flex-end': cross_inner - length}.get(align, 0.0)
            if align == 'baseline' or abs(guess - real) > 0.5:
                plan.setdefault(child, {})['cross'] = real - cross_start
        return plan

    def flowable(self, node: dict) -> bool:
        """Whether CSS flexbox can hold this auto layout frame as Figma draws it: Figma lets padding exceed the frame and
        children overflow it, CSS grows the box instead, so such a frame keeps its children where Figma placed them."""
        styles: dict = {}
        self.padding(node, styles)
        top, right, bottom, left = (float(v[:-2]) for v in styles.get('padding', '0px 0px 0px 0px').split())
        size = node.get('size') or {}
        return left + right <= float(size.get('x', 0.0)) + 0.5 and top + bottom <= float(size.get('y', 0.0)) + 0.5

    def stroke_room(self, node: dict) -> list:
        """How far a layer's stroke reaches outside its box on each side (top, right, bottom, left), which an auto layout parent
        that includes strokes in layout keeps free: all of an outside stroke, half of a centred one."""
        if node.get('type') in ('TEXT', 'LINE') or not any(isinstance(p, dict) and p.get('visible') is not False for p in node.get('strokePaints') or []):
            return [0.0] * 4
        share = {'OUTSIDE': 1.0, 'CENTER': 0.5}.get(node.get('strokeAlign', 'INSIDE'), 0.0)
        even = float(node.get('strokeWeight') or 0)
        sides = [float(node.get(name, even) or 0) if node.get('borderStrokeWeightsIndependent') else even
                 for name in ('borderTopWeight', 'borderRightWeight', 'borderBottomWeight', 'borderLeftWeight')]
        return [share * side for side in sides]

    def padding(self, node: dict, styles: dict):
        left = float(node.get('stackHorizontalPadding') or 0)
        top = float(node.get('stackVerticalPadding') or 0)
        right = float(node.get('stackPaddingRight') or 0)
        bottom = float(node.get('stackPaddingBottom') or 0)
        stroked = any(isinstance(paint, dict) and paint.get('visible') is not False for paint in node.get('strokePaints') or [])
        if node.get('bordersTakeSpace') and stroked:
            even = float(node.get('strokeWeight') or 0)
            share = {'INSIDE': 1.0, 'CENTER': 0.5}.get(node.get('strokeAlign', 'INSIDE'), 0.0)
            sides = [share * (float(node.get(name, even) or 0) if node.get('borderStrokeWeightsIndependent') else even)
                     for name in ('borderTopWeight', 'borderRightWeight', 'borderBottomWeight', 'borderLeftWeight')]
            top, right, bottom, left = top + sides[0], right + sides[1], bottom + sides[2], left + sides[3]
        if left or top or right or bottom:
            styles['padding'] = ' '.join(_px(v) for v in (top, right, bottom, left))

    def grid_cells(self, node: dict, styles: dict | None = None) -> tuple:
        """The grid's column and row track ids in order; with `styles`, also its template from the tracks' sizing."""
        def size(entry: dict) -> str:
            kind, value = entry.get('type'), float(entry.get('value') or 0)
            return f'{_num(value or 1)}fr' if kind == 'FLEX' else _px(value) if kind == 'FIXED' else 'auto'

        def tracks(order: str, sizing: str) -> tuple:
            ordered = sorted((str(entry.get('position', '')), _key(entry.get('id'))) for entry in ((node.get(order) or {}).get('entries') or []) if isinstance(entry, dict))
            sizes = {_key(entry.get('id')): entry.get('trackSize') or {} for entry in ((node.get(sizing) or {}).get('entries') or []) if isinstance(entry, dict)}
            template = []
            for _, track in ordered:
                low, high = (sizes.get(track) or {}).get('minSizing'), (sizes.get(track) or {}).get('maxSizing') or {}
                last = size(high)
                first = size(low) if isinstance(low, dict) and low else last
                template.append(last if first == last or first.endswith('fr') else f'minmax({first}, {last})')
            return [track for _, track in ordered], template
        columns, column_template = tracks('gridColumns', 'gridColumnsSizing')
        rows, row_template = tracks('gridRows', 'gridRowsSizing')
        if styles is not None:
            if column_template:
                styles['grid-template-columns'] = ' '.join(column_template)
            if row_template:
                styles['grid-template-rows'] = ' '.join(row_template)
        return columns, rows

    def corners(self, node: dict, styles: dict):
        if node.get('rectangleCornerRadiiIndependent'):
            radii = [float(node.get(name) or 0) for name in ('rectangleTopLeftCornerRadius', 'rectangleTopRightCornerRadius',
                                                            'rectangleBottomRightCornerRadius', 'rectangleBottomLeftCornerRadius')]
            if any(radii):
                styles['border-radius'] = ' '.join(_px(v) for v in radii)
        elif float(node.get('cornerRadius') or 0) > 0:
            styles['border-radius'] = _px(float(node['cornerRadius']))

    def color_of(self, paint: dict) -> str:
        """A solid paint's colour. A paint bound to a variable uses the variable: as `var(--token)` when it was imported and the
        paint is opaque, else its value in the mode the layer is in. The colour stored beside the binding can be stale."""
        alias = self.doc.ref(((paint.get('colorVar') or {}).get('value') or {}).get('alias'))
        opacity = paint.get('opacity', 1.0)
        opacity = float(opacity) if isinstance(opacity, (int, float)) else 1.0
        if alias in self.tokens and opacity >= 0.999:
            return f'var(--{self.tokens[alias]})'
        resolved = self.resolve(alias) if alias else None
        if isinstance(resolved, dict):
            return _rgba(resolved, opacity)
        return _rgba(paint.get('color') or {}, opacity)

    def resolve(self, variable: str, depth: int = 0):
        """A variable's raw value (a colour dict or a number) in the mode the layer being converted is in."""
        node = self.doc.nodes.get(variable)
        if node is None or depth > 8:
            return None
        owner = self.doc.ref(node.get('variableSetID'))
        modes = self.set_modes.get(owner) or []
        mode = self.mode_stack[-1].get(owner) if self.mode_stack else None
        entries = {_key(entry.get('modeID')): entry.get('variableData') or {}
                   for entry in ((node.get('variableDataValues') or {}).get('entries') or []) if isinstance(entry, dict)}
        data = entries.get(mode or '') or (entries.get(modes[0]) if modes else None) or next(iter(entries.values()), None)
        inner = (data or {}).get('value') or {}
        target = self.doc.ref(inner.get('alias'))
        if target:
            return self.resolve(target, depth + 1)
        if isinstance(inner.get('colorValue'), dict):
            return inner['colorValue']
        number = inner.get('floatValue')
        return number if isinstance(number, (int, float)) and math.isfinite(number) else None

    def gradient(self, paint: dict, w: float, h: float) -> str:
        inverse = _invert(paint.get('transform') or {})
        stops = [stop for stop in paint.get('stops') or [] if isinstance(stop, dict)]
        if inverse is None or len(stops) < 2:
            return ''
        opacity = float(paint.get('opacity', 1.0)) if isinstance(paint.get('opacity', 1.0), (int, float)) else 1.0
        kind = paint.get('type')
        if kind == 'GRADIENT_LINEAR':
            (sx, sy), (ex, ey) = inverse(0.0, 0.5), inverse(1.0, 0.5)
            sx, sy, ex, ey = sx * w, sy * h, ex * w, ey * h
            dx, dy = ex - sx, ey - sy
            if abs(dx) < 1e-6 and abs(dy) < 1e-6:
                return ''
            angle = math.atan2(dx, -dy)
            ux, uy = math.sin(angle), -math.cos(angle)
            length = abs(w * ux) + abs(h * uy) or 1.0
            cx, cy = w / 2, h / 2
            parts = []
            for stop in stops:
                t = float(stop.get('position', 0.0))
                px_, py_ = sx + t * dx, sy + t * dy
                at = 0.5 + ((px_ - cx) * ux + (py_ - cy) * uy) / length
                parts.append(f"{_rgba(stop.get('color') or {}, opacity)} {_num(at * 100)}%")
            return f"linear-gradient({_num(math.degrees(angle) % 360)}deg, {', '.join(parts)})"
        (cx, cy), (rx_x, rx_y), (ry_x, ry_y) = inverse(0.5, 0.5), inverse(1.0, 0.5), inverse(0.5, 1.0)
        cx, cy = cx * w, cy * h
        rx = math.hypot(rx_x * w - cx, rx_y * h - cy)
        ry = math.hypot(ry_x * w - cx, ry_y * h - cy)
        parts = [f"{_rgba(stop.get('color') or {}, opacity)} {_num(float(stop.get('position', 0.0)) * 100)}%" for stop in stops]
        if kind == 'GRADIENT_ANGULAR':
            turn = math.degrees(math.atan2(rx_y * h - cy, rx_x * w - cx)) + 90
            return f"conic-gradient(from {_num(turn % 360)}deg at {_px(cx)} {_px(cy)}, {', '.join(parts)})"
        return f"radial-gradient(ellipse {_px(rx)} {_px(ry)} at {_px(cx)} {_px(cy)}, {', '.join(parts)})"

    def fill(self, node: dict, fills: list, styles: dict):
        size = node.get('size') or {}
        w, h = float(size.get('x', 0.0)), float(size.get('y', 0.0))
        layers = []
        for paint in reversed(fills):
            kind = paint.get('type')
            if kind == 'SOLID':
                layers.append(('solid', self.color_of(paint)))
            elif kind and kind.startswith('GRADIENT_'):
                made = self.gradient(paint, w, h)
                if made:
                    layers.append(('image', made))
        if not layers:
            return
        last = len(layers) - 1
        styles['background'] = ', '.join(value if kind == 'image' or index == last else f'linear-gradient({value}, {value})'
                                         for index, (kind, value) in enumerate(layers))

    def stroke(self, node: dict, styles: dict):
        paints = [paint for paint in node.get('strokePaints') or [] if isinstance(paint, dict) and paint.get('visible') is not False and paint.get('type') == 'SOLID']
        weight = float(node.get('strokeWeight') or 0)
        if not paints or node.get('type') == 'TEXT':
            return
        color = self.color_of(paints[-1])
        dashed = bool(node.get('dashPattern'))
        if node.get('borderStrokeWeightsIndependent'):
            overlay = {'position': 'absolute', 'left': '0', 'top': '0', 'width': '100%', 'height': '100%', 'box-sizing': 'border-box',
                       'border-radius': 'inherit', 'pointer-events': 'none'}
            for side, name in (('top', 'borderTopWeight'), ('right', 'borderRightWeight'), ('bottom', 'borderBottomWeight'), ('left', 'borderLeftWeight')):
                value = float(node.get(name) or 0)
                if value > 0:
                    overlay[f'border-{side}'] = f"{_px(value)} {'dashed' if dashed else 'solid'} {color}"
            styles['__stroke'] = overlay
            return
        if weight <= 0:
            return
        align = node.get('strokeAlign', 'INSIDE')
        styles['outline'] = f"{_px(weight)} {'dashed' if dashed else 'solid'} {color}"
        styles['outline-offset'] = _px(-weight if align == 'INSIDE' else -weight / 2 if align == 'CENTER' else 0)

    def effects(self, node: dict, styles: dict):
        shadows, filters, backdrop = [], [], []
        text = node.get('type') == 'TEXT'
        for effect in node.get('effects') or []:
            if not isinstance(effect, dict) or effect.get('visible') is False:
                continue
            kind = effect.get('type')
            radius = float(effect.get('radius') or 0)
            if kind in ('DROP_SHADOW', 'INNER_SHADOW'):
                offset = effect.get('offset') or {}
                color = _rgba(effect.get('color') or {})
                x, y = _px(float(offset.get('x', 0))), _px(float(offset.get('y', 0)))
                if text:
                    if kind == 'DROP_SHADOW':
                        shadows.append(f'{x} {y} {_px(radius)} {color}')
                    continue
                spread = _px(float(effect.get('spread') or 0))
                shadows.append(f"{'inset ' if kind == 'INNER_SHADOW' else ''}{x} {y} {_px(radius)} {spread} {color}")
            elif kind == 'FOREGROUND_BLUR':
                filters.append(f'blur({_px(radius / 2)})')
            elif kind == 'BACKGROUND_BLUR':
                backdrop.append(f'blur({_px(radius / 2)})')
        if shadows:
            styles['text-shadow' if text else 'box-shadow'] = ', '.join(shadows)
        if filters:
            styles['filter'] = ' '.join(filters)
        if backdrop:
            styles['backdrop-filter'] = ' '.join(backdrop)

    def type_styles(self, node: dict, w: float, h: float) -> dict:
        """The character look of a text layer, or of one style run of it: font, size, spacing, case, decoration, colour."""
        styles: dict = {}
        font = node.get('fontName') or {}
        family = _family(str(font.get('family', '')))
        if family:
            styles['font-family'] = family
            self.families.add(str(font.get('family', '')))
        style = str(font.get('style', '')).lower().replace(' ', '').replace('-', '')
        styles['font-weight'] = str(next((value for word, value in WEIGHTS if word in style), 400))
        styles['font-style'] = 'italic' if 'italic' in style or 'oblique' in style else 'normal'
        size = float(node.get('fontSize') or 0)
        if size > 0:
            styles['font-size'] = _px(size)
        line = node.get('lineHeight') or {}
        value, units = float(line.get('value') or 0), line.get('units')
        if units == 'PIXELS' and value > 0:
            styles['line-height'] = _px(value)
        elif units == 'PERCENT' and value > 0 and abs(value - 100) > 0.01:
            styles['line-height'] = _num(value) + '%'
        elif units == 'RAW' and value > 0:
            styles['line-height'] = _num(value)
        else:
            styles['line-height'] = 'normal'
        spacing = node.get('letterSpacing') or {}
        amount = float(spacing.get('value') or 0)
        styles['letter-spacing'] = (_num(amount / 100) + 'em' if spacing.get('units') == 'PERCENT' else _px(amount)) if amount else 'normal'
        styles['text-transform'] = {'UPPER': 'uppercase', 'LOWER': 'lowercase', 'TITLE': 'capitalize'}.get(node.get('textCase', 'ORIGINAL'), 'none')
        if node.get('textCase') == 'SMALL_CAPS':
            styles['font-variant-caps'] = 'small-caps'
        styles['text-decoration'] = {'UNDERLINE': 'underline', 'STRIKETHROUGH': 'line-through'}.get(node.get('textDecoration', 'NONE'), 'none')
        fills = [paint for paint in node.get('fillPaints') or [] if isinstance(paint, dict) and paint.get('visible') is not False]
        top = fills[-1] if fills else None
        if top is not None and top.get('type') == 'SOLID':
            styles['color'] = self.color_of(top)
        elif top is not None and str(top.get('type', '')).startswith('GRADIENT_'):
            made = self.gradient(top, w, h)
            if made:
                styles.update({'background': made, '-webkit-background-clip': 'text', 'background-clip': 'text', '-webkit-text-fill-color': 'transparent'})
        elif top is not None:
            self.counts['paints'] += 1
        return styles

    def text(self, node: dict, styles: dict):
        size = node.get('size') or {}
        styles.update(self.type_styles(node, float(size.get('x', 0.0)), float(size.get('y', 0.0))))
        align = {'CENTER': 'center', 'RIGHT': 'right', 'JUSTIFIED': 'justify'}.get(node.get('textAlignHorizontal', 'LEFT'))
        if align:
            styles['text-align'] = align
        vertical = node.get('textAlignVertical', 'TOP')
        if vertical in ('CENTER', 'BOTTOM'):
            styles.update({'display': 'flex', 'flex-direction': 'column', 'justify-content': 'center' if vertical == 'CENTER' else 'flex-end'})
        styles['white-space'] = 'pre' if node.get('textAutoResize') == 'WIDTH_AND_HEIGHT' else 'pre-wrap'
        if node.get('textTruncation') == 'ENDING':
            styles.update({'overflow': 'hidden', 'text-overflow': 'ellipsis'})
        styles.setdefault('margin', '0')

    def characters(self, node: dict) -> tuple:
        """The text of a layer, or, when it mixes styles or has list lines, '' and one run per style with what differs from the layer."""
        data = node.get('textData') or {}
        chars = str(data.get('characters', ''))[:100000]
        ids = [value if isinstance(value, int) else 0 for value in (data.get('characterStyleIDs') or [])]
        table = {entry['styleID']: entry for entry in data.get('styleOverrideTable') or [] if isinstance(entry, dict) and isinstance(entry.get('styleID'), int)}
        kinds = [str(line.get('lineType', 'PLAIN')) for line in data.get('lines') or [] if isinstance(line, dict)]
        listed = any(kind in ('ORDERED_LIST', 'UNORDERED_LIST') for kind in kinds)
        if not listed and not any(ids[:len(chars) * 2]):
            return chars, []
        pieces: list = []
        unit = line = number = 0
        start = True
        for char in chars:
            style = ids[unit] if unit < len(ids) else 0
            if start and listed:
                kind = kinds[line] if line < len(kinds) else 'PLAIN'
                number = number + 1 if kind == 'ORDERED_LIST' else 0
                prefix = '• ' if kind == 'UNORDERED_LIST' else f'{number}. ' if kind == 'ORDERED_LIST' else ''
                if prefix:
                    pieces.append([style, prefix])
            start = False
            if pieces and pieces[-1][0] == style:
                pieces[-1][1] += char
            else:
                pieces.append([style, char])
            unit += 2 if ord(char) > 0xFFFF else 1
            if char == '\n':
                line += 1
                start = True
        size = node.get('size') or {}
        w, h = float(size.get('x', 0.0)), float(size.get('y', 0.0))
        base = self.type_styles(node, w, h)
        runs = []
        for style, text in pieces:
            change = table.get(style) or {}
            merged = {**node, **{name: value for name, value in change.items() if name not in ('guid', 'styleID', 'textData')}}
            own = self.type_styles(merged, w, h)
            link = (change.get('hyperlink') or {}).get('url', '') if isinstance(change.get('hyperlink'), dict) else ''
            link = link if isinstance(link, str) and re.match(r'^https?://[^\s"<>]{1,2000}$', link) else ''
            if runs and runs[-1][1] == {k: v for k, v in own.items() if base.get(k) != v} and runs[-1][2] == link:
                runs[-1][0] += text
                continue
            runs.append([text, {k: v for k, v in own.items() if base.get(k) != v}, link])
        return '', [tuple(run) for run in runs]

    def vector(self, node: dict, parent: str, where: dict, hidden: bool) -> str:
        size = node.get('size') or {}
        w, h = float(size.get('x', 0.0)), float(size.get('y', 0.0))
        layers = []
        for geometry, paints in ((node.get('fillGeometry') or [], node.get('fillPaints') or []), (node.get('strokeGeometry') or [], node.get('strokePaints') or [])):
            shown = [paint for paint in paints if isinstance(paint, dict) and paint.get('visible') is not False]
            for entry in geometry:
                index = entry.get('commandsBlob') if isinstance(entry, dict) else None
                d = _path(self.doc.blobs[index]) if isinstance(index, int) and 0 <= index < len(self.doc.blobs) else None
                if d:
                    layers.extend((d, paint, 'evenodd' if entry.get('windingRule') == 'ODD' else 'nonzero') for paint in shown)
        if not layers:
            self.counts['vectors'] += 1
            return ''
        if self.budget < 2 + 4 * len(layers):
            self.counts['left'] += 1
            return ''
        styles = self.box(node, where, max(w, 0.01), max(h, 0.01))
        for name in ('box-shadow', 'outline', 'outline-offset', 'border-radius'):
            styles.pop(name, None)
        drops = []
        for effect in node.get('effects') or []:
            if isinstance(effect, dict) and effect.get('visible') is not False and effect.get('type') == 'DROP_SHADOW':
                offset = effect.get('offset') or {}
                drops.append(f"drop-shadow({_px(float(offset.get('x', 0)))} {_px(float(offset.get('y', 0)))} {_px(float(effect.get('radius') or 0))} {_rgba(effect.get('color') or {})})")
        if drops:
            styles['filter'] = ' '.join(drops + ([styles['filter']] if styles.get('filter') else []))
        styles['overflow'] = 'visible'
        if hidden:
            styles['display'] = 'none'
        id_ = self.add(parent, 'svg', node.get('name') or 'Vector', '', {'viewBox': f'0 0 {_num(max(w, 0.01))} {_num(max(h, 0.01))}'}, styles)
        defs = ''
        for d, paint, rule in layers:
            kind = str(paint.get('type', ''))
            if kind == 'SOLID':
                fill = self.color_of(paint)
            elif kind.startswith('GRADIENT_'):
                defs = defs or self.add(id_, 'defs', 'Gradients', '', {}, {})
                fill = self.svg_gradient(defs, paint, w, h)
                if not fill:
                    continue
            else:
                self.counts['paints'] += 1
                continue
            attrs = {'d': d, 'fill': fill, 'fill-rule': rule}
            alpha = paint.get('opacity', 1.0)
            if kind.startswith('GRADIENT_') and isinstance(alpha, (int, float)) and alpha < 0.999:
                attrs['fill-opacity'] = _num(max(0.0, alpha))
            self.add(id_, 'path', 'Path', '', attrs, {})
        self.interactions(node, id_)
        return id_

    def svg_gradient(self, defs: str, paint: dict, w: float, h: float) -> str:
        inverse = _invert(paint.get('transform') or {})
        stops = [stop for stop in paint.get('stops') or [] if isinstance(stop, dict)]
        if inverse is None or not stops:
            return ''
        gid = self.fresh('grad')
        (cx, cy) = inverse(0.5, 0.5)
        if paint.get('type') == 'GRADIENT_LINEAR':
            (sx, sy), (ex, ey) = inverse(0.0, 0.5), inverse(1.0, 0.5)
            host = self.add(defs, 'linearGradient', 'Gradient', '', {'id': gid, 'gradientUnits': 'userSpaceOnUse', 'x1': _num(sx * w), 'y1': _num(sy * h),
                                                                    'x2': _num(ex * w), 'y2': _num(ey * h)}, {})
        else:
            if paint.get('type') != 'GRADIENT_RADIAL':
                self.counts['paints'] += 1
            (ux, uy), (vx, vy) = inverse(1.0, 0.5), inverse(0.5, 1.0)
            matrix = ' '.join(_num(v) for v in ((ux - cx) * w, (uy - cy) * h, (vx - cx) * w, (vy - cy) * h, cx * w, cy * h))
            host = self.add(defs, 'radialGradient', 'Gradient', '', {'id': gid, 'gradientUnits': 'userSpaceOnUse', 'cx': '0', 'cy': '0', 'r': '1',
                                                                    'gradientTransform': f'matrix({matrix})'}, {})
        for stop in stops:
            color = stop.get('color') or {}
            alpha = color.get('a', 1.0) if isinstance(color.get('a', 1.0), (int, float)) else 1.0
            self.add(host, 'stop', 'Stop', '', {'offset': _num(max(0.0, min(1.0, float(stop.get('position', 0.0))))),
                                                 'stop-color': _rgba({**color, 'a': 1.0}), 'stop-opacity': _num(max(0.0, min(1.0, alpha)))}, {})
        return f'url(#{gid})'

    def radii(self, node: dict) -> list:
        if node.get('rectangleCornerRadiiIndependent'):
            return [float(node.get(name) or 0) for name in ('rectangleTopLeftCornerRadius', 'rectangleTopRightCornerRadius',
                                                            'rectangleBottomRightCornerRadius', 'rectangleBottomLeftCornerRadius')]
        return [float(node.get('cornerRadius') or 0)] * 4

    def clip(self, node: dict) -> dict:
        """A mask layer as a clip-path in its parent's space: its own geometry, or its box and radii, or its ellipse."""
        matrix = node.get('transform') or {}
        size = node.get('size') or {}
        w, h = float(size.get('x', 0.0)), float(size.get('y', 0.0))
        commands, rule = [], 'nonzero'
        for entry in node.get('fillGeometry') or []:
            index = entry.get('commandsBlob') if isinstance(entry, dict) else None
            found = _commands(self.doc.blobs[index]) if isinstance(index, int) and 0 <= index < len(self.doc.blobs) else None
            if found:
                commands.extend(found)
                rule = 'evenodd' if entry.get('windingRule') == 'ODD' else rule
        if not commands:
            commands = _box_path('ELLIPSE' if node.get('type') == 'ELLIPSE' else 'RECTANGLE', w, h, self.radii(node))
        for digits in (2, 0):
            d = _format(commands, matrix, digits)
            if len(d) <= MAX_CLIP:
                return {'clip-path': f'path({"evenodd, " if rule == "evenodd" else ""}"{d}")'}
        self.counts['masks'] += 1
        corners = _format([('M', (0, 0, w, 0, w, h, 0, h))], matrix)[1:].split()
        return {'clip-path': 'polygon(' + ', '.join(f'{corners[i]}px {corners[i + 1]}px' for i in range(0, 8, 2)) + ')'}

    def image_fill(self, id_: str, image: dict, src: str, w: float, h: float, crop: bool):
        styles = {'position': 'absolute', 'left': '0', 'top': '0', 'width': '100%', 'height': '100%', 'max-width': 'none', 'object-fit': FIT.get(image.get('imageScaleMode', 'FILL'), 'cover'),
                  'border-radius': 'inherit'}
        alpha = image.get('opacity', 1.0)
        if isinstance(alpha, (int, float)) and alpha < 0.999:
            styles['opacity'] = _num(max(0.0, alpha))
        turn = float(image.get('rotation') or 0) % 360
        if turn:
            styles['rotate'] = _num(turn) + 'deg'
        if image.get('imageScaleMode') == 'TILE':
            self.counts['paints'] += 1
        if crop:
            inverse = _invert(image.get('transform') or {})
            (x0, y0), (x1, y1) = inverse(0.0, 0.0), inverse(1.0, 1.0)
            frame = self.add(id_, 'div', 'Image crop', '', {}, {'position': 'absolute', 'left': '0', 'top': '0', 'width': '100%', 'height': '100%',
                                                                 'overflow': 'hidden', 'border-radius': 'inherit'})
            styles.update({'left': _px(min(x0, x1) * w), 'top': _px(min(y0, y1) * h), 'width': _px(abs(x1 - x0) * w), 'height': _px(abs(y1 - y0) * h),
                           'object-fit': 'fill', 'max-width': 'none', 'border-radius': '0'})
            self.add(frame, 'img', 'Image fill', '', {'src': src, 'alt': ''}, styles)
            return
        self.add(id_, 'img', 'Image fill', '', {'src': src, 'alt': ''}, styles)

    def interactions(self, node: dict, id_: str):
        for interaction in node.get('prototypeInteractions') or []:
            if not isinstance(interaction, dict):
                continue
            event = interaction.get('event') or {}
            trigger = TRIGGERS.get(event.get('interactionType'))
            for action in interaction.get('actions') or []:
                if trigger is None or not isinstance(action, dict):
                    self.counts['flows'] += 1
                    continue
                if action.get('navigationType') == 'SWAP_STATE' and action.get('connectionType') == 'INTERNAL_NODE':
                    continue
                if action.get('connectionType') == 'URL' and trigger == 'click' and self.url_of(node) == action.get('connectionURL'):
                    continue
                self.pending.append((id_, trigger, event, action))

    @staticmethod
    def url_of(node: dict) -> str:
        """A layer that opens a web address when clicked becomes a link to it."""
        for interaction in node.get('prototypeInteractions') or []:
            if isinstance(interaction, dict) and TRIGGERS.get((interaction.get('event') or {}).get('interactionType')) == 'click':
                for action in interaction.get('actions') or []:
                    url = action.get('connectionURL') if isinstance(action, dict) and action.get('connectionType') == 'URL' else ''
                    if isinstance(url, str) and re.match(r'^https?://[^\s"<>]{1,2000}$', url):
                        return url
        return ''

    def resolve_flows(self):
        for id_, trigger, event, action in self.pending:
            connection = action.get('connectionType')
            flow: dict = {'trigger': trigger}
            if trigger == 'delay':
                timeout = float(event.get('transitionTimeout') or 0)
                flow['delay'] = int(min(60000, max(0, round(timeout if timeout > 50 else timeout * 1000))))
            if '__variant' in action:
                group, target = action['__variant']
                if not group.get(target):
                    self.counts['flows'] += 1
                    continue
                flow['action'] = 'swap'
                flow['target'] = group[target]
            elif connection == 'BACK':
                flow['action'] = 'back'
            elif connection == 'CLOSE':
                flow['action'] = 'close'
            elif connection == 'INTERNAL_NODE':
                target = self.boards.get(_key(action.get('transitionNodeID')))
                if not target or action.get('navigationType') not in (None, 'NAVIGATE', 'OVERLAY', 'SWAP'):
                    self.counts['flows'] += 1
                    continue
                flow['action'] = 'overlay' if action.get('navigationType') == 'OVERLAY' else 'board'
                flow['target'] = target[0]
            else:
                self.counts['flows'] += 1
                continue
            flow['transition'] = TRANSITIONS.get(action.get('transitionType'), 'dissolve') if action.get('transitionType') else 'instant'
            duration = float(action.get('transitionDuration') or 0)
            flow['duration'] = int(min(5000, max(0, round(duration if duration > 50 else duration * 1000))))
            flow['easing'] = EASINGS.get(action.get('easingType'), 'ease')
            if flow['transition'] == 'instant':
                flow.pop('duration')
                flow.pop('easing')
            if len(self.flows.get(id_, [])) >= 10 or (id_ not in self.flows and len(self.flows) >= 5000):
                self.counts['flows'] += 1
                continue
            self.flows.setdefault(id_, []).append(flow)

    def variables(self):
        sets, kinds = {}, {}
        for key, node in self.doc.nodes.items():
            if node.get('type') == 'VARIABLE_SET':
                modes = [(_key(mode.get('id')), str(mode.get('name') or 'Mode')[:64]) for mode in node.get('variableSetModes') or [] if isinstance(mode, dict)]
                if modes:
                    sets[key] = (str(node.get('name') or 'Collection')[:64], modes, [])
                    self.set_modes[key] = [mode for mode, _ in modes]
            elif node.get('type') == 'VARIABLE' and node.get('variableResolvedType') in ('COLOR', 'FLOAT'):
                kinds[key] = node
        for key, node in kinds.items():
            owner = self.doc.ref(node.get('variableSetID'))
            if owner in sets:
                sets[owner][2].append(key)
        if not sets:
            return
        design = (self.site.get('extensions') or {}).get('design') or {}
        collections = dict(design.get('collections') or {}) if isinstance(design, dict) else {}
        taken_tokens = {name.lstrip('-') for name in (self.site.get('tokens') or {})}
        taken_ids = set(collections)
        values_by_key: dict = {}
        kept, total = [], 0
        for set_key, (name, modes, members) in sets.items():
            if not members:
                continue
            if len(collections) + len(kept) >= MAX_COLLECTIONS or total + min(len(members), MAX_TOKENS) > MAX_VARIABLES:
                self.warnings.append(f'The variable collection "{name}" was left out: a site holds at most {MAX_COLLECTIONS} collections, and one import brings at most {MAX_VARIABLES} variables.')
                continue
            if len(modes) > MAX_MODES:
                self.warnings.append(f'"{name}" has {len(modes)} modes; the first {MAX_MODES} were brought.')
                modes = modes[:MAX_MODES]
            if len(members) > MAX_TOKENS:
                self.warnings.append(f'"{name}" has {len(members)} variables; the first {MAX_TOKENS} were brought.')
                members = members[:MAX_TOKENS]
            total += len(members)
            kept.append((name, modes, members, set_key))
            for member in members:
                self.tokens[member] = _free(_slug(str(kinds[member].get('name') or 'variable'), 'variable', 60), taken_tokens)
                values_by_key[member] = {_key(entry.get('modeID')): entry.get('variableData') or {}
                                         for entry in ((kinds[member].get('variableDataValues') or {}).get('entries') or []) if isinstance(entry, dict)}
        for name, modes, members, set_key in kept:
            mode_ids, used = [], set()
            for mode_key, mode_name in modes:
                mode_ids.append((mode_key, _free(_slug(mode_name, 'mode', 28), used), mode_name))
                self.mode_of[(set_key, mode_key)] = mode_ids[-1][1]
            collection = {'name': name, 'modes': [{'id': mode_id, 'name': mode_name} for _, mode_id, mode_name in mode_ids],
                          'tokens': [self.tokens[member] for member in members]}
            extra, named = {}, set()
            for index, (mode_key, mode_id, _) in enumerate(mode_ids):
                for member in members:
                    value = self.value(member, mode_key, kinds, values_by_key, modes[0][0], 0)
                    if value is None or (index and self.tokens[member] not in named):
                        continue
                    if index == 0:
                        named.add(self.tokens[member])
                        self.tail.append({'command': 'token.set', 'params': {'name': self.tokens[member], 'value': value}})
                    else:
                        extra.setdefault(mode_id, {})[self.tokens[member]] = value
            if extra:
                collection['values'] = extra
            collection['tokens'] = [token for token in collection['tokens'] if token in named]
            for member in members:
                if self.tokens[member] not in named:
                    self.tokens.pop(member)
            if collection['tokens']:
                cid = _free(_slug(name, 'collection', 28), taken_ids)
                collections[cid] = collection
                self.collection_of[set_key] = cid
        if collections:
            self.tail.append({'command': 'design.set', 'params': {'key': 'collections', 'value': collections}})

    def value(self, member: str, mode: str, kinds: dict, values: dict, first: str, depth: int):
        data = values.get(member, {}).get(mode) or values.get(member, {}).get(first)
        if not isinstance(data, dict) or depth > 8:
            return None
        inner = data.get('value') or {}
        alias = self.doc.ref(inner.get('alias'))
        if alias:
            if alias in self.tokens and depth == 0:
                return f'var(--{self.tokens[alias]})'
            return self.value(alias, mode, kinds, values, first, depth + 1) if alias in kinds else None
        if isinstance(inner.get('colorValue'), dict):
            return _rgba(inner['colorValue'])
        number = inner.get('floatValue')
        if isinstance(number, (int, float)) and math.isfinite(number):
            scopes = kinds[member].get('variableScopes') or []
            return _num(number) if scopes and all(scope == 'OPACITY' for scope in scopes) else _px(number)
        return None

    def summary(self) -> list:
        words = {
            'left': '{0} layers were left out: a site holds at most 60,000 elements.',
            'masks': '{0} masks had a shape too detailed to clip by, so they clip by their bounding box.',
            'vectors': '{0} vector layers had no shape in the file and were left out.',
            'images': '{0} image fills are not in the file, so those layers show without them.',
            'flows': '{0} prototype interactions were not brought: FormWeb plays clicks, hovers and delays that go to a board, open one as an overlay, close it or go back.',
            'paints': '{0} paints were drawn approximately (angular and diamond gradients, tiled or rotated images, image fills on text or vectors).',
        }
        fonts = []
        if self.missing_fonts:
            names = sorted(self.missing_fonts)
            fonts.append(f"Fonts not carried by the file and not shipped with FormWeb: {', '.join(names[:8])}{'...' if len(names) > 8 else ''}. "
                         'Text shows in them on computers that have them installed, and in a fallback font elsewhere.')
        return self.warnings + [words[name].replace('{0}', str(count)) for name, count in self.counts.items() if count] + fonts


def review(doc: Document) -> dict:
    pages = [{'id': key, 'name': str(doc.nodes[key].get('name') or 'Page')[:120], 'boards': len(doc.boards(key)), 'layers': doc.count(key)} for key in doc.pages()]
    variables = sum(1 for node in doc.nodes.values() if node.get('type') == 'VARIABLE' and node.get('variableResolvedType') in ('COLOR', 'FLOAT'))
    collections = sum(1 for node in doc.nodes.values() if node.get('type') == 'VARIABLE_SET')
    return {'name': doc.name, 'pages': pages, 'variables': variables, 'collections': collections, 'images': len(doc.images)}
