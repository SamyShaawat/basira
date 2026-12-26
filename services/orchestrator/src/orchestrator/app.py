import logging
import traceback
from collections.abc import Awaitable, Callable
from typing import Literal

from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from orchestrator import __version__
from orchestrator.settings import Settings

logger = logging.getLogger("uvicorn.error")


class Health(BaseModel):
    status: Literal["ok"]
    version: str


def create_app(settings: Settings) -> FastAPI:
    app = FastAPI(
        title="Orchestrator",
        version=__version__,
        # Serves no schema and so no docs pages; app.openapi() still builds the schema in code.
        openapi_url=None,
        # No telemetry. Explicit, so that environment variables cannot switch it on.
        telemetry={"tracing": False, "metrics": False, "logs": False, "auto_configure": False},
    )
    app.state.settings = settings

    @app.middleware("http")
    async def hide_unknown_errors(
        request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        try:
            return await call_next(request)
        except Exception as error:
            # Type and code locations only: an exception message can quote request data.
            logger.error(
                "Unhandled %s\n%s",
                type(error).__name__,
                "".join(traceback.format_tb(error.__traceback__)),
            )
            return JSONResponse(
                {"code": "internal_error", "message": "Internal error."}, status_code=500
            )

    @app.get("/health")
    async def health() -> Health:
        return Health(status="ok", version=__version__)

    return app
