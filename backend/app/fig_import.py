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

from .config import MAX_IMAGE_BYTES, MAX_SITE_ARCHIVE_BYTES
from .engine import EngineError

MAX_CANVAS = 256 * 1024 * 1024
MAX_ENTRIES = 20000
MAX_UNPACKED = 512 * 1024 * 1024
MAX_DEFINITIONS = 4096
MAX_FIELDS = 2048
MAX_TREE = 64
MAX_SYMBOL_DEPTH = 12
MAX_BATCH = 4000
MAX_SITE_NODES = 10000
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
       'prototypeStartingPoint', 'stackPositioning', 'stackChildPrimaryGrow', 'stackChildAlignSelf', 'internalOnly'}
WEIGHTS = (('thin', 100), ('hairline', 100), ('extralight', 200), ('ultralight', 200), ('light', 300), ('regular', 400), ('normal', 400),
           ('book', 400), ('medium', 500), ('semibold', 600), ('demibold', 600), ('extrabold', 800), ('ultrabold', 800), ('bold', 700),
           ('black', 900), ('heavy', 900))
JUSTIFY = {'MIN': 'flex-start', 'CENTER': 'center', 'MAX': 'flex-end', 'SPACE_BETWEEN': 'space-between', 'SPACE_AROUND': 'space-around',
           'SPACE_EVENLY': 'space-evenly', 'SPACE_EVENLY_CSS': 'space-evenly'}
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
        import zstandard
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


def read(data: bytes) -> dict:
    """The decoded message, the images by their SHA-1 in hex and the file's name, from the bytes of a .fig file."""
    if len(data) > MAX_SITE_ARCHIVE_BYTES:
        raise EngineError('The .fig file is larger than 64 MiB, the most an import takes. Nothing was imported.', 413)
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
        images = {}
        for name, entry in names.items():
            found = IMAGE_NAME.match(name)
            if found and entry.file_size <= MAX_IMAGE_BYTES:
                images[found.group(1)] = archive.read(name)
        meta = json.loads(archive.read('meta.json')) if 'meta.json' in names and names['meta.json'].file_size <= 65536 else {}
    except (zipfile.BadZipFile, zlib.error, ValueError, NotImplementedError) as error:
        raise EngineError(DAMAGED, 422) from error
    title = meta.get('file_name') if isinstance(meta, dict) else ''
    return {'message': message, 'images': images, 'name': title if isinstance(title, str) else ''}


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
    text = f'{round(value, 2):.2f}'.rstrip('0').rstrip('.')
    return '0' if text in ('-0', '') else text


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


def _path(blob: bytes) -> str | None:
    parts, at, end = [], 0, len(blob)
    sizes = {1: (2, 'M'), 2: (2, 'L'), 3: (4, 'Q'), 4: (6, 'C')}
    while at < end:
        command = blob[at]
        at += 1
        if command == 0:
            parts.append('Z')
            continue
        size = sizes.get(command)
        if size is None or at + 4 * size[0] > end:
            return None
        values = struct.unpack_from('<' + 'f' * size[0], blob, at)
        at += 4 * size[0]
        if not all(math.isfinite(v) for v in values):
            return None
        parts.append(size[1] + ' '.join(_num(v) for v in values))
    if not parts or not parts[0].startswith('M'):
        return None
    text = ' '.join(parts)
    return text if len(text) <= 250000 else None


