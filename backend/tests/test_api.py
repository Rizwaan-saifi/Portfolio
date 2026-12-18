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


PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 16


def test_vlogs_need_token_for_writes(client):
    body = {"title": "Day 1", "summary": "Started building"}
    assert client.post("/api/vlogs", json=body).status_code == 401
    assert client.put("/api/vlogs/abc", json=body).status_code == 401
    assert client.delete("/api/vlogs/abc").status_code == 401
    assert client.post("/api/vlogs/abc/photos", files=[("files", ("a.png", PNG, "image/png"))]).status_code == 401
    assert client.delete("/api/vlogs/abc/photos/p1").status_code == 401


def test_vlogs_roundtrip_and_photos(client, auth):
    assert client.get("/api/vlogs").json() == []

    # Invalid date rejected
    bad_date = client.post("/api/vlogs", json={"title": "X", "summary": "Y", "date": "not-a-date"}, headers=auth)
    assert bad_date.status_code == 422

    # Create vlog
    created = client.post(
        "/api/vlogs",
        json={
            "title": "Trip to Dharwad",
            "summary": "First campus visit",
            "description": "Walked through the campus and met peers.",
            "thoughts": "Excited for the AI/ML journey!",
            "date": "2026-12-18",
        },
        headers=auth,
    )
    assert created.status_code == 201
    vlog = created.json()
    vid = vlog["id"]
    assert vlog["title"] == "Trip to Dharwad" and vlog["date"] == "2026-12-18" and vlog["photos"] == []

    # Reject non-image upload
    bad_img = client.post(
        f"/api/vlogs/{vid}/photos",
        files=[("files", ("fake.png", b"not an image", "image/png"))],
        headers=auth,
    )
    assert bad_img.status_code == 400

    # Upload multiple valid photos (PNG + JPEG)
    up = client.post(
        f"/api/vlogs/{vid}/photos",
        files=[
            ("files", ("one.png", PNG, "image/png")),
            ("files", ("two.jpg", JPEG, "image/jpeg")),
        ],
        headers=auth,
    )
    assert up.status_code == 200
    photos = up.json()["photos"]
    assert len(photos) == 2
    p1, p2 = photos[0]["id"], photos[1]["id"]

    # Serve photo + ETag / 304
    res_p1 = client.get(f"/api/vlogs/photos/{p1}")
    assert res_p1.status_code == 200 and res_p1.content == PNG
    assert res_p1.headers["content-type"] == "image/png"
    assert client.get(f"/api/vlogs/photos/{p1}", headers={"If-None-Match": res_p1.headers["etag"]}).status_code == 304

    res_p2 = client.get(f"/api/vlogs/photos/{p2}")
    assert res_p2.status_code == 200 and res_p2.headers["content-type"] == "image/jpeg"

    # Update vlog text
    upd = client.put(
        f"/api/vlogs/{vid}",
        json={
            "title": "Trip to IIT Dharwad",
            "summary": "Updated summary",
            "description": "More details here.",
            "thoughts": "Grateful for the experience.",
            "date": "2026-12-18",
        },
        headers=auth,
    )
    assert upd.status_code == 200 and upd.json()["title"] == "Trip to IIT Dharwad"
    assert len(upd.json()["photos"]) == 2

    # Delete a single photo
    del_p = client.delete(f"/api/vlogs/{vid}/photos/{p1}", headers=auth)
    assert del_p.status_code == 200 and [p["id"] for p in del_p.json()["photos"]] == [p2]
    assert client.get(f"/api/vlogs/photos/{p1}").status_code == 404

    # Delete whole vlog cascades remaining photo
    assert client.delete(f"/api/vlogs/{vid}", headers=auth).status_code == 200
    assert client.get(f"/api/vlogs/photos/{p2}").status_code == 404
    assert client.get("/api/vlogs").json() == []

