import re
import time

from bson import Binary
from fastapi import APIRouter, Depends, HTTPException, Request, Response, UploadFile

from ..config import Settings, get_settings
from ..deps import get_db, require_owner

router = APIRouter(prefix="/api/resume", tags=["resume"])


@router.post("", dependencies=[Depends(require_owner)])
async def upload_resume(file: UploadFile, db=Depends(get_db), settings: Settings = Depends(get_settings)):
    limit = settings.max_resume_mb * 1024 * 1024
    chunks: list[bytes] = []
    size = 0
    while chunk := await file.read(64 * 1024):
        size += len(chunk)
        if size > limit:
            raise HTTPException(413, f"The PDF must be smaller than {settings.max_resume_mb} MB.")
        chunks.append(chunk)
    data = b"".join(chunks)

    if not data.startswith(b"%PDF"):
        raise HTTPException(400, "That file does not look like a valid PDF.")

    version = int(time.time() * 1000)
    await db.files.replace_one(
        {"_id": "resume"},
        {"_id": "resume", "data": Binary(data), "size": size, "version": version},
        upsert=True,
    )
    return {"exists": True, "version": version, "size": size}


@router.get("")
async def get_resume(
    request: Request,
    download: bool = False,
    db=Depends(get_db),
    settings: Settings = Depends(get_settings),
):
    """Public. ?download=1 makes the browser save the file instead of showing it."""
    doc = await db.files.find_one({"_id": "resume"})
    if not doc:
        raise HTTPException(404, "No resume has been uploaded yet.")

    etag = f'"{doc["version"]}-{doc["size"]}"'
    if request.headers.get("if-none-match") == etag:
        return Response(status_code=304, headers={"ETag": etag})

    name = re.sub(r"[^A-Za-z0-9._-]", "_", settings.resume_download_name) or "Resume.pdf"
    disposition = f'attachment; filename="{name}"' if download else 'inline; filename="resume.pdf"'
    return Response(
        content=bytes(doc["data"]),
        media_type="application/pdf",
        headers={
            "Content-Disposition": disposition,
            "ETag": etag,
            "Cache-Control": "no-cache",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.delete("", dependencies=[Depends(require_owner)])
async def delete_resume(db=Depends(get_db)):
    await db.files.delete_one({"_id": "resume"})
    return {"exists": False}