class Convert:
    """Turns the picked pages of a Document into engine commands for `site`, within the site's and a batch's limits."""

    def __init__(self, doc: Document, site: dict, image_url):
        self.doc, self.site, self.image_url = doc, site, image_url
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
        self.tokens: dict = {}
        self.counts = {'left': 0, 'hidden': 0, 'masks': 0, 'mixed': 0, 'vectors': 0, 'images': 0, 'flows': 0, 'grids': 0}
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
            made = self.element(child, root, {'mode': 'board', 'x': bx, 'y': by}, {}, (), 0, 0)
            if made:
                self.boards[child] = (made, page_id)
                width, height = max(width, bx + w), max(height, by + h)
                start = self.doc.nodes[child].get('prototypeStartingPoint')
                if isinstance(start, dict) and page_id not in self.starts:
                    self.starts[page_id] = made
        return max(MIN_W, math.ceil(width + EDGE)), max(MIN_H, math.ceil(height + EDGE))

    def element(self, key: str, parent: str, where: dict, overrides: dict, path: tuple, depth: int, symbols: int) -> str:
        node = self.doc.nodes.get(key)
        if node is None:
            return ''
        if path and path + (key,) in overrides:
            node = {**node, **overrides[path + (key,)]}
        kind = node.get('type', '')
        if kind == 'INSTANCE':
            symbol = self.doc.nodes.get(_key(node.get('overriddenSymbolID'))) or self.doc.nodes.get(_key((node.get('symbolData') or {}).get('symbolID'))) or {}
            node = {**{name: value for name, value in symbol.items() if name not in OWN}, **node}
        if node.get('visible') is False:
            self.counts['hidden'] += 1
            return ''
        if node.get('mask'):
            self.counts['masks'] += 1
            return ''
        if kind in ('SLICE', 'VARIABLE', 'VARIABLE_SET', 'CANVAS', 'DOCUMENT', 'TEXT_PATH', 'NONE', ''):
            return ''
        if depth > MAX_TREE or self.budget <= 0:
            self.counts['left'] += 1 + self.doc.count(key)
            return ''
        if kind in VECTORS and kind != 'BOOLEAN_OPERATION' or (kind == 'BOOLEAN_OPERATION' and node.get('fillGeometry')):
            return self.vector(node, parent, where)
        size = node.get('size') or {}
        w, h = float(size.get('x', 0.0)), float(size.get('y', 0.0))
        styles = self.box(node, where, w, h)
        tag, text, attrs = 'div', '', {}
        if kind == 'TEXT':
            tag, text = 'p', str((node.get('textData') or {}).get('characters', ''))[:100000]
            self.text(node, styles)
            link = (node.get('hyperlink') or {}).get('url', '')
            if isinstance(link, str) and re.match(r'^https?://[^\s"<>]{1,2000}$', link):
                tag, attrs = 'a', {'href': link}
        fills = [paint for paint in node.get('fillPaints') or [] if isinstance(paint, dict) and paint.get('visible') is not False]
        image = next((paint for paint in reversed(fills) if paint.get('type') == 'IMAGE'), None)
        kids = self.doc.kids(key) if kind != 'TEXT' else []
        if kind == 'INSTANCE' and not kids:
            kids, overrides, path, symbols = self.instance(node, overrides, path, key, symbols)
        if kind != 'TEXT':
            self.fill(node, fills, styles)
        src = ''
        if image is not None:
            src = self.image_url(bytes((image.get('image') or {}).get('hash') or b'').hex())
            if not src:
                self.counts['images'] += 1
        if src and kind in SHAPES and not kids:
            tag, attrs = 'img', {'src': src, 'alt': ''}
            styles['object-fit'] = FIT.get(image.get('imageScaleMode', 'FILL'), 'cover')
            src = ''
        if kind in ('FRAME', 'SYMBOL', 'INSTANCE') and not node.get('frameMaskDisabled'):
            styles['overflow'] = 'hidden'
        if kind == 'ELLIPSE':
            styles['border-radius'] = '50%'
        id_ = self.add(parent, tag, node.get('name') or kind.title(), text, attrs, styles)
        self.ids.setdefault(key, id_)
        self.interactions(node, id_)
        if src:
            self.add(id_, 'img', 'Image fill', '', {'src': src, 'alt': ''}, {
                'position': 'absolute', 'left': '0', 'top': '0', 'width': '100%', 'height': '100%',
                'object-fit': FIT.get(image.get('imageScaleMode', 'FILL'), 'cover'), 'border-radius': 'inherit'})
        stack = node.get('stackMode') if kind in ('FRAME', 'SYMBOL', 'INSTANCE') else None
        if stack == 'GRID':
            self.counts['grids'] += 1
        flow = stack in ('HORIZONTAL', 'VERTICAL')
        for child in kids:
            child_node = self.doc.nodes.get(child) or {}
            placed = child_node.get('stackPositioning') == 'ABSOLUTE' or not flow
            mode = {'mode': 'absolute'} if placed else {'mode': 'flow', 'axis': stack}
            self.element(child, id_, mode, overrides, path, depth + 1, symbols)
        return id_

    def instance(self, node: dict, overrides: dict, path: tuple, key: str, symbols: int) -> tuple:
        symbol = _key((node.get('symbolData') or {}).get('symbolID'))
        swapped = _key(node.get('overriddenSymbolID'))
        symbol = swapped if swapped in self.doc.nodes else symbol
        if symbol not in self.doc.nodes or symbols >= MAX_SYMBOL_DEPTH:
            return [], overrides, path, symbols
        inner = path + (key,)
        merged = dict(overrides)
        for change in (node.get('symbolData') or {}).get('symbolOverrides') or []:
            guids = [_key(guid) for guid in ((change.get('guidPath') or {}).get('guids') or [])]
            if not guids or not all(guids):
                continue
            fields = {name: value for name, value in change.items() if name not in ('guid', 'guidPath', 'parentIndex', 'type', 'phase')}
            if fields:
                merged.setdefault(inner + tuple(guids), fields)
        return self.doc.kids(symbol), merged, inner, symbols + 1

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
        if mode in ('board', 'absolute'):
            x, y = (where['x'], where['y']) if mode == 'board' else _place(node)
            styles.update({'position': 'absolute', 'left': _px(x), 'top': _px(y), 'width': _px(w), 'height': _px(h)})
            matrix = node.get('transform') or {}
            angle = math.degrees(math.atan2(float(matrix.get('m10', 0.0)), float(matrix.get('m00', 1.0))))
            if abs(angle) > 0.01:
                styles.update({'transform-origin': '0 0', 'rotate': _num(angle) + 'deg'})
        else:
            row = where['axis'] == 'HORIZONTAL'
            styles.update({'position': 'relative', 'width': _px(w), 'height': _px(h), 'flex-shrink': '0'})
            if float(node.get('stackChildPrimaryGrow') or 0) > 0:
                styles['flex'] = '1 1 0'
                styles['min-width' if row else 'min-height'] = '0'
                styles.pop('width' if row else 'height')
            if node.get('stackChildAlignSelf') == 'STRETCH':
                styles['align-self'] = 'stretch'
                styles.pop('height' if row else 'width')
        opacity = node.get('opacity')
        if isinstance(opacity, (int, float)) and opacity < 0.999:
            styles['opacity'] = _num(max(0.0, opacity))
        stack = node.get('stackMode')
        if stack in ('HORIZONTAL', 'VERTICAL') and node.get('type') in ('FRAME', 'SYMBOL', 'INSTANCE'):
            justify = node.get('stackPrimaryAlignItems', 'MIN')
            styles.update({'display': 'flex', 'flex-direction': 'row' if stack == 'HORIZONTAL' else 'column',
                           'justify-content': JUSTIFY.get(justify, 'flex-start'), 'align-items': ALIGN.get(node.get('stackCounterAlignItems', 'MIN'), 'flex-start')})
            if justify != 'SPACE_BETWEEN':
                styles['column-gap' if stack == 'HORIZONTAL' else 'row-gap'] = _px(float(node.get('stackSpacing') or 0))
            if node.get('stackWrap') == 'WRAP':
                styles['flex-wrap'] = 'wrap'
                styles['row-gap' if stack == 'HORIZONTAL' else 'column-gap'] = _px(float(node.get('stackCounterSpacing') or 0))
            left = float(node.get('stackHorizontalPadding') or 0)
            top = float(node.get('stackVerticalPadding') or 0)
            right = float(node.get('stackPaddingRight', left) or 0)
            bottom = float(node.get('stackPaddingBottom', top) or 0)
            if left or top or right or bottom:
                styles['padding'] = ' '.join(_px(v) for v in (top, right, bottom, left))
        self.corners(node, styles)
        self.effects(node, styles)
        self.stroke(node, styles)
        return styles

    def corners(self, node: dict, styles: dict):
        if node.get('rectangleCornerRadiiIndependent'):
            radii = [float(node.get(name) or 0) for name in ('rectangleTopLeftCornerRadius', 'rectangleTopRightCornerRadius',
                                                            'rectangleBottomRightCornerRadius', 'rectangleBottomLeftCornerRadius')]
            if any(radii):
                styles['border-radius'] = ' '.join(_px(v) for v in radii)
        elif float(node.get('cornerRadius') or 0) > 0:
            styles['border-radius'] = _px(float(node['cornerRadius']))

    def color_of(self, paint: dict) -> str:
        alias = _key((((paint.get('colorVar') or {}).get('value') or {}).get('alias') or {}).get('guid'))
        opacity = paint.get('opacity', 1.0)
        opacity = float(opacity) if isinstance(opacity, (int, float)) else 1.0
        if alias in self.tokens and opacity >= 0.999:
            return f'var(--{self.tokens[alias]})'
        return _rgba(paint.get('color') or {}, opacity)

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
            for side, name in (('top', 'borderTopWeight'), ('right', 'borderRightWeight'), ('bottom', 'borderBottomWeight'), ('left', 'borderLeftWeight')):
                value = float(node.get(name) or 0)
                if value > 0:
                    styles[f'border-{side}'] = f"{_px(value)} {'dashed' if dashed else 'solid'} {color}"
            return
        if weight <= 0:
            return
        align = node.get('strokeAlign', 'INSIDE')
        if align == 'INSIDE' and not dashed:
            inset = f'inset 0 0 0 {_px(weight)} {color}'
            styles['box-shadow'] = f"{inset}, {styles['box-shadow']}" if styles.get('box-shadow') else inset
            return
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

    def text(self, node: dict, styles: dict):
        font = node.get('fontName') or {}
        family = _family(str(font.get('family', '')))
        if family:
            styles['font-family'] = family
        style = str(font.get('style', '')).lower().replace(' ', '').replace('-', '')
        weight = next((value for word, value in WEIGHTS if word in style), 400)
        styles['font-weight'] = str(weight)
        if 'italic' in style or 'oblique' in style:
            styles['font-style'] = 'italic'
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
        spacing = node.get('letterSpacing') or {}
        amount = float(spacing.get('value') or 0)
        if amount:
            styles['letter-spacing'] = _num(amount / 100) + 'em' if spacing.get('units') == 'PERCENT' else _px(amount)
        align = {'CENTER': 'center', 'RIGHT': 'right', 'JUSTIFIED': 'justify'}.get(node.get('textAlignHorizontal', 'LEFT'))
        if align:
            styles['text-align'] = align
        case = {'UPPER': 'uppercase', 'LOWER': 'lowercase', 'TITLE': 'capitalize'}.get(node.get('textCase', 'ORIGINAL'))
        if case:
            styles['text-transform'] = case
        decoration = {'UNDERLINE': 'underline', 'STRIKETHROUGH': 'line-through'}.get(node.get('textDecoration', 'NONE'))
        if decoration:
            styles['text-decoration'] = decoration
        vertical = node.get('textAlignVertical', 'TOP')
        if vertical in ('CENTER', 'BOTTOM') and styles.get('position') == 'absolute':
            styles.update({'display': 'flex', 'flex-direction': 'column', 'justify-content': 'center' if vertical == 'CENTER' else 'flex-end'})
        resize = node.get('textAutoResize', 'NONE')
        if resize == 'WIDTH_AND_HEIGHT':
            styles.pop('width', None)
            styles.pop('height', None)
            styles['white-space'] = 'pre'
        else:
            styles['white-space'] = 'pre-wrap'
            if resize == 'HEIGHT':
                styles.pop('height', None)
        styles['margin'] = '0'
        fills = [paint for paint in node.get('fillPaints') or [] if isinstance(paint, dict) and paint.get('visible') is not False and paint.get('type') == 'SOLID']
        if fills:
            styles['color'] = self.color_of(fills[-1])
        if (node.get('textData') or {}).get('characterStyleIDs'):
            self.counts['mixed'] += 1

    def vector(self, node: dict, parent: str, where: dict) -> str:
        size = node.get('size') or {}
        w, h = float(size.get('x', 0.0)), float(size.get('y', 0.0))
        fills = [paint for paint in node.get('fillPaints') or [] if isinstance(paint, dict) and paint.get('visible') is not False]
        strokes = [paint for paint in node.get('strokePaints') or [] if isinstance(paint, dict) and paint.get('visible') is not False]
        shapes = []
        for geometry, paints in ((node.get('fillGeometry') or [], fills), (node.get('strokeGeometry') or [], strokes)):
            paint = next((p for p in reversed(paints) if p.get('type') == 'SOLID' or str(p.get('type', '')).startswith('GRADIENT_')), None)
            if paint is None:
                continue
            color = self.color_of(paint) if paint.get('type') == 'SOLID' else _rgba(((paint.get('stops') or [{}])[0]).get('color') or {})
            for entry in geometry:
                index = entry.get('commandsBlob') if isinstance(entry, dict) else None
                if not isinstance(index, int) or not 0 <= index < len(self.doc.blobs):
                    continue
                d = _path(self.doc.blobs[index])
                if d:
                    shapes.append((d, color, 'evenodd' if entry.get('windingRule') == 'ODD' else 'nonzero'))
        if not shapes or self.budget < 1 + len(shapes):
            self.counts['vectors' if not shapes else 'left'] += 1
            return ''
        styles = self.box(node, where, max(w, 0.01), max(h, 0.01))
        styles.pop('box-shadow', None)
        styles.pop('outline', None)
        styles.pop('outline-offset', None)
        styles.pop('border-radius', None)
        styles['overflow'] = 'visible'
        id_ = self.add(parent, 'svg', node.get('name') or 'Vector', '', {'viewBox': f'0 0 {_num(max(w, 0.01))} {_num(max(h, 0.01))}'}, styles)
        for d, color, rule in shapes:
            self.add(id_, 'path', 'Path', '', {'d': d, 'fill': color, 'fill-rule': rule}, {})
        self.interactions(node, id_)
        return id_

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
                self.pending.append((id_, trigger, event, action))

    def resolve_flows(self):
        for id_, trigger, event, action in self.pending:
            connection = action.get('connectionType')
            flow: dict = {'trigger': trigger}
            if trigger == 'delay':
                timeout = float(event.get('transitionTimeout') or 0)
                flow['delay'] = int(min(60000, max(0, round(timeout if timeout > 50 else timeout * 1000))))
            if connection == 'BACK':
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
            listed = self.flows.setdefault(id_, [])
            if len(listed) >= 10 or len(self.flows) > 500:
                self.counts['flows'] += 1
                continue
            listed.append(flow)

    def variables(self):
        sets, kinds = {}, {}
        for key, node in self.doc.nodes.items():
            if node.get('type') == 'VARIABLE_SET':
                modes = [(_key(mode.get('id')), str(mode.get('name') or 'Mode')[:64]) for mode in node.get('variableSetModes') or [] if isinstance(mode, dict)]
                if modes:
                    sets[key] = (str(node.get('name') or 'Collection')[:64], modes, [])
            elif node.get('type') == 'VARIABLE' and node.get('variableResolvedType') in ('COLOR', 'FLOAT'):
                kinds[key] = node
        for key, node in kinds.items():
            owner = _key((node.get('variableSetID') or {}).get('guid'))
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
            kept.append((name, modes, members))
            for member in members:
                self.tokens[member] = _free(_slug(str(kinds[member].get('name') or 'variable'), 'variable', 60), taken_tokens)
                values_by_key[member] = {_key(entry.get('modeID')): entry.get('variableData') or {}
                                         for entry in ((kinds[member].get('variableDataValues') or {}).get('entries') or []) if isinstance(entry, dict)}
        for name, modes, members in kept:
            mode_ids, used = [], set()
            for mode_key, mode_name in modes:
                mode_ids.append((mode_key, _free(_slug(mode_name, 'mode', 28), used), mode_name))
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
            if collection['tokens']:
                collections[_free(_slug(name, 'collection', 28), taken_ids)] = collection
        if collections:
            self.tail.append({'command': 'design.set', 'params': {'key': 'collections', 'value': collections}})

    def value(self, member: str, mode: str, kinds: dict, values: dict, first: str, depth: int):
        data = values.get(member, {}).get(mode) or values.get(member, {}).get(first)
        if not isinstance(data, dict) or depth > 8:
            return None
        inner = data.get('value') or {}
        alias = _key((inner.get('alias') or {}).get('guid'))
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
            'left': '{0} layers were left out: one import brings at most 4,000 elements and a site holds at most 10,000.',
            'hidden': '{0} hidden layers were not brought.',
            'masks': '{0} masks were not brought; the layers they masked show whole.',
            'mixed': '{0} text layers mix several styles; each came with the style of its first characters.',
            'vectors': '{0} vector layers had no shape FormWeb could draw and were left out.',
            'images': '{0} image fills are not in the file or are not images FormWeb keeps, so those layers show without them.',
            'flows': '{0} prototype interactions were not brought: FormWeb plays clicks, hovers and delays that go to a board, open one as an overlay, close it or go back.',
            'grids': '{0} grid layouts were placed by position instead of as grids.',
        }
        return self.warnings + [words[name].replace('{0}', str(count)) for name, count in self.counts.items() if count]


def review(doc: Document) -> dict:
    pages = [{'id': key, 'name': str(doc.nodes[key].get('name') or 'Page')[:120], 'boards': len(doc.boards(key)), 'layers': doc.count(key)} for key in doc.pages()]
    variables = sum(1 for node in doc.nodes.values() if node.get('type') == 'VARIABLE' and node.get('variableResolvedType') in ('COLOR', 'FLOAT'))
    collections = sum(1 for node in doc.nodes.values() if node.get('type') == 'VARIABLE_SET')
    return {'name': doc.name, 'pages': pages, 'variables': variables, 'collections': collections, 'images': len(doc.images)}
