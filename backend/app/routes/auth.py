import asyncio

from fastapi import APIRouter, Depends, HTTPException, Request

from ..config import Settings, get_settings
from ..deps import require_owner
from ..models import LoginBody
from ..security import create_token, limiter, verify_passcode

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login")
async def login(body: LoginBody, request: Request, settings: Settings = Depends(get_settings)):
    ip = request.client.host if request.client else "unknown"
    if limiter.blocked(ip):
        raise HTTPException(429, "Too many attempts. Please try again in a few minutes.")

    ok = await asyncio.to_thread(verify_passcode, body.passcode, settings.admin_passcode_hash)
    if not ok:
        limiter.fail(ip)
        await asyncio.sleep(0.8)  # makes guessing slower
        raise HTTPException(401, "Wrong passcode.")

    limiter.reset(ip)
    token, expires_in = create_token(settings.jwt_secret, settings.token_hours)
    return {"token": token, "expiresIn": expires_in}


@router.get("/me", dependencies=[Depends(require_owner)])
async def me():
    return {"owner": True}
