"""Page password protection (FW-078), enforced by FormWeb's publish adapter.

A gate protects one route and everything under it (/ protects the whole site). A gate set on a page's
address belongs to that page: in every document, open or published, it guards the address the page has there.
Hashes live in the service database, never in the site document, so they do not travel in .fweb files or exports.
A static export cannot protect anything, so exporting a site that has gates is refused with a reason.
Visitors unlock a gate with a form; the cookie is an HMAC over the gate's own hash, so changing or
removing the password signs everyone out of that gate.
"""
import hashlib
import hmac
import html
import re
import secrets
import time
from collections import defaultdict, deque

from .engine import EngineError
from .store import now

ITERATIONS = 310_000  # PBKDF2-HMAC-SHA256
ROUTE = re.compile(r'^/(?:[A-Za-z0-9._~-]+(?:/[A-Za-z0-9._~-]+)*)?$')
FORM_PATH = '__formweb_password'


def page_addresses(site):
    return {page['id']: '/' + page['slug'].strip('/') for page in site['pages']}


def same(address, route):
    return address.lower() == route.lower()


def covers(gate, route):
    return gate == '/' or same(gate, route) or route.lower().startswith(gate.lower() + '/')


class PagePasswords:
    def __init__(self, studio):
        self.studio = studio
        self.store = studio.store
        self.attempts: dict[str, deque] = defaultdict(deque)
        self.store.db.executescript('''
        CREATE TABLE IF NOT EXISTS page_passwords (site_id TEXT NOT NULL,route TEXT NOT NULL,salt TEXT NOT NULL,hash TEXT NOT NULL,iterations INTEGER NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(site_id,route));
        CREATE TABLE IF NOT EXISTS page_password_pages (site_id TEXT NOT NULL,route TEXT NOT NULL,page_id TEXT NOT NULL,PRIMARY KEY(site_id,route,page_id));
        ''')
        self.store.db.commit()
        secret = self.store.get_meta('pagePasswordSecret')
        if not secret:
            secret = secrets.token_hex(32)
            self.store.set_meta('pagePasswordSecret', secret)
        self.secret = bytes.fromhex(secret)

    # management (editor, REST, MCP) ------------------------------------------
    @staticmethod
    def normalize(route):
        if not isinstance(route, str):
            raise EngineError('Route must be text such as /members or /.')
        route = '/' + route.strip().strip('/')
        if not ROUTE.fullmatch(route) or len(route) > 200:
            raise EngineError('Route must look like /members or / (letters, numbers, dot, dash, underscore).')
        return route

    async def list(self):
        self.studio.access.authorize('read')
        site = (await self.studio.state())['site']
        found = {}
        for gate in self.gates(site):
            if not gate['pages'] or self.guards(site, gate):
                found.setdefault(gate['address'], {'route': gate['address'], 'createdAt': gate['created_at']})
        return {'siteId': site['id'], 'gates': [found[address] for address in sorted(found)]}

    async def set(self, route, password):
        self.studio.access.authorize('publish')
        route = self.normalize(route)
        site = (await self.studio.state())['site']
        here = [page for page, address in page_addresses(site).items() if same(address, route)]
        gates = self.gates(site)
        held = [gate['route'] for gate in gates if same(gate['address'], route)]
        if password is None:
            for key in held:
                if not same(key, route) and any(gate['route'] == key and not same(gate['address'], route) for gate in gates):
                    self.unbind(site, key, here)
                else:
                    self.drop(site, key)
            self.settle(site)
            self.studio.access.record('password.remove', {'route': route})
            return await self.list()
        if not isinstance(password, str) or not 6 <= len(password) <= 200:
            raise EngineError('Use a password of 6 to 200 characters.')
        salt = secrets.token_hex(16)
        digest = hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), ITERATIONS).hex()
        key = self.strongest([gate for gate in gates if same(gate['address'], route)])['route'] if held and route != '/' else route
        self.store.db.execute('INSERT INTO page_passwords VALUES(?,?,?,?,?,?) ON CONFLICT(site_id,route) DO UPDATE SET salt=excluded.salt,hash=excluded.hash,iterations=excluded.iterations,created_at=excluded.created_at', (site['id'], key, salt, digest, ITERATIONS, now()))
        if route == '/':
            self.store.db.execute('DELETE FROM page_password_pages WHERE site_id=? AND route=?', (site['id'], key))
        elif key not in held:
            self.unbind(site, key, [page for page in page_addresses(site) if page not in here])
        self.settle(site)
        self.studio.access.record('password.set', {'route': route})
        return await self.list()

    def bind(self, site, route, pages):
        self.store.db.executemany('INSERT OR IGNORE INTO page_password_pages VALUES(?,?,?)', [(site['id'], route, page) for page in pages])

    def unbind(self, site, route, pages):
        self.store.db.executemany('DELETE FROM page_password_pages WHERE site_id=? AND route=? AND page_id=?', [(site['id'], route, page) for page in pages])

    def drop(self, site, route):
        for table in ('page_password_pages', 'page_passwords'):
            self.store.db.execute(f'DELETE FROM {table} WHERE site_id=? AND route=?', (site['id'], route))

    def gates(self, site):
        """The site's gates as this document has them: `pages` are the pages a gate belongs to, `address` the route it guards here
        (one entry for each of its pages in the document, else the route it is stored under) and `placed` whether one of its pages
        is in the document."""
        rows = [dict(row) for row in self.store.db.execute('SELECT * FROM page_passwords WHERE site_id=? ORDER BY route', (site['id'],))]
        if not rows:
            return []
        addresses = page_addresses(site)
        pages = defaultdict(list)
        for row in self.store.db.execute('SELECT route,page_id FROM page_password_pages WHERE site_id=? ORDER BY page_id', (site['id'],)):
            pages[row['route']].append(row['page_id'])
        found = []
        for row in rows:
            own = pages[row['route']]
            placed = sorted({addresses[page] for page in own if page in addresses})
            for address in placed or [row['route']]:
                found.append({**row, 'pages': own, 'address': address, 'placed': bool(placed)})
        return found

    def guards(self, site, gate):
        return any(covers(gate['address'], address) for address in page_addresses(site).values())

    def settle(self, site):
        """Keep the stored gates in step with the open document: called each time it is stored."""
        while self.follow(site):
            pass
        self.store.db.commit()

    def follow(self, site):
        """Tie each gate to the page at its route, or store one gate whose page moved under the page's new address and return True.
        Pages still under the old address keep the password through a gate of their own. A gate set on / is the whole site's."""
        gates = self.gates(site)
        addresses = page_addresses(site) if gates else {}
        stored = {gate['route']: gate['salt'] for gate in gates}
        taken = {page for gate in gates for page in gate['pages']}
        for route, salt in stored.items():
            own = next(gate['pages'] for gate in gates if gate['route'] == route)
            if route != '/' and not any(page in addresses for page in own):
                self.bind(site, route, [page for page, address in addresses.items() if same(address, route) and page not in taken])
            for page in own:
                address = addresses.get(page, route)
                if same(address, route) or stored.get(address, salt) != salt:
                    continue
                self.store.db.execute('INSERT OR IGNORE INTO page_passwords SELECT site_id,?,salt,hash,iterations,created_at FROM page_passwords WHERE site_id=? AND route=?', (address, site['id'], route))
                self.bind(site, address, [other for other in own if other == page or other not in addresses])
                self.unbind(site, route, [page])
                left = route != '/' and any(covers(route, other) and not same(route, other) and not covers(address, other) for other in addresses.values())
                if not left and not any(other in addresses and other != page for other in own):
                    self.drop(site, route)
                self.studio.access.record('password.move', {'from': route, 'to': address})
                return True
        return False

    def routes(self, site):
        return sorted({gate['address'] for gate in self.gates(site)})

    def guard_export(self, site):
        routes = sorted({gate['address'] for gate in self.gates(site) if self.guards(site, gate)})
        if routes:
            raise EngineError(f'This site has password-protected routes ({", ".join(routes)}). A static export cannot protect pages; publish with FormWeb instead, or remove the passwords first.', 409)

    # serving -----------------------------------------------------------------
    def gate_for(self, site, route):
        """The most specific gate covering route in this document, or None."""
        route = '/' + route.strip('/')
        return self.strongest([gate for gate in self.gates(site) if covers(gate['address'], route)])

    def strongest(self, gates):
        """The gate that decides: the longest address, and of two at one address the one of the page there."""
        return max(gates, key=lambda gate: (len(gate['address']), gate['placed'] and gate['address'] != '/', same(gate['route'], gate['address'])), default=None)

    def cookie_name(self, gate):
        return 'fw_pw_' + hashlib.sha256((gate['site_id'] + gate['route']).encode()).hexdigest()[:16]

    def token(self, gate):
        return hmac.new(self.secret, (gate['site_id'] + '\0' + gate['route'] + '\0' + gate['hash']).encode(), 'sha256').hexdigest()

    def unlocked(self, request, gate):
        value = request.cookies.get(self.cookie_name(gate), '')
        return bool(value) and hmac.compare_digest(value, self.token(gate))

    def check(self, gate, password, client):
        window = self.attempts[client + gate['route']]
        current = time.time()
        while window and window[0] < current - 60:
            window.popleft()
        if len(window) >= 8:
            raise EngineError('Too many attempts. Wait a minute and try again.', 429)
        window.append(current)
        candidate = hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(gate['salt']), gate['iterations']).hex()
        return hmac.compare_digest(candidate, gate['hash'])

    @staticmethod
    def form(action, route, site_name, error=''):
        message = f'<p class="err" role="alert">{html.escape(error)}</p>' if error else ''
        return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Password required</title><style>body{{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#111;color:#eee}}form{{width:min(360px,90vw);display:grid;gap:12px}}h1{{font-size:20px;margin:0}}p{{margin:0;color:#aaa;font-size:14px}}input,button{{font:inherit;padding:12px;border-radius:8px;border:1px solid #444;background:#1b1b1b;color:#eee}}button{{background:#f97316;border-color:#f97316;color:#111;font-weight:600}}.err{{color:#f87171}}</style></head><body><form method="post" action="{html.escape(action)}"><h1>{html.escape(site_name)}</h1><p>This page is protected. Enter the password to continue.</p>{message}<input type="hidden" name="route" value="{html.escape(route)}"><label for="pw">Password</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus><button type="submit">Continue</button></form></body></html>'''
