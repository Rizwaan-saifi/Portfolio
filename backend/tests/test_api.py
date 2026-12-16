PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


def test_health(client):
    assert client.get("/api/health").json() == {"ok": True}


def test_content_starts_empty(client):
    data = client.get("/api/content").json()
    assert data["education"] is None and data["skills"] is None and data["projects"] is None
    assert data["resume"] == {"exists": False}


def test_login(client):
    assert client.post("/api/auth/login", json={"passcode": "nope"}).status_code == 401
    assert client.post("/api/auth/login", json={"passcode": ""}).status_code == 422
    ok = client.post("/api/auth/login", json={"passcode": "test-passcode"})
    assert ok.status_code == 200 and ok.json()["expiresIn"] > 0


def test_login_is_rate_limited(client):
    for _ in range(5):
        assert client.post("/api/auth/login", json={"passcode": "bad"}).status_code == 401
    # even the right passcode is refused while blocked
    assert client.post("/api/auth/login", json={"passcode": "test-passcode"}).status_code == 429


def test_writes_need_a_token(client):
    body = [{"title": "X", "place": "Y", "period": "Z"}]
    assert client.put("/api/content/education", json=body).status_code == 401
    assert client.put("/api/content/education", json=body, headers={"Authorization": "Bearer junk"}).status_code == 401
    assert client.post("/api/resume", files={"file": ("a.pdf", PDF, "application/pdf")}).status_code == 401
    assert client.delete("/api/resume").status_code == 401
    assert client.get("/api/auth/me").status_code == 401


def test_education_roundtrip_and_reset(client, auth):
    body = [{"title": "MCA", "place": "IGNOU", "period": "2026", "note": ""}]
    assert client.put("/api/content/education", json=body, headers=auth).status_code == 200
    assert client.get("/api/content").json()["education"][0]["title"] == "MCA"
    assert client.put("/api/content/education", json=[], headers=auth).status_code == 422
    assert client.delete("/api/content/education", headers=auth).status_code == 200
    assert client.get("/api/content").json()["education"] is None
    assert client.delete("/api/content/nothing", headers=auth).status_code == 404


def test_skills_validation(client, auth):
    assert client.put("/api/content/skills", json={"Languages": ["Python", " "]}, headers=auth).json() == {
        "Languages": ["Python"]
    }
    assert client.put("/api/content/skills", json={}, headers=auth).status_code == 422
    assert client.put("/api/content/skills", json={"A": []}, headers=auth).status_code == 422


def test_projects(client, auth):
    good = {"title": "Smart ATS", "summary": "Ranks resumes", "stack": ["Python"], "live": "", "github": "https://github.com/x"}
    saved = client.put("/api/content/projects", json=[good, good], headers=auth).json()
    ids = [p["id"] for p in saved]
    assert len(set(ids)) == 2 and all(ids)          # every project gets its own id
    assert saved[0]["icon"] == "code" and saved[0]["tag"] == "Project"

    bad = {**good, "live": "javascript:alert(1)"}
    assert client.put("/api/content/projects", json=[bad], headers=auth).status_code == 422
    assert client.put("/api/content/projects", json=[], headers=auth).json() == []   # empty list is allowed
    assert client.get("/api/content").json()["projects"] == []


def test_resume_upload_download_delete(client, auth):
    assert client.get("/api/resume").status_code == 404

    notpdf = client.post("/api/resume", files={"file": ("a.pdf", b"hello", "application/pdf")}, headers=auth)
    assert notpdf.status_code == 400

    up = client.post("/api/resume", files={"file": ("cv.pdf", PDF, "application/pdf")}, headers=auth)
    assert up.status_code == 200 and up.json()["exists"] is True

    info = client.get("/api/content").json()["resume"]
    assert info["exists"] and info["size"] == len(PDF)

    view = client.get("/api/resume")
    assert view.status_code == 200 and view.content == PDF
    assert view.headers["content-type"] == "application/pdf"
    assert view.headers["content-disposition"].startswith("inline")

    dl = client.get("/api/resume?download=1")
    assert dl.headers["content-disposition"].startswith("attachment")

    again = client.get("/api/resume", headers={"If-None-Match": view.headers["etag"]})
    assert again.status_code == 304

    assert client.delete("/api/resume", headers=auth).status_code == 200
    assert client.get("/api/resume").status_code == 404


def test_resume_too_large(client, auth):
    big = b"%PDF" + b"0" * (5 * 1024 * 1024 + 10)
    res = client.post("/api/resume", files={"file": ("big.pdf", big, "application/pdf")}, headers=auth)
    assert res.status_code == 413


def test_cors_only_for_the_website(client):
    ok = client.options(
        "/api/content",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"},
    )
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    other = client.options(
        "/api/content",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
    )
    assert "access-control-allow-origin" not in other.headers
