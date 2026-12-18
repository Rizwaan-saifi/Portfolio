import datetime
import time
import uuid

from bson import Binary
from fastapi import APIRouter, Depends, HTTPException, Request, Response, UploadFile

from ..config import Settings, get_settings
from ..deps import get_db, require_owner
from ..models import VlogBody

router = APIRouter(prefix="/api/vlogs", tags=["vlogs"])

MAX_PHOTOS_PER_VLOG = 12


def _detect_image_type(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    return None


def _serialize(doc: dict) -> dict:
    return {
        "id": doc["_id"],
        "title": doc.get("title", ""),
        "summary": doc.get("summary", ""),
        "description": doc.get("description", ""),
        "thoughts": doc.get("thoughts", ""),
        "date": doc.get("date", ""),
        "photos": doc.get("photos", []),
        "createdAt": doc.get("createdAt", 0),
        "updatedAt": doc.get("updatedAt", 0),
    }


@router.get("")
async def list_vlogs(db=Depends(get_db)):
    """Public. Returns all vlogs, newest first."""
    docs = [doc async for doc in db.vlogs.find({}).sort("createdAt", -1)]
    return [_serialize(doc) for doc in docs]


@router.get("/photos/{photo_id}")
async def get_vlog_photo(photo_id: str, request: Request, db=Depends(get_db)):
    """Public. Serves a single vlog photo stored in MongoDB."""
    doc = await db.vlog_photos.find_one({"_id": photo_id})
    if not doc:
        raise HTTPException(404, "Photo not found.")

    etag = f'"{doc["version"]}-{doc["size"]}"'
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag})

    return Response(
        content=bytes(doc["data"]),
        media_type=doc.get("contentType", "image/jpeg"),
        headers={
            "ETag": etag,
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.post("", status_code=201, dependencies=[Depends(require_owner)])
async def create_vlog(body: VlogBody, db=Depends(get_db)):
    now = int(time.time() * 1000)
    vlog_id = uuid.uuid4().hex[:12]
    date_str = body.date or datetime.date.today().isoformat()
    doc = {
        "_id": vlog_id,
        "title": body.title,
        "summary": body.summary,
        "description": body.description,
        "thoughts": body.thoughts,
        "date": date_str,
        "photos": [],
        "createdAt": now,
        "updatedAt": now,
    }
    await db.vlogs.insert_one(doc)
    return _serialize(doc)


@router.put("/{vlog_id}", dependencies=[Depends(require_owner)])
async def update_vlog(vlog_id: str, body: VlogBody, db=Depends(get_db)):
    existing = await db.vlogs.find_one({"_id": vlog_id})
    if not existing:
        raise HTTPException(404, "Vlog not found.")

    now = int(time.time() * 1000)
    update = {
        "title": body.title,
        "summary": body.summary,
        "description": body.description,
        "thoughts": body.thoughts,
        "date": body.date or existing.get("date") or datetime.date.today().isoformat(),
        "updatedAt": now,
    }
    await db.vlogs.update_one({"_id": vlog_id}, {"$set": update})
    existing.update(update)
    return _serialize(existing)


@router.delete("/{vlog_id}", dependencies=[Depends(require_owner)])
async def delete_vlog(vlog_id: str, db=Depends(get_db)):
    existing = await db.vlogs.find_one({"_id": vlog_id})
    if not existing:
        raise HTTPException(404, "Vlog not found.")

    await db.vlog_photos.delete_many({"vlogId": vlog_id})
    await db.vlogs.delete_one({"_id": vlog_id})
    return {"deleted": vlog_id}


@router.post("/{vlog_id}/photos", dependencies=[Depends(require_owner)])
async def upload_vlog_photos(
    vlog_id: str,
    files: list[UploadFile],
    db=Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    existing = await db.vlogs.find_one({"_id": vlog_id})
    if not existing:
        raise HTTPException(404, "Vlog not found.")
    if not files:
        raise HTTPException(400, "Please choose at least one photo to upload.")

    current_photos = existing.get("photos", [])
    if len(current_photos) + len(files) > MAX_PHOTOS_PER_VLOG:
        raise HTTPException(
            400,
            f"Each vlog can have up to {MAX_PHOTOS_PER_VLOG} photos.",
        )

    limit = settings.max_resume_mb * 1024 * 1024
    prepared: list[tuple[dict, dict]] = []
    now = int(time.time() * 1000)

    # Validate every photo before inserting any into MongoDB
    for file in files:
        chunks: list[bytes] = []
        size = 0
        while chunk := await file.read(64 * 1024):
            size += len(chunk)
            if size > limit:
                raise HTTPException(
                    413,
                    f"Each photo must be smaller than {settings.max_resume_mb} MB.",
                )
            chunks.append(chunk)
        data = b"".join(chunks)
        content_type = _detect_image_type(data)
        if not content_type:
            raise HTTPException(
                400,
                "Only valid JPEG, PNG, WebP, or GIF image files are allowed.",
            )
        photo_id = uuid.uuid4().hex[:16]
        photo_doc = {
            "_id": photo_id,
            "vlogId": vlog_id,
            "data": Binary(data),
            "contentType": content_type,
            "size": size,
            "version": now,
        }
        photo_meta = {
            "id": photo_id,
            "contentType": content_type,
            "size": size,
            "version": now,
        }
        prepared.append((photo_doc, photo_meta))

    for photo_doc, _ in prepared:
        await db.vlog_photos.insert_one(photo_doc)

    new_metas = [meta for _, meta in prepared]
    updated_photos = [*current_photos, *new_metas]
    await db.vlogs.update_one(
        {"_id": vlog_id},
        {"$set": {"photos": updated_photos, "updatedAt": now}},
    )
    existing["photos"] = updated_photos
    existing["updatedAt"] = now
    return _serialize(existing)


@router.delete("/{vlog_id}/photos/{photo_id}", dependencies=[Depends(require_owner)])
async def delete_vlog_photo(vlog_id: str, photo_id: str, db=Depends(get_db)):
    existing = await db.vlogs.find_one({"_id": vlog_id})
    if not existing:
        raise HTTPException(404, "Vlog not found.")

    current_photos = existing.get("photos", [])
    if not any(p["id"] == photo_id for p in current_photos):
        raise HTTPException(404, "Photo not found in this vlog.")

    now = int(time.time() * 1000)
    updated_photos = [p for p in current_photos if p["id"] != photo_id]
    await db.vlog_photos.delete_one({"_id": photo_id, "vlogId": vlog_id})
    await db.vlogs.update_one(
        {"_id": vlog_id},
        {"$set": {"photos": updated_photos, "updatedAt": now}},
    )
    existing["photos"] = updated_photos
    existing["updatedAt"] = now
    return _serialize(existing)
