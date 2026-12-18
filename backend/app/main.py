from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from .config import get_settings
from .routes import auth, content, resume, vlogs


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    client = AsyncIOMotorClient(settings.mongodb_uri, serverSelectionTimeoutMS=8000)
    app.state.db = client[settings.db_name]
    yield
    client.close()


def create_app() -> FastAPI:
    settings = get_settings()
    dev = settings.env == "dev"
    app = FastAPI(
        title="Portfolio API",
        lifespan=lifespan,
        docs_url="/docs" if dev else None,
        redoc_url=None,
        openapi_url="/openapi.json" if dev else None,
    )

    print("CORS ALLOWED ORIGINS:", settings.origins, flush=True)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
        allow_credentials=False,
    )

    @app.get("/api/health")
    async def health():
        return {"ok": True}

    app.include_router(auth.router)
    app.include_router(content.router)
    app.include_router(resume.router)
    app.include_router(vlogs.router)
    return app


app = create_app()
