from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
import subprocess, json, re, sqlite3, hashlib, secrets, os
from urllib.parse import urlparse, parse_qs, quote
import urllib.request, urllib.parse

TYPES = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
         ".gif": "image/gif", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm", ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8"}
DB = os.path.expanduser("~/roleplay-auth.db")

def db():
    c = sqlite3.connect(DB)
    c.execute("CREATE TABLE IF NOT EXISTS users(username TEXT PRIMARY KEY, salt TEXT, pw TEXT, settings TEXT DEFAULT '{}')")
    c.execute("CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, username TEXT)")
    c.execute("CREATE TABLE IF NOT EXISTS usage(username TEXT, day TEXT, kind TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(username,day,kind))")
    c.execute("CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, char_id TEXT, role TEXT, content TEXT, ts INTEGER)")
    return c

def pw_hash(salt, pw):
    return hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), 200000).hex()

def user_dir(u):
    return "/workspace/users/" + u

def rewrite(cmd, u):
    # /workspace/... -> /workspace/users/<u>/...（已是 users/ 的不動）
    cmd = re.sub(r"/workspace/(?!users/)", user_dir(u) + "/", cmd)
    return re.sub(r"/workspace(?![\w/-])", user_dir(u), cmd)

class H(BaseHTTPRequestHandler):
    def send_json(self, code, obj):
        self.send_response(code); self.send_header("content-type", "application/json"); self.end_headers()
        self.wfile.write(json.dumps(obj).encode())

    def auth_user(self):
        tok = (self.headers.get("authorization") or "").replace("Bearer ", "").strip()
        if not tok:
            q = parse_qs(urlparse(self.path).query)
            tok = (q.get("token") or [""])[0]
        if not tok:
            return None
        c = db(); row = c.execute("SELECT username FROM sessions WHERE token=?", (tok,)).fetchone(); c.close()
        return row[0] if row else None

    def user_level(self, u):
        if not u: return 0
        if u == "ccckmit": return 5
        c = db(); row = c.execute("SELECT settings FROM users WHERE username=?", (u,)).fetchone(); c.close()
        try: return int(json.loads((row[0] if row else "{}") or "{}").get("level", 1))
        except Exception: return 1

    DEFAULT_LIMITS = {0: {"model": 0, "terminal": 0}, 1: {"model": 100000, "terminal": 50},
              2: {"model": 500000, "terminal": 200}, 3: {"model": 2000000, "terminal": 1000},
              4: {"model": 20000000, "terminal": 5000}, 5: {"model": 100000000, "terminal": 100000}}
    def limits(self):
        c = db()
        c.execute("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT)")
        row = c.execute("SELECT v FROM kv WHERE k='limits'").fetchone(); c.close()
        out = {k: dict(v) for k, v in self.DEFAULT_LIMITS.items()}
        if row:
            try:
                for k, v in json.loads(row[0]).items():
                    out[int(k)] = {"model": int(v.get("model", 0)), "terminal": int(v.get("terminal", 0))}
            except Exception: pass
        return out
    def use_quota(self, u, kind):
        lv = self.user_level(u)
        limit = self.limits().get(lv, {}).get(kind, 0)
        if limit <= 0: return False, 0, limit
        import datetime
        day = datetime.date.today().isoformat()
        c = db()
        row = c.execute("SELECT n FROM usage WHERE username=? AND day=? AND kind=?", (u, day, kind)).fetchone()
        n = row[0] if row else 0
        if n >= limit:
            c.close(); return False, n, limit
        c.execute("INSERT INTO usage(username,day,kind,n) VALUES(?,?,?,1) ON CONFLICT(username,day,kind) DO UPDATE SET n=n+1", (u, day, kind))
        c.commit(); c.close()
        return True, n + 1, limit
    def usage_today(self, u):
        import datetime
        day = datetime.date.today().isoformat()
        c = db(); out = {}
        for kind, n in c.execute("SELECT kind,n FROM usage WHERE username=? AND day=?", (u, day)):
            out[kind] = n
        c.close(); return out
    def do_POST(self):
        path = urlparse(self.path).path
        if path in ("/auth/history", "/auth/history-clear"):
            u = self.auth_user()
            if not u:
                return self.send_json(401, {"ok": False, "error": "請先登入"})
            n = int(self.headers.get("content-length", 0))
            body = json.loads(self.rfile.read(n) or b"{}")
            c = db()
            char_id = str(body.get("char_id", ""))[:80]
            if path == "/auth/history-clear":
                c.execute("DELETE FROM messages WHERE username=? AND char_id=?", (u, char_id)); c.commit(); c.close()
                return self.send_json(200, {"ok": True})
            msgs = body.get("messages") or []
            existing = c.execute("SELECT role,content FROM messages WHERE username=? AND char_id=? ORDER BY id", (u, char_id)).fetchall()
            seen = set((r[0], r[1]) for r in existing)
            added = 0
            for m in msgs:
                role, content = str(m.get("role", "")), str(m.get("content", ""))
                if not content or (role, content) in seen:
                    continue
                c.execute("INSERT INTO messages(username,char_id,role,content,ts) VALUES(?,?,?,?,strftime('%s','now'))", (u, char_id, role, content))
                seen.add((role, content)); added += 1
            c.commit()
            rows = c.execute("SELECT role,content FROM messages WHERE username=? AND char_id=? ORDER BY id DESC LIMIT 200", (u, char_id)).fetchall()[::-1]
            c.close()
            return self.send_json(200, {"ok": True, "added": added, "messages": [{"role": r[0], "content": r[1]} for r in rows]})
        if path in ("/auth/register", "/auth/login", "/auth/settings", "/auth/logout"):
            n = int(self.headers.get("content-length", 0))
            body = json.loads(self.rfile.read(n) or b"{}")
            c = db()
            if path == "/auth/logout":
                tok = (self.headers.get("authorization") or "").replace("Bearer ", "").strip()
                c.execute("DELETE FROM sessions WHERE token=?", (tok,)); c.commit(); c.close()
                return self.send_json(200, {"ok": True})
            if path == "/auth/settings":
                u = self.auth_user()
                if not u:
                    c.close(); return self.send_json(401, {"ok": False, "error": "請先登入"})
                row = c.execute("SELECT settings FROM users WHERE username=?", (u,)).fetchone()
                old_s = json.loads((row[0] if row else "{}") or "{}")
                new_s = body.get("settings") or {}
                for k in ("level", "email", "google"):
                    if k in old_s: new_s[k] = old_s[k]
                c.execute("UPDATE users SET settings=? WHERE username=?", (json.dumps(new_s), u))
                c.commit(); c.close(); return self.send_json(200, {"ok": True})
            username = str(body.get("username", "")).strip().lower()
            pw = str(body.get("password", ""))
            if not re.fullmatch(r"[a-z0-9_.-]{3,32}", username):
                c.close(); return self.send_json(400, {"ok": False, "error": "帳號需 3-32 字元英數字"})
            if len(pw) < 6:
                c.close(); return self.send_json(400, {"ok": False, "error": "密碼至少 6 字元"})
            row = c.execute("SELECT salt,pw,settings FROM users WHERE username=?", (username,)).fetchone()
            if path == "/auth/register":
                if row:
                    c.close(); return self.send_json(409, {"ok": False, "error": "帳號已存在"})
                salt = secrets.token_hex(16)
                c.execute("INSERT INTO users VALUES(?,?,?,?)", (username, salt, pw_hash(salt, pw), "{}"))
            else:
                if not row or pw_hash(row[0], pw) != row[1]:
                    c.close(); return self.send_json(401, {"ok": False, "error": "帳號或密碼錯誤"})
            tok = secrets.token_hex(32)
            c.execute("INSERT INTO sessions VALUES(?,?)", (tok, username)); c.commit()
            settings = json.loads((row[2] if row else "{}") or "{}")
            c.close()
            subprocess.run(["docker", "exec", "roleplayer-sandbox", "mkdir", "-p",
                            user_dir(username) + "/inbox", user_dir(username) + "/plots",
                            user_dir(username) + "/context/shared", user_dir(username) + "/logs",
                            user_dir(username) + "/avatars"], capture_output=True, timeout=30)
            return self.send_json(200, {"ok": True, "token": tok, "username": username, "settings": settings, "level": self.user_level(username)})

        if path in ("/auth/admin/users", "/auth/admin/set-level", "/auth/admin/set-limits"):
            u = self.auth_user()
            if self.user_level(u) < 5:
                return self.send_json(403, {"ok": False, "error": "只有管理員可以"})
            n = int(self.headers.get("content-length", 0))
            body = json.loads(self.rfile.read(n) or b"{}") if n else {}
            c = db()
            if path == "/auth/admin/set-level":
                target = str(body.get("username", "")).strip().lower()
                level = max(1, min(5, int(body.get("level", 1))))
                row = c.execute("SELECT settings FROM users WHERE username=?", (target,)).fetchone()
                if not row:
                    c.close(); return self.send_json(404, {"ok": False, "error": "用戶不存在"})
                d = json.loads(row[0] or "{}"); d["level"] = level
                c.execute("UPDATE users SET settings=? WHERE username=?", (json.dumps(d), target))
                c.commit()
            if path == "/auth/admin/set-limits":
                c.execute("CREATE TABLE IF NOT EXISTS kv(k TEXT PRIMARY KEY, v TEXT)")
                c.execute("INSERT INTO kv(k,v) VALUES('limits',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v",
                          (json.dumps(body.get("limits") or {}),))
                c.commit()
            users = []
            for name, st in c.execute("SELECT username,settings FROM users ORDER BY username"):
                d = json.loads(st or "{}")
                users.append({"username": name, "email": d.get("email", ""),
                              "level": 5 if name == "ccckmit" else int(d.get("level", 1))})
            c.close()
            return self.send_json(200, {"ok": True, "users": users, "limits": self.limits()})

        if path == "/model":
            u = self.auth_user()
            if self.user_level(u) < 1:
                return self.send_json(403, {"ok": False, "error": "請先登入才能聊天"})
            limit_q = self.limits().get(self.user_level(u), {}).get("model", 0)
            used_q = self.usage_today(u).get("model", 0)
            if used_q >= limit_q:
                return self.send_json(429, {"ok": False, "error": "今日模型使用量已達上限（" + str(used_q // 1000) + "K/" + str(limit_q // 1000) + "K tokens），明天重置或升級"})
            n = int(self.headers.get("content-length", 0))
            body = json.loads(self.rfile.read(n) or b"{}")
            c = db(); row = c.execute("SELECT settings FROM users WHERE username='ccckmit'").fetchone(); c.close()
            owner = json.loads((row[0] if row else "{}") or "{}")
            prov = body.get("provider") or owner.get("provider") or "minimax"
            payload = body.get("body") or {}
            payload.pop("stream", None)
            if not payload.get("model") or prov != owner.get("provider"):
                payload["model"] = owner.get("model") or payload.get("model") or "MiniMax-M3.1-Flash"
            url = "https://api.minimaxi.com/v1/chat/completions" if prov == "minimax" else "https://integrate.api.nvidia.com/v1/chat/completions"
            try:
                req = urllib.request.Request(url, data=json.dumps(payload).encode(),
                    headers={"content-type": "application/json", "authorization": "Bearer " + (owner.get("key") or "")})
                with urllib.request.urlopen(req, timeout=120) as resp:
                    data = json.loads(resp.read())
                    tokens = int((data.get("usage") or {}).get("total_tokens") or 0)
                    if tokens:
                        import datetime
                        c = db()
                        c.execute("INSERT INTO usage(username,day,kind,n) VALUES(?,?,?,?) ON CONFLICT(username,day,kind) DO UPDATE SET n=n+excluded.n",
                                  (u, datetime.date.today().isoformat(), "model", tokens))
                        c.commit(); c.close()
                    return self.send_json(resp.status, data)
            except urllib.error.HTTPError as e:
                return self.send_json(e.code, {"ok": False, "error": "站長 key 模型錯誤 HTTP " + str(e.code)})
            except Exception as e:
                return self.send_json(500, {"ok": False, "error": str(e)[:200]})
        u = self.auth_user()
        if not u:
            return self.send_json(401, {"ok": False, "error": "請先登入才能使用終端機/傳送盒", "out": "請先登入才能使用終端機/傳送盒"})
        if self.user_level(u) < 1:
            return self.send_json(403, {"ok": False, "error": "請先登入", "out": "請先登入"})
        if path != "/upload":
            ok_q, used_q, limit_q = self.use_quota(u, "terminal")
            if not ok_q:
                return self.send_json(429, {"ok": False, "error": "今日終端機使用量已達上限（" + str(used_q) + "/" + str(limit_q) + "）", "out": "今日終端機使用量已達上限（" + str(used_q) + "/" + str(limit_q) + "），明天重置或升級"})
        if path == "/upload":
            q = parse_qs(urlparse(self.path).query)
            name = (q.get("name") or ["file"])[0]
            parts = [p for p in name.replace(chr(92), "/").split("/") if p and p not in (".", "..")]
            sub = re.sub(r"[^\w-]+", "_", parts[0])[:60] if len(parts) > 1 else ""
            name = re.sub(r"[^\w.\-]+", "_", parts[-1] if parts else "file")[:120] or "file"
            rel = (sub + "/" + name) if sub else name
            n = int(self.headers.get("content-length", 0))
            if n <= 0 or n > 20 * 1024 * 1024:
                return self.send_json(413, {"ok": False, "error": "檔案大小不合（上限 20MB）"})
            data = self.rfile.read(n)
            try:
                dest = user_dir(u) + "/inbox/" + rel
                subprocess.run(["docker", "exec", "roleplayer-sandbox", "mkdir", "-p", user_dir(u) + "/inbox/" + sub], capture_output=True, timeout=30)
                out = subprocess.run(["docker", "exec", "-i", "roleplayer-sandbox", "sh", "-c", "cat > " + dest],
                                     input=data, capture_output=True, timeout=60)
                return self.send_json(200 if out.returncode == 0 else 500,
                                      {"ok": out.returncode == 0, "path": "/workspace/inbox/" + rel})
            except Exception as e:
                return self.send_json(500, {"ok": False, "error": str(e)})
        n = int(self.headers.get("content-length", 0))
        body = json.loads(self.rfile.read(n) or b"{}")
        cmd = rewrite(re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m.group(1), 16)), str(body.get("cmd", ""))[:20000]), u)
        full = "mkdir -p {d}/inbox {d}/plots {d}/context/shared {d}/logs {d}/avatars && cd {d} && HOME={d} sh".format(d=user_dir(u))
        def plot_mtimes():
            try:
                o = subprocess.run(["docker", "exec", "roleplayer-sandbox", "sh", "-c",
                                    "stat -c '%Y %n' " + user_dir(u) + "/plots/latest.* 2>/dev/null"],
                                   capture_output=True, text=True, timeout=10)
                return dict((ln.split(" ", 1)[1], ln.split(" ", 1)[0]) for ln in o.stdout.strip().splitlines() if " " in ln)
            except Exception:
                return {}
        before_plots = plot_mtimes()
        try:
            out = subprocess.run(["docker", "exec", "-i", "roleplayer-sandbox", "sh", "-c", full],
                                 input=cmd, capture_output=True, text=True, timeout=120)
            data = {"out": (out.stdout + out.stderr)[-20000:]}
            after_plots = plot_mtimes()
            changed = [p for p, m in after_plots.items() if before_plots.get(p) != m]
            if changed and "[[PLOT:" not in data["out"]:
                rank = lambda p: 4 if p.endswith((".html", ".htm")) else 3 if p.endswith((".mp4", ".webm")) else 2 if p.endswith(".svg") else 1
                best = sorted(changed, key=rank).pop()
                rel = "/workspace" + best[len(user_dir(u)):]
                data["out"] += "\n[[PLOT:" + rel + "]]"
        except subprocess.TimeoutExpired:
            data = {"out": "指令逾時（120 秒）"}
        except Exception as e:
            data = {"out": str(e)}
        return self.send_json(200, data)


    def google_cfg(self):
        try:
            with open(os.path.expanduser("~/roleplay-google.json")) as f: return json.load(f)
        except Exception:
            return None
    def redirect(self, loc):
        self.send_response(302); self.send_header("location", loc); self.end_headers()
    def google_login(self):
        cfg = self.google_cfg()
        if not cfg: return self.send_json(500, {"ok": False, "error": "Google 登錄尚未設定"})
        q = urllib.parse.urlencode({"client_id": cfg["client_id"],
            "redirect_uri": "https://roleplay.rucloud.cc/api/auth/google/callback",
            "response_type": "code", "scope": "openid email profile", "prompt": "select_account"})
        return self.redirect("https://accounts.google.com/o/oauth2/v2/auth?" + q)
    def google_callback(self):
        cfg = self.google_cfg()
        if not cfg: return self.send_json(500, {"ok": False, "error": "Google 登錄尚未設定"})
        code = (parse_qs(urlparse(self.path).query).get("code") or [""])[0]
        try:
            data = urllib.parse.urlencode({"code": code, "client_id": cfg["client_id"],
                "client_secret": cfg["client_secret"],
                "redirect_uri": "https://roleplay.rucloud.cc/api/auth/google/callback",
                "grant_type": "authorization_code"}).encode()
            tok = json.loads(urllib.request.urlopen(urllib.request.Request(
                "https://oauth2.googleapis.com/token", data=data), timeout=30).read())
            req = urllib.request.Request("https://openidconnect.googleapis.com/v1/userinfo",
                headers={"authorization": "Bearer " + tok["access_token"]})
            info = json.loads(urllib.request.urlopen(req, timeout=30).read())
        except Exception as e:
            return self.redirect("https://roleplay.rucloud.cc/#google-error=" + quote(str(e)[:120]))
        email = (info.get("email") or "").lower()
        base = re.sub(r"[^a-z0-9_.-]", "_", email.split("@")[0])[:28] or "google"
        c = db(); username = base; i = 1
        while True:
            row = c.execute("SELECT settings FROM users WHERE username=?", (username,)).fetchone()
            if not row:
                salt = secrets.token_hex(16)
                c.execute("INSERT INTO users(username,salt,pw,settings) VALUES(?,?,?,?)",
                          (username, salt, pw_hash(salt, secrets.token_hex(16)),
                           json.dumps({"email": email, "google": True})))
                break
            try:
                if json.loads(row[0] or "{}").get("email") == email: break
            except Exception: pass
            i += 1; username = base + str(i)
        token = secrets.token_hex(32)
        c.execute("INSERT INTO sessions(token,username) VALUES(?,?)", (token, username))
        c.commit(); c.close()
        for d in ("inbox", "plots", "context/shared", "logs", "avatars"):
            subprocess.run(["docker", "exec", "roleplayer-sandbox", "mkdir", "-p",
                            user_dir(username) + "/" + d], capture_output=True, timeout=30)
        return self.redirect("https://roleplay.rucloud.cc/#google-token=" + token + "&user=" + quote(username))
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/auth/google":
            return self.google_login()
        if path == "/auth/google/callback":
            return self.google_callback()
        if path == "/auth/me":
            u = self.auth_user()
            if not u:
                return self.send_json(401, {"ok": False})
            c = db(); row = c.execute("SELECT settings FROM users WHERE username=?", (u,)).fetchone(); c.close()
            return self.send_json(200, {"ok": True, "username": u, "level": self.user_level(u), "usage": self.usage_today(u), "limits": self.limits().get(self.user_level(u), {}), "settings": json.loads((row[0] if row else "{}") or "{}")})
        u = self.auth_user()
        if not u:
            self.send_response(401); self.end_headers(); self.wfile.write(b"login required"); return
        q = parse_qs(urlparse(self.path).query)
        p = rewrite((q.get("path") or [""])[0], u)
        m = re.fullmatch(r"/workspace/users/[\w.-]+/[\w./-]+\.(png|jpg|jpeg|gif|svg|webp|html|htm|mp4|webm)", p)
        if not m or ".." in p:
            self.send_response(400); self.end_headers(); self.wfile.write(b"bad path"); return
        try:
            out = subprocess.run(["docker", "exec", "roleplayer-sandbox", "cat", p], capture_output=True, timeout=30)
            if out.returncode != 0 or not out.stdout or len(out.stdout) > 10 * 1024 * 1024:
                self.send_response(404); self.end_headers(); self.wfile.write(b"not found"); return
            self.send_response(200)
            self.send_header("content-type", TYPES["." + m.group(1).lower()])
            self.send_header("cache-control", "no-store"); self.end_headers()
            self.wfile.write(out.stdout)
        except Exception as e:
            self.send_response(500); self.end_headers(); self.wfile.write(str(e).encode())

    def log_message(self, *a):
        pass

ThreadingHTTPServer(("127.0.0.1", 8798), H).serve_forever()
