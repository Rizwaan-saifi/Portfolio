import base64
import hashlib
import hmac
import os
import threading
import time
from collections import deque

import jwt

ALGORITHM = "HS256"
ITERATIONS = 200_000


def _b64e(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _b64d(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def hash_passcode(passcode: str, iterations: int = ITERATIONS) -> str:
    """Return 'pbkdf2_sha256.<iterations>.<salt>.<hash>' (safe to store in an env var)."""
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", passcode.encode(), salt, iterations)
    return f"pbkdf2_sha256.{iterations}.{_b64e(salt)}.{_b64e(digest)}"


def verify_passcode(passcode: str, stored: str) -> bool:
    try:
        scheme, iterations, salt, digest = stored.split(".")
        if scheme != "pbkdf2_sha256":
            return False
        expected = _b64d(digest)
        actual = hashlib.pbkdf2_hmac("sha256", passcode.encode(), _b64d(salt), int(iterations))
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, expected)


def create_token(secret: str, hours: int) -> tuple[str, int]:
    now = int(time.time())
    expires_in = hours * 3600
    payload = {"sub": "owner", "iat": now, "exp": now + expires_in}
    return jwt.encode(payload, secret, algorithm=ALGORITHM), expires_in


def decode_token(token: str, secret: str) -> dict:
    return jwt.decode(token, secret, algorithms=[ALGORITHM], options={"require": ["exp", "sub"]})


class LoginLimiter:
    """Slows down passcode guessing: failures per IP and failures overall (in memory)."""

    def __init__(self, per_ip: int = 5, overall: int = 30, window: int = 15 * 60):
        self.per_ip = per_ip
        self.overall = overall
        self.window = window
        self._ip: dict[str, deque] = {}
        self._all: deque = deque()
        self._lock = threading.Lock()

    def _trim(self, q: deque, now: float) -> None:
        while q and now - q[0] > self.window:
            q.popleft()

    def blocked(self, ip: str) -> bool:
        now = time.time()
        with self._lock:
            q = self._ip.setdefault(ip, deque())
            self._trim(q, now)
            self._trim(self._all, now)
            return len(q) >= self.per_ip or len(self._all) >= self.overall

    def fail(self, ip: str) -> None:
        now = time.time()
        with self._lock:
            self._ip.setdefault(ip, deque()).append(now)
            self._all.append(now)

    def reset(self, ip: str) -> None:
        with self._lock:
            self._ip.pop(ip, None)


limiter = LoginLimiter()
