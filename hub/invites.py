"""One-time, server-authorized subscription invitations (never part of the static demo)."""
import hashlib
import json
import re
import secrets
import sqlite3
import time

SCHEMA = """
CREATE TABLE IF NOT EXISTS invites(
 id INTEGER PRIMARY KEY,
 digest TEXT NOT NULL UNIQUE,
 tenant_id INTEGER NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
 subscription_id INTEGER NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
 issuer_id INTEGER NOT NULL,
 created REAL NOT NULL, expires REAL NOT NULL,
 level INTEGER NOT NULL, role TEXT NOT NULL, mods TEXT NOT NULL,
 home TEXT NOT NULL, used_at REAL, revoked_at REAL
);
CREATE INDEX IF NOT EXISTS invites_tenant ON invites(tenant_id, id);
CREATE TABLE IF NOT EXISTS invite_attempts(
 ip TEXT PRIMARY KEY, first REAL NOT NULL, n INTEGER NOT NULL
);
"""
CODE_RE = re.compile(r"[A-Za-z0-9_.-]{2,24}")
TOKEN_RE = re.compile(r"[A-Za-z0-9_-]{43}")
MAX_PENDING = 100

def init(hub):
    hub.db.executescript(SCHEMA)

def valid_subscription(hub, tid):
    sub = hub.sub(tid)
    return sub if sub and hub.sub_ok(tid) else None

def issuer_ok(hub, actor_id, tid):
    row = hub.one("SELECT active,role,tenant_id FROM users WHERE id=?", (actor_id,))
    return bool(row and row["active"] and (
        (row["role"] == "admin" and row["tenant_id"] is None)
        or (row["role"] == "owner" and row["tenant_id"] == tid)))

def seats_available(hub, tid, sub):
    return hub.one("SELECT COUNT(*) n FROM users WHERE tenant_id=? AND active=1",
                   (tid,))["n"] < int(sub["seats"])

def issue(hub, actor, tid, body, ip):
    if not isinstance(body, dict):
        return 400, {"error": "invalid"}
    with hub.lock:
        if not issuer_ok(hub, actor["id"], tid):
            return 403, {"error": "forbidden"}
        sub = valid_subscription(hub, tid)
        if not sub:
            return 403, {"error": "subscription-inactive"}
        if not seats_available(hub, tid, sub):
            return 409, {"error": "no-seats"}
        level = body.get("level")
        mods = body.get("mods")
        readonly = body.get("readonly", True)
        if (type(level) is not int or not 1 <= level <= int(sub["max_levels"])
                or type(readonly) is not bool):
            return 400, {"error": "invalid"}
        allowed = set(json.loads(sub["modules"] or "[]"))
        if (not isinstance(mods, list) or not mods or
                any(not isinstance(m, str) or m not in allowed for m in mods)):
            return 400, {"error": "no-modules"}
        mods = list(dict.fromkeys(mods))
        home = body.get("home", mods[0])
        if home not in mods:
            return 400, {"error": "invalid"}
        now = time.time()
        pending = hub.one("SELECT COUNT(*) n FROM invites WHERE tenant_id=? AND expires>? AND used_at IS NULL AND revoked_at IS NULL",
                          (tid, now))["n"]
        if pending >= MAX_PENDING:
            return 429, {"error": "rate-limited"}
        code = secrets.token_urlsafe(32)
        expires = min(now + 86400, float(sub["ends"] or now + 86400))
        digest = hashlib.sha256(code.encode("ascii")).hexdigest()
        cur = hub.q("INSERT INTO invites(digest,tenant_id,subscription_id,issuer_id,created,expires,level,role,mods,home) VALUES(?,?,?,?,?,?,?,?,?,?)",
                    (digest, tid, sub["id"], actor["id"], now, expires, level,
                     "viewer" if readonly else "member", json.dumps(mods), home))
        hub.log(actor["code"], "invite-issue", str(cur.lastrowid), "", ip)
        return 201, {"id": cur.lastrowid, "code": code, "expires": expires}

def list_invites(hub, actor, tid):
    with hub.lock:
        if not issuer_ok(hub, actor["id"], tid):
            return 403, {"error": "forbidden"}
        return 200, {"invites": hub.all(
            "SELECT id,created,expires,level,role,used_at,revoked_at FROM invites WHERE tenant_id=? ORDER BY id DESC LIMIT 100",
            (tid,))}

def revoke(hub, actor, tid, invite_id, ip):
    with hub.lock:
        if not issuer_ok(hub, actor["id"], tid):
            return 403, {"error": "forbidden"}
        cur = hub.q("UPDATE invites SET revoked_at=? WHERE id=? AND tenant_id=? AND used_at IS NULL AND revoked_at IS NULL",
                    (time.time(), invite_id, tid))
        if not cur.rowcount:
            return 404, {"error": "not-found"}
        hub.log(actor["code"], "invite-revoke", str(invite_id), "", ip)
        return 200, {"ok": True}

