import logging
import traceback
from collections.abc import Awaitable, Callable
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from orchestrator import __version__
from orchestrator.auth import ROLES, Auth, Refused, Role, Roles, User, public
from orchestrator.settings import Settings

logger = logging.getLogger("uvicorn.error")


class Health(BaseModel):
    status: Literal["ok"]
    version: str


class Me(BaseModel):
    name: str
    roles: list[Role]


def create_app(settings: Settings) -> FastAPI:
    auth = Auth(settings.issuer, settings.audience)
    app = FastAPI(
        title="Orchestrator",
        version=__version__,
        # Every route: a valid token and a named role, unless the route is public.
        dependencies=[Depends(auth.gate)],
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
            response = await call_next(request)
        except Exception as error:
            # Type and code locations only: an exception message can quote request data.
            logger.error(
                "Unhandled %s\n%s",
                type(error).__name__,
                "".join(traceback.format_tb(error.__traceback__)),
            )
            response = JSONResponse(
                {"code": "internal_error", "message": "Internal error."}, status_code=500
            )
        if request.url.path != "/health":
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(Refused)
    async def refused(request: Request, error: Refused) -> JSONResponse:
        return JSONResponse(
            {"code": error.code, "message": error.message},
            status_code=error.status,
            headers=error.headers,
        )

    @app.get("/health", dependencies=[Depends(public)])
    async def health() -> Health:
        return Health(status="ok", version=__version__)

    any_role = Roles(*ROLES)

    @app.get("/me")
    async def me(user: Annotated[User, Depends(any_role)]) -> Me:
        return Me(name=user.name, roles=user.roles)

    @app.post("/session/end", status_code=204)
    async def end_session(user: Annotated[User, Depends(any_role)]) -> None:
        auth.end_session(user)

    return app
