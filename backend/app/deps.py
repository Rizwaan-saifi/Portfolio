import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .config import Settings, get_settings
from .security import decode_token

bearer = HTTPBearer(auto_error=False)


def get_db(request: Request):
    return request.app.state.db


def require_owner(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    settings: Settings = Depends(get_settings),
) -> None:
    unauthorized = HTTPException(401, "Not signed in.", headers={"WWW-Authenticate": "Bearer"})
    if creds is None:
        raise unauthorized
    try:
        payload = decode_token(creds.credentials, settings.jwt_secret)
    except jwt.PyJWTError:
        raise unauthorized
    if payload.get("sub") != "owner":
        raise unauthorized
