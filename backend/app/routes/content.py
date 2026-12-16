import time
import uuid

from fastapi import APIRouter, Depends, HTTPException

from ..deps import get_db, require_owner
from ..models import EducationList, ProjectList, SkillsPayload

router = APIRouter(prefix="/api/content", tags=["content"])

KEYS = ("education", "skills", "projects")


async def _save(db, key: str, value):
    await db.content.replace_one(
        {"_id": key}, {"_id": key, "value": value, "updatedAt": int(time.time() * 1000)}, upsert=True
    )
    return value


@router.get("")
async def get_content(db=Depends(get_db)):
    """Public. A key is null when nothing was saved yet (the website then uses its built-in default)."""
    saved = {doc["_id"]: doc.get("value") async for doc in db.content.find({})}
    resume = await db.files.find_one({"_id": "resume"}, {"data": 0})
    return {
        "education": saved.get("education"),
        "skills": saved.get("skills"),
        "projects": saved.get("projects"),
        "resume": {"exists": True, "version": resume["version"], "size": resume["size"]}
        if resume
        else {"exists": False},
    }


@router.put("/education", dependencies=[Depends(require_owner)])
async def put_education(body: EducationList, db=Depends(get_db)):
    return await _save(db, "education", [item.model_dump() for item in body.root])


@router.put("/skills", dependencies=[Depends(require_owner)])
async def put_skills(body: SkillsPayload, db=Depends(get_db)):
    return await _save(db, "skills", body.root)


@router.put("/projects", dependencies=[Depends(require_owner)])
async def put_projects(body: ProjectList, db=Depends(get_db)):
    seen: set[str] = set()
    items = []
    for project in body.root:
        data = project.model_dump()
        pid = data.get("id")
        if not pid or pid in seen:
            pid = uuid.uuid4().hex[:12]
        seen.add(pid)
        data["id"] = pid
        items.append(data)
    return await _save(db, "projects", items)


@router.delete("/{key}", dependencies=[Depends(require_owner)])
async def reset_content(key: str, db=Depends(get_db)):
    """Back to the website's built-in default for that section."""
    if key not in KEYS:
        raise HTTPException(404, "Unknown section.")
    await db.content.delete_one({"_id": key})
    return {"reset": key}
