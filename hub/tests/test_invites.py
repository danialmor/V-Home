"""HTTP integration tests against a temporary Hub, with no production data."""
import concurrent.futures
import json
import os
import pathlib
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]

class InviteTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        self.base = "http://127.0.0.1:%d" % port
        self.env = dict(os.environ, HUB_DATA_DIR=self.temp.name, HUB_PORT=str(port),
                        HUB_HOST="127.0.0.1", HUB_TEST_MODE="0", HUB_ENABLE_INVITES="1", HUB_STATIC_DIR=str(ROOT))
        self.env.pop("HUB_CONFIG", None)
        subprocess.run([sys.executable, str(ROOT / "hub/server.py"), "init"],
                       env=self.env, stdout=subprocess.DEVNULL, check=True)
        self.server = subprocess.Popen([sys.executable, str(ROOT / "hub/server.py")],
                                       env=self.env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        for _ in range(100):
            try:
                status, result = self.call("GET", "/health")
                if status == 200 and result["invite_onboarding"]: break
            except OSError:
                time.sleep(.05)
        else: self.fail("Server failed to start")
        self.admin = self.login("Admin", "Admin123")
        st, r = self.call("POST", "/auth/change-pin", {"old": "Admin123", "new": "SyntheticAdminStrong2026!"}, self.admin)
        self.assertEqual(st, 200)
        self.admin = r["token"]
        self.one = self.create_tenant("First")
        self.two = self.create_tenant("Second")
        self.owner = self.login("ownerFirst", "OwnerPass2026!")
        self.other = self.login("ownerSecond", "OwnerPass2026!")

    def tearDown(self):
        self.server.terminate()
        self.server.communicate(timeout=5)
        self.temp.cleanup()

    def call(self, method, path, body=None, token=None):
        data = None if body is None else json.dumps(body).encode()
        headers = {"Content-Type": "application/json"}
        if token: headers["Authorization"] = "Bearer " + token
        req = urllib.request.Request(self.base + "/api/v1" + path, data=data,
                                     headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=5) as res:
                return res.status, json.load(res)
        except urllib.error.HTTPError as ex:
            return ex.code, json.load(ex)

    def login(self, username, password):
        st, r = self.call("POST", "/auth/login", {"code": username, "pin": password})
        self.assertEqual(st, 200, r.get("error"))
        return r["token"]

    def create_tenant(self, name):
        st, r = self.call("POST", "/admin/tenants", {
            "name": name, "plan": "test", "modules": ["project-control", "ai"],
            "seats": 3, "max_levels": 3,
            "owner": {"username": "owner" + name, "name": name, "password": "OwnerPass2026!"}
        }, self.admin)
        self.assertEqual(st, 200, r.get("error"))
        return r

    def issue(self, token=None, path="/panel/invites", **kw):
        return self.call("POST", path, dict({"level": 3, "mods": ["ai"], "readonly": True}, **kw),
                         self.owner if token is None else token)

    def redeem(self, code, name="firstUser", password="StrongPass2026!", **kw):
        return self.call("POST", "/auth/invite/redeem",
                         dict({"code": code, "username": name, "name": "Synthetic user", "password": password}, **kw))

    def test_onboarding_password_and_isolation(self):
        status, inv = self.issue()
        self.assertEqual(status, 201)
        code = inv["code"]
        status, got = self.redeem(code)
        self.assertEqual(status, 200, got.get("error"))
        self.assertEqual(got["tenant"]["code"], self.one["code"])
        self.assertEqual(got["user"]["role"], "viewer")
        self.assertEqual(got["modules"], ["ai"])
        self.assertEqual(got["level"], 3)
        self.assertFalse(got["must_change"])
        token = got["token"]
        self.assertEqual(self.call("GET", "/panel/invites", token=token)[0], 403)
        self.assertEqual(self.call("GET", "/data/msp-bi/tasks", token=token)[0], 403)
        self.assertEqual(self.redeem(code, "newUser")[0], 400)
        self.assertEqual(self.call("GET", "/panel/users", token=self.other)[1]["users"][0]["code"], "ownerSecond")
        self.assertEqual(len(self.call("GET", "/panel/users", token=self.other)[1]["users"]), 1)
        self.assertEqual(self.call("GET", "/panel/users", token=self.owner)[1]["users"][-1]["code"], "firstUser")
        status, got = self.call("POST", "/auth/change-pin", {"old": "StrongPass2026!", "new": "UpdatedPass2026!"}, token)
        self.assertEqual(status, 200)
        self.assertEqual(self.call("GET", "/me", token=token)[0], 401)
        self.assertEqual(self.call("POST", "/auth/login", {"code": "firstUser", "pin": "StrongPass2026!"})[0], 401)
        self.login("firstUser", "UpdatedPass2026!")
        _, items = self.call("GET", "/panel/invites", token=self.owner)
        self.assertNotIn(code, json.dumps(items))
        self.assertNotIn("digest", json.dumps(items))
        self.assertNotIn(code, json.dumps(self.call("GET", "/admin/export", token=self.admin)[1]))
        with sqlite3.connect(pathlib.Path(self.temp.name) / "hub.sqlite3") as db:
            dump = "\n".join(db.iterdump())
            self.assertNotIn(code, dump)
            self.assertNotIn("StrongPass2026!", dump)
            self.assertNotIn("UpdatedPass2026!", dump)

    def test_scoping_revoke_and_expiry(self):
        self.assertEqual(self.issue(token="invalid")[0], 401)
        self.assertEqual(self.issue(mods=["trading"])[0], 400)
        self.assertEqual(self.issue(level=0)[0], 400)
        path = "/admin/tenants/%s/invites" % self.two["id"]
        self.assertEqual(self.issue(path=path)[0], 403)
        st, inv = self.issue(token=self.admin, path=path)
        self.assertEqual(st, 201)
        self.assertFalse(self.call("GET", "/panel/invites", token=self.owner)[1]["invites"])
        self.assertEqual(self.call("DELETE", "/panel/invites/" + str(inv["id"]), token=self.owner)[0], 404)
        self.assertEqual(self.redeem(inv["code"], tenant_id=self.one["id"])[0], 400)
        self.assertEqual(self.redeem(inv["code"], role="admin")[0], 400)
        self.assertEqual(self.redeem(inv["code"], password="Admin123")[0], 400)
        self.assertEqual(self.redeem(inv["code"], name="OWNERSECOND")[0], 409)
        self.assertEqual(self.call("DELETE", path + "/" + str(inv["id"]), token=self.admin)[0], 200)
        self.assertEqual(self.redeem(inv["code"])[0], 400)
        _, invite = self.issue()
        with sqlite3.connect(pathlib.Path(self.temp.name) / "hub.sqlite3") as db:
            db.execute("UPDATE invites SET expires=? WHERE id=?", (time.time()-1, invite["id"]))
        self.assertEqual(self.redeem(invite["code"])[0], 400)

    def test_concurrent_redeem_seats_and_renewal(self):
        _, old = self.issue()
        st, _ = self.call("POST", "/admin/tenants/%s/subscription" % self.one["id"],
                          {"modules": ["ai"], "seats": 2, "max_levels": 3}, self.admin)
        self.assertEqual(st, 200)
        self.assertEqual(self.redeem(old["code"])[0], 400)
        _, inv = self.issue()
        _, another = self.issue()
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
            result = list(pool.map(lambda name: self.redeem(inv["code"], name)[0], ["userA", "userB"]))
        self.assertEqual(sorted(result), [200,400])
        self.assertEqual(self.redeem(another["code"], "userC")[0], 409)
        self.assertEqual(self.issue()[0], 409)
        self.assertEqual(len(self.call("GET", "/panel/users", token=self.owner)[1]["users"]), 2)

    def test_default_off_and_test_mode_off(self):
        for env_changes in ({}, {"HUB_ENABLE_INVITES": "1", "HUB_TEST_MODE": "1"}):
            self.server.terminate()
            self.server.communicate(timeout=5)
            env = dict(self.env)
            env.pop("HUB_ENABLE_INVITES", None)
            env.update(env_changes)
            self.server = subprocess.Popen([sys.executable, str(ROOT / "hub/server.py")],
                                           env=env, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
            for _ in range(100):
                try:
                    status, result = self.call("GET", "/health")
                    if status == 200: break
                except OSError:
                    time.sleep(.05)
            else: self.fail("Server failed to start")
            self.assertFalse(result["invite_onboarding"])
            for p, token in (("/panel/invites", self.owner),
                            ("/admin/tenants/%s/invites" % self.one["id"], self.admin)):
                self.assertEqual(self.call("GET", p, token=token)[0], 404)
                self.assertEqual(self.call("POST", p, {}, token)[0], 404)
                self.assertEqual(self.call("DELETE", p + "/1", token=token)[0], 404)
            self.assertEqual(self.redeem("not-a-code")[0], 404)
            self.login("ownerFirst", "OwnerPass2026!")

    def test_rate_limit(self):
        for _ in range(20):
            self.assertEqual(self.redeem("not-a-code")[0], 400)
        self.assertEqual(self.redeem("not-a-code")[0], 429)

if __name__ == "__main__":
    unittest.main(verbosity=2)
