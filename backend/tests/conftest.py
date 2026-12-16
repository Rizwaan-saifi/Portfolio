import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

# settings for the tests (these override any real .env)
from app.security import hash_passcode  # noqa: E402

os.environ["ADMIN_PASSCODE_HASH"] = hash_passcode("test-passcode", iterations=1000)
os.environ["JWT_SECRET"] = "x" * 48
os.environ["CORS_ORIGINS"] = "http://localhost:5173"
os.environ["ENV"] = "dev"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from mongomock_motor import AsyncMongoMockClient  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.main import create_app  # noqa: E402
from app.security import limiter  # noqa: E402


@pytest.fixture()
def client():
    get_settings.cache_clear()
    limiter._ip.clear()
    limiter._all.clear()
    app = create_app()
    app.state.db = AsyncMongoMockClient()["test"]
    return TestClient(app)


@pytest.fixture()
def auth(client):
    res = client.post("/api/auth/login", json={"passcode": "test-passcode"})
    assert res.status_code == 200
    return {"Authorization": f"Bearer {res.json()['token']}"}
