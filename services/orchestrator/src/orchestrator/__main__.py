import uvicorn

from orchestrator.app import create_app
from orchestrator.settings import load_settings


def main() -> None:
    settings = load_settings()
    uvicorn.run(
        create_app(settings),
        host=settings.host,
        port=settings.port,
        # The access log prints the query string, which can carry patient data.
        access_log=False,
        server_header=False,
        # The service has no WebSockets, and uvicorn logs their paths with the query string.
        ws="none",
    )


if __name__ == "__main__":
    main()