def valid_attempt(hub, ip):
    now = time.time()
    # Limit expensive attempts per source; 256-bit codes are independently unguessable.
    hub.q("DELETE FROM invite_attempts WHERE first<?", (now - 600,))
    row = hub.one("SELECT n FROM invite_attempts WHERE ip=?", (ip,))
    if row and row["n"] >= 20:
        return False
    hub.q("INSERT INTO invite_attempts(ip,first,n) VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET n=n+1",
          (ip, now))
    return True

def redeem(hub, body, ip, weak):
    if not isinstance(body, dict):
        return 400, {"error": "invalid"}
    # Ignore no claimed destination/authority: reject attempts to supply any extra fields.
    if set(body) - {"code", "username", "name", "password", "remember"}:
        return 400, {"error": "invalid"}
    code, username, name, password = (body.get(k) for k in ("code", "username", "name", "password"))
    if not all(isinstance(x, str) for x in (code, username, name, password)):
        return 400, {"error": "invalid"}
    code, username, name = code.strip(), username.strip(), name.strip()
    if not CODE_RE.fullmatch(username) or not name or len(name) > 80:
        return 400, {"error": "invalid"}
    if not 8 <= len(password) <= 128 or password.lower() in weak or password.casefold() == username.casefold():
        return 400, {"error": "weak-pin"}
    with hub.lock:
        if not valid_attempt(hub, ip[:128]):
            return 429, {"error": "rate-limited"}
        if not TOKEN_RE.fullmatch(code):
            return 400, {"error": "invite-invalid"}
        digest = hashlib.sha256(code.encode("ascii")).hexdigest()
        hub.db.execute("BEGIN IMMEDIATE")
        try:
            row = hub.one("SELECT * FROM invites WHERE digest=?", (digest,))
            def fail(status, error):
                hub.db.execute("ROLLBACK")
                return status, {"error": error}
            now = time.time()
            if not row or row["used_at"] is not None or row["revoked_at"] is not None or row["expires"] <= now:
                return fail(400, "invite-invalid")
            tid = row["tenant_id"]
            sub = valid_subscription(hub, tid)
            if (not sub or sub["id"] != row["subscription_id"] or
                    not issuer_ok(hub, row["issuer_id"], tid)):
                return fail(400, "invite-invalid")
            mods = json.loads(row["mods"])
            if (row["role"] not in ("viewer", "member") or
                    not 1 <= row["level"] <= int(sub["max_levels"]) or
                    not mods or not set(mods).issubset(json.loads(sub["modules"] or "[]"))
                    or row["home"] not in mods):
                return fail(400, "invite-invalid")
            if not seats_available(hub, tid, sub):
                return fail(409, "no-seats")
            # Existing login accepts both identifiers case-insensitively. Prevent alias ambiguity.
            if hub.one("SELECT 1 FROM users WHERE code=? COLLATE NOCASE OR ucode=? COLLATE NOCASE",
                       (username, username)):
                return fail(409, "code-exists")
            tenant = hub.one("SELECT code FROM tenants WHERE id=?", (tid,))
            n = hub.one("SELECT COUNT(*) n FROM users WHERE tenant_id=?", (tid,))["n"] + 1
            while True:
                uc = "%s-%04d" % (tenant["code"], n)
                if username.casefold() != uc.casefold() and not hub.one(
                    "SELECT 1 FROM users WHERE code=? COLLATE NOCASE OR ucode=? COLLATE NOCASE", (uc, uc)):
                    break
                n += 1
            uid = hub.q("INSERT INTO users(code,name,role,created,tenant_id,level,ucode,mods,home,last_login) VALUES(?,?,?,?,?,?,?,?,?,?)",
                        (username, name, row["role"], now, tid, row["level"], uc, row["mods"], row["home"], now)).lastrowid
            hub.set_pin(uid, password, False)
            hub.q("UPDATE invites SET used_at=? WHERE id=?", (now, row["id"]))
            u = dict(hub.one("SELECT * FROM users WHERE id=?", (uid,)))
            hub.log(username, "invite-redeem", uc, "", ip)
            result = hub.session(u)
            result["token"] = hub.issue(u, None if body.get("remember", True) is True else 1)
            hub.db.execute("COMMIT")
            return 200, result
        except sqlite3.IntegrityError:
            hub.db.execute("ROLLBACK")
            return 409, {"error": "code-exists"}
        except Exception:
            hub.db.execute("ROLLBACK")
            raise
