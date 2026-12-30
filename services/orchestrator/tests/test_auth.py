"""Sign-in and roles, against a small identity provider on this computer. All keys are made here."""

import base64
import hashlib
import hmac
import json
import logging
import os
import subprocess
import sys
import threading
import time
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from fastapi import APIRouter, Depends, FastAPI
from fastapi.routing import APIRoute, iter_route_contexts
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm, RSAAlgorithm
from pydantic import SecretStr

from orchestrator import auth
from orchestrator.app import create_app
from orchestrator.auth import ROLES, Role, Roles, public
from orchestrator.settings import Settings

RSA_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
WEAK_KEY = rsa.generate_private_key(public_exponent=65537, key_size=1024)  # noqa: S505 - to be refused
EC_KEY = ec.generate_private_key(ec.SECP256R1())
AUDIENCE = "basira-api"


def jwk(key: rsa.RSAPrivateKey, kid: str, alg: str, use: str = "sig") -> dict[str, Any]:
    public_part = RSAAlgorithm.to_jwk(key.public_key(), as_dict=True)
    return {**public_part, "kid": kid, "alg": alg, "use": use}


JWKS = {
    "keys": [
        jwk(RSA_KEY, "rs", "RS256"),
        jwk(RSA_KEY, "ps", "PS256"),
        jwk(RSA_KEY, "rs384", "RS384"),
        jwk(RSA_KEY, "enc", "RS256", use="enc"),
        jwk(WEAK_KEY, "weak", "RS256"),
        {**ECAlgorithm.to_jwk(EC_KEY.public_key(), as_dict=True), "kid": "es", "alg": "ES256"},
    ]
}


class Provider(ThreadingHTTPServer):
    """Discovery and keys. A test changes an answer to break it."""

    def __init__(self) -> None:
        super().__init__(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server_port}/realms/synthetic"
        self.paths: list[str] = []
        # path -> bytes sent instead of an HTTP answer
        self.raw: dict[str, bytes] = {}
        discovery = {"issuer": self.url, "jwks_uri": f"{self.url}/keys"}
        # path -> (status, headers, body)
        self.answers: dict[str, tuple[int, dict[str, str], bytes]] = {}
        self.serve_json("/.well-known/openid-configuration", discovery)
        self.serve_json("/keys", JWKS)

    def serve_json(self, path: str, data: object) -> None:
        self.answers[f"/realms/synthetic{path}"] = (200, {}, json.dumps(data).encode())


class Handler(BaseHTTPRequestHandler):
    server: Provider

    def do_GET(self) -> None:
        self.server.paths.append(self.path)
        if raw := self.server.raw.get(self.path):
            self.wfile.write(raw)
            return
        status, headers, body = self.server.answers.get(self.path, (404, {}, b""))
        self.send_response(status)
        for name, value in headers.items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: object) -> None:
        pass


@pytest.fixture
def provider() -> Iterator[Provider]:
    server = Provider()
    thread = threading.Thread(target=server.serve_forever, args=(0.01,))
    thread.start()
    yield server
    server.shutdown()
    server.server_close()
    thread.join()


class Clock:
    now = 1000.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch) -> Clock:
    clock = Clock()
    monkeypatch.setattr(auth, "monotonic", clock)
    return clock


def settings(issuer: str) -> Settings:
    return Settings(scope_signing_key=SecretStr("k" * 32), issuer=issuer, audience=AUDIENCE)


def add_samples(app: FastAPI) -> None:
    for role in ROLES:
        app.get(f"/only-{role}", dependencies=[Depends(Roles(role))])(lambda: "done")
    app.get("/two", dependencies=[Depends(Roles("clinician", "auditor"))])(lambda: "done")


@pytest.fixture
def client(provider: Provider) -> TestClient:
    app = create_app(settings(provider.url))
    add_samples(app)
    return TestClient(app)


def claims(provider: Provider, **changes: Any) -> dict[str, Any]:
    now = int(time.time())
    values = {
        "iss": provider.url,
        "aud": AUDIENCE,
        "sub": "synthetic-subject",
        "sid": "session-1",
        "iat": now,
        "exp": now + 300,
        "auth_time": now,
        "name": "Sample User",
        "roles": ["clinician"],
        **changes,
    }
    return {name: value for name, value in values.items() if value is not None}


def sign(
    payload: dict[str, Any], key: Any = RSA_KEY, kid: str | None = "rs", alg: str = "RS256"
) -> str:
    return jwt.encode(payload, key, algorithm=alg, headers={"kid": kid} if kid else None)


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def assert_not_signed_in(response: Any) -> None:
    assert response.status_code == 401
    assert response.json() == {"code": "not_signed_in", "message": "Sign in to continue."}
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.headers["cache-control"] == "no-store"


def assert_unavailable(response: Any) -> None:
    assert response.status_code == 503
    assert response.json()["code"] == "sign_in_unavailable"


def test_me_returns_name_and_known_roles_only(client: TestClient, provider: Provider) -> None:
    roles = ["auditor", "Clinician", "ADMINISTRATOR", "offline_access", 7, "clinician"]
    response = client.get("/me", headers=bearer(sign(claims(provider, roles=roles))))

    assert response.status_code == 200
    assert response.json() == {"name": "Sample User", "roles": ["clinician", "auditor"]}
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize(
    ("changes", "name"),
    [
        ({"preferred_username": "sample"}, "Sample User"),
        ({"name": None, "preferred_username": "sample"}, "sample"),
        ({"name": None}, ""),
        ({"name": ["x"]}, ""),
        ({"name": "n" * 201}, "n" * 200),
    ],
)
def test_me_name(
    client: TestClient, provider: Provider, changes: dict[str, Any], name: str
) -> None:
    response = client.get("/me", headers=bearer(sign(claims(provider, **changes))))

    assert response.json()["name"] == name


@pytest.mark.parametrize(("kid", "key", "alg"), [("ps", RSA_KEY, "PS256"), ("es", EC_KEY, "ES256")])
def test_other_allowed_algorithms(
    client: TestClient, provider: Provider, kid: str, key: Any, alg: str
) -> None:
    token = sign(claims(provider), key, kid, alg)

    assert client.get("/me", headers=bearer(token)).status_code == 200


def test_times_within_the_leeway_and_audience_list_pass(
    client: TestClient, provider: Provider
) -> None:
    now = int(time.time())
    token = sign(
        claims(provider, exp=now - 10, iat=now + 10, nbf=now + 10, aud=["account", AUDIENCE])
    )

    assert client.get("/me", headers=bearer(token)).status_code == 200


@pytest.mark.parametrize(
    "changes",
    [
        {"iss": "http://127.0.0.1:1/realms/other"},
        {"iss": None},
        {"aud": "basira-desktop"},  # what an ID token carries
        {"aud": None},
        {"exp": -40},
        {"exp": None},
        {"iat": None},
        {"iat": 40},
        {"nbf": 40},
        {"sub": None},
        {"sub": ""},
        {"sub": 7},
        {"sid": None},
        {"sid": ""},
        {"sid": ["session-1"]},
        {"auth_time": "yesterday"},
        {"auth_time": float("inf")},
        {"auth_time": 10**400},
        {"exp": float("inf")},
    ],
    ids=repr,
)
def test_refused_claims(client: TestClient, provider: Provider, changes: dict[str, Any]) -> None:
    # exp, iat and nbf are given as seconds from now.
    for name in ("exp", "iat", "nbf"):
        if isinstance(changes.get(name), int):
            changes = {**changes, name: int(time.time()) + changes[name]}

    assert_not_signed_in(client.get("/me", headers=bearer(sign(claims(provider, **changes)))))


def hs256_with_the_public_key(payload: dict[str, Any]) -> str:
    pem = RSA_KEY.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )

    def part(data: bytes) -> str:
        return base64.urlsafe_b64encode(data).rstrip(b"=").decode()

    head = part(json.dumps({"alg": "HS256", "kid": "rs"}).encode())
    signed = f"{head}.{part(json.dumps(payload).encode())}"
    return f"{signed}.{part(hmac.digest(pem, signed.encode(), hashlib.sha256))}"


def nested_beyond_the_parser(payload: dict[str, Any]) -> str:
    body = b'{"a":' + b"[" * 11_000 + b"]" * 11_000 + b"}"
    return jwt.PyJWS().encode(body, RSA_KEY, algorithm="RS256", headers={"kid": "rs"})


@pytest.mark.parametrize(
    "make",
    [
        lambda c: jwt.encode(c, "", algorithm="none", headers={"kid": "rs"}),
        hs256_with_the_public_key,
        lambda c: sign(c, OTHER_KEY),
        lambda c: sign(c, kid="rs384", alg="RS384"),
        lambda c: sign(c, kid="enc"),
        lambda c: sign(c, kid="unknown"),
        lambda c: sign(c, kid=None),
        lambda c: sign(c, WEAK_KEY, "weak"),
        lambda c: sign(c)[:-4],
        lambda c: "not-a-token",
        lambda c: "a.b.c",
        lambda c: sign({**c, "padding": "x" * auth.MAX_TOKEN}),
        nested_beyond_the_parser,
    ],
    ids=[
        "alg none",
        "HS256 with the public key",
        "other key",
        "RS384",
        "encryption key",
        "unknown key id",
        "no key id",
        "short key",
        "cut signature",
        "not a token",
        "broken parts",
        "oversized",
        "nested too deeply",
    ],
)
@pytest.mark.filterwarnings("ignore::jwt.warnings.InsecureKeyLengthWarning")
def test_refused_tokens(client: TestClient, provider: Provider, make: Any) -> None:
    assert_not_signed_in(client.get("/me", headers=bearer(make(claims(provider)))))


@pytest.mark.parametrize(
    "headers",
    [
        [],
        [("Authorization", "")],
        [("Authorization", "Bearer")],
        [("Authorization", "Bearer ")],
        [("Authorization", "Basic {token}")],
        [("Authorization", "{token}")],
        [("Authorization", "Bearer {token} more")],
        [("Authorization", "Bearer {token}"), ("Authorization", "Bearer {token}")],
    ],
)
def test_broken_header(
    client: TestClient, provider: Provider, headers: list[tuple[str, str]]
) -> None:
    token = sign(claims(provider))
    sent = [(name, value.format(token=token)) for name, value in headers]

    assert_not_signed_in(client.get("/me", headers=sent))


def test_scheme_name_has_no_case(client: TestClient, provider: Provider) -> None:
    headers = {"Authorization": f"bearer {sign(claims(provider))}"}

    assert client.get("/me", headers=headers).status_code == 200


ALLOWED: dict[str, set[Role]] = {
    "/only-clinician": {"clinician"},
    "/only-administrator": {"administrator"},
    "/only-auditor": {"auditor"},
    "/two": {"clinician", "auditor"},
}


@pytest.mark.parametrize(
    "held",
    [["clinician"], ["administrator"], ["auditor"], ["administrator", "auditor"], list(ROLES)],
)
def test_each_role_is_allowed_or_refused(
    client: TestClient, provider: Provider, held: list[str]
) -> None:
    headers = bearer(sign(claims(provider, roles=held)))

    for path, allowed in ALLOWED.items():
        response = client.get(path, headers=headers)
        if allowed.intersection(held):
            assert response.status_code == 200, path
        else:
            assert response.status_code == 403, path
            assert response.json()["code"] == "not_allowed"


@pytest.mark.parametrize(
    "roles", [None, [], ["Clinician", "admin"], "clinician", {"clinician": True}]
)
def test_no_known_role_gets_nothing(client: TestClient, provider: Provider, roles: Any) -> None:
    headers = bearer(sign(claims(provider, roles=roles)))

    for method, path in [("GET", "/me"), ("POST", "/session/end"), ("GET", "/two")]:
        response = client.request(method, path, headers=headers)
        assert response.status_code == 403, path
        assert response.json() == {
            "code": "no_role",
            "message": "Your account has no role for this application.",
        }
        assert response.headers["cache-control"] == "no-store"


def unprotected(app: FastAPI) -> list[str]:
    """Routes that are not an API route, or name neither roles nor (only /health) public."""
    found = []
    for context in iter_route_contexts(app.routes):
        route = context.original_route
        if isinstance(route, APIRoute):
            marks = [dependency.call for dependency in route.dependant.dependencies]
            if any(isinstance(mark, Roles) for mark in marks):
                continue
            if public in marks and context.path == "/health":
                continue
        found.append(str(context.path))
    return found


def test_every_route_needs_a_token_and_names_its_roles(provider: Provider) -> None:
    app = create_app(settings(provider.url))
    client = TestClient(app)

    assert unprotected(app) == []
    for context in iter_route_contexts(app.routes):
        assert context.path is not None
        assert context.methods
        for method in context.methods:
            response = client.request(method, context.path)
            assert response.status_code == (200 if context.path == "/health" else 401)
    assert "cache-control" not in client.get("/health").headers
    assert client.get("/nothing").headers["cache-control"] == "no-store"


def test_a_route_that_names_no_roles_is_found_and_refused(provider: Provider) -> None:
    app = create_app(settings(provider.url))
    app.get("/forgotten")(lambda: "secret")
    router = APIRouter()
    router.get("/health")(lambda: "secret")
    app.include_router(router, prefix="/included")
    client = TestClient(app)

    assert unprotected(app) == ["/forgotten", "/included/health"]
    for path in ("/forgotten", "/included/health"):
        assert client.get(path).status_code == 401
        response = client.get(path, headers=bearer(sign(claims(provider, roles=list(ROLES)))))
        assert response.status_code == 403
        assert response.json()["code"] == "not_allowed"


def test_ended_session_is_refused_and_a_new_sign_in_passes(
    client: TestClient, provider: Provider
) -> None:
    now = int(time.time())
    old = bearer(sign(claims(provider, auth_time=now - 100, iat=now - 100)))
    # A later token of the same sign-in, as a refresh gives.
    refreshed = bearer(sign(claims(provider, auth_time=now - 100, iat=now + 20)))
    other = bearer(sign(claims(provider, sid="session-2", auth_time=now - 100)))

    response = client.post("/session/end", headers=old)

    assert response.status_code == 204
    assert response.content == b""
    assert response.headers["cache-control"] == "no-store"
    assert_not_signed_in(client.get("/me", headers=old))
    assert_not_signed_in(client.get("/me", headers=refreshed))
    assert_not_signed_in(client.post("/session/end", headers=old))
    assert client.get("/me", headers=other).status_code == 200
    again = bearer(sign(claims(provider, auth_time=now + 20)))
    assert client.get("/me", headers=again).status_code == 200


def test_ended_session_without_auth_time_goes_by_iat(
    client: TestClient, provider: Provider
) -> None:
    now = int(time.time())
    old = bearer(sign(claims(provider, auth_time=None, iat=now - 100)))

    assert client.post("/session/end", headers=old).status_code == 204

    assert_not_signed_in(client.get("/me", headers=old))
    later = bearer(sign(claims(provider, auth_time=None, iat=now + 20)))
    assert client.get("/me", headers=later).status_code == 200


def test_ending_holds_when_the_issuer_clock_is_ahead(
    client: TestClient, provider: Provider
) -> None:
    ahead = int(time.time()) + 20
    headers = bearer(sign(claims(provider, auth_time=ahead, iat=ahead)))

    assert client.post("/session/end", headers=headers).status_code == 204

    assert_not_signed_in(client.get("/me", headers=headers))


def test_ended_session_is_forgotten_only_when_no_token_can_be_valid(
    client: TestClient, provider: Provider, monkeypatch: pytest.MonkeyPatch
) -> None:
    now = int(time.time())
    long_lived = bearer(sign(claims(provider, exp=now + 3 * auth.KEEP_ENDED)))
    short = bearer(sign(claims(provider)))
    assert client.post("/session/end", headers=short).status_code == 204

    # A token of the ended session that lives longer than the day is seen, so it is remembered.
    assert_not_signed_in(client.get("/me", headers=long_lived))
    monkeypatch.setattr(auth, "time", lambda: now + 2.0 * auth.KEEP_ENDED)
    other = bearer(sign(claims(provider, sid="session-2")))
    assert client.post("/session/end", headers=other).status_code == 204

    assert_not_signed_in(client.get("/me", headers=long_lived))


def test_ended_session_is_remembered_for_a_day_after_its_tokens_expire(
    client: TestClient, provider: Provider, monkeypatch: pytest.MonkeyPatch
) -> None:
    now = int(time.time())
    short = bearer(sign(claims(provider)))
    # A later token of the same sign-in, as a refresh gives.
    refreshed = bearer(sign(claims(provider, exp=now + 600)))
    assert client.post("/session/end", headers=short).status_code == 204

    # Ending another session drops the entries that are due.
    def end_another(sid: str, seconds: int) -> None:
        monkeypatch.setattr(auth, "time", lambda: float(now + seconds))
        headers = bearer(sign(claims(provider, sid=sid)))
        assert client.post("/session/end", headers=headers).status_code == 204

    day = 86_400
    end_another("session-2", day - 10)
    assert_not_signed_in(client.get("/me", headers=refreshed))
    end_another("session-3", day + 700)
    assert client.get("/me", headers=refreshed).status_code == 200


def test_keys_are_fetched_once_and_again_at_most_once_a_minute(
    client: TestClient, provider: Provider, clock: Clock
) -> None:
    good = bearer(sign(claims(provider)))
    rotated = bearer(sign(claims(provider), OTHER_KEY, "new"))

    assert client.get("/me", headers=good).status_code == 200
    assert client.get("/me", headers=good).status_code == 200
    assert_not_signed_in(client.get("/me", headers=rotated))
    assert len(provider.paths) == 2  # discovery and keys, once

    provider.serve_json("/keys", {"keys": [*JWKS["keys"], jwk(OTHER_KEY, "new", "RS256")]})
    clock.now += auth.REFETCH - 1
    assert_not_signed_in(client.get("/me", headers=rotated))
    assert len(provider.paths) == 2
    clock.now += 1
    assert client.get("/me", headers=rotated).status_code == 200
    assert len(provider.paths) == 4


def test_requests_at_the_same_time_fetch_the_keys_once(
    provider: Provider, monkeypatch: pytest.MonkeyPatch
) -> None:
    fetched: list[str] = []
    get_json = auth._get_json

    def slow(url: str) -> dict[str, Any]:
        fetched.append(url)
        time.sleep(0.1)
        return get_json(url)

    monkeypatch.setattr(auth, "_get_json", slow)
    keys = auth.IssuerKeys(provider.url)
    with ThreadPoolExecutor(5) as pool:
        found = list(pool.map(keys.get, ["rs"] * 5))

    assert all(found)
    assert len(fetched) == 2  # discovery and keys


def test_a_proxy_in_the_environment_is_not_used(provider: Provider) -> None:
    # A new process: the environment is read when the module is loaded.
    environment = {
        name: value for name, value in os.environ.items() if name.lower() != "no_proxy"
    } | {"http_proxy": "http://127.0.0.1:1"}
    code = "import sys; from orchestrator.auth import IssuerKeys as K; K(sys.argv[1]).get('rs')"

    subprocess.run([sys.executable, "-c", code, provider.url], env=environment, check=True)


def test_a_withdrawn_key_stops_working(
    client: TestClient, provider: Provider, clock: Clock
) -> None:
    headers = bearer(sign(claims(provider)))
    assert client.get("/me", headers=headers).status_code == 200
    provider.serve_json("/keys", {"keys": [jwk(OTHER_KEY, "new", "RS256")]})

    clock.now += 600  # ten minutes

    assert_not_signed_in(client.get("/me", headers=headers))


def test_issuer_that_goes_down_later(client: TestClient, provider: Provider, clock: Clock) -> None:
    good = bearer(sign(claims(provider)))
    unknown = bearer(sign(claims(provider), kid="new"))
    assert client.get("/me", headers=good).status_code == 200
    provider.answers.clear()

    clock.now += auth.REFETCH
    assert_unavailable(client.get("/me", headers=unknown))
    assert_unavailable(client.get("/me", headers=unknown))
    assert client.get("/me", headers=good).status_code == 200  # cached
    clock.now += auth.MAX_AGE
    assert_unavailable(client.get("/me", headers=good))


def test_issuer_down_then_up(client: TestClient, provider: Provider, clock: Clock) -> None:
    headers = bearer(sign(claims(provider)))
    answers = dict(provider.answers)
    provider.answers.clear()

    assert_unavailable(client.get("/me", headers=headers))
    assert_unavailable(client.get("/me", headers=headers))
    assert len(provider.paths) == 1  # not once per request
    provider.answers.update(answers)
    clock.now += auth.RETRY

    assert client.get("/me", headers=headers).status_code == 200
    # The failure is over: an unknown key id is the token's fault again.
    assert_not_signed_in(client.get("/me", headers=bearer(sign(claims(provider), kid="new"))))


def test_nothing_listens_at_the_issuer() -> None:
    client = TestClient(create_app(settings("http://127.0.0.1:1")))
    token = jwt.encode({}, RSA_KEY, algorithm="RS256", headers={"kid": "rs"})

    assert_unavailable(client.get("/me", headers=bearer(token)))


DISCOVERY = "/realms/synthetic/.well-known/openid-configuration"
KEYS = "/realms/synthetic/keys"


def wrong_issuer(provider: Provider) -> None:
    data = {"issuer": provider.url + "/", "jwks_uri": f"{provider.url}/keys"}
    provider.serve_json("/.well-known/openid-configuration", data)


def redirect(path: str) -> Any:
    def change(provider: Provider) -> None:
        # The target answers well: only following the redirect would succeed.
        provider.answers["/moved"] = provider.answers[path]
        provider.answers[path] = (302, {"Location": "/moved"}, b"")

    return change


def oversized(provider: Provider) -> None:
    provider.serve_json("/keys", {**JWKS, "padding": "x" * auth.MAX_DOCUMENT})


def keys_address(address: str | None) -> Any:
    def change(provider: Provider) -> None:
        data = {"issuer": provider.url, "jwks_uri": address}
        provider.serve_json("/.well-known/openid-configuration", data)

    return change


def keys_body(body: bytes) -> Any:
    def change(provider: Provider) -> None:
        provider.answers[KEYS] = (200, {}, body)

    return change


@pytest.mark.parametrize(
    "change",
    [
        wrong_issuer,
        redirect(DISCOVERY),
        redirect(KEYS),
        oversized,
        keys_address(None),
        keys_address("http://keys.invalid/keys"),
        keys_body(b"<html>"),
        keys_body(b"[]"),
        keys_body(b'{"keys": []}'),
    ],
    ids=[
        "wrong issuer",
        "discovery redirect",
        "keys redirect",
        "oversized",
        "no jwks_uri",
        "http elsewhere",
        "not JSON",
        "not an object",
        "no keys",
    ],
)
def test_keys_that_cannot_be_had(client: TestClient, provider: Provider, change: Any) -> None:
    change(provider)

    assert_unavailable(client.get("/me", headers=bearer(sign(claims(provider)))))


def test_keys_are_not_read_from_a_file(
    client: TestClient, provider: Provider, tmp_path: Path
) -> None:
    path = tmp_path / "keys.json"
    path.write_text(json.dumps(JWKS))
    keys_address(path.as_uri())(provider)

    assert_unavailable(client.get("/me", headers=bearer(sign(claims(provider)))))


@pytest.mark.parametrize("path", [DISCOVERY, KEYS])
def test_slow_answer_is_given_up(
    client: TestClient, provider: Provider, path: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    ticks = iter(range(0, 100_000, auth.TIMEOUT + 1))
    monkeypatch.setattr(auth, "monotonic", lambda: float(next(ticks)))

    assert_unavailable(client.get("/me", headers=bearer(sign(claims(provider)))))


def test_https_issuer_takes_no_http_keys(monkeypatch: pytest.MonkeyPatch) -> None:
    issuer = "https://issuer.invalid"
    asked: list[str] = []

    def answer(url: str) -> dict[str, Any]:
        asked.append(url)
        return {"issuer": issuer, "jwks_uri": "http://127.0.0.1:1/keys"}

    monkeypatch.setattr(auth, "_get_json", answer)

    with pytest.raises(auth.Refused):
        auth.IssuerKeys(issuer).get("rs")

    assert asked == ["https://issuer.invalid/.well-known/openid-configuration"]


def test_nothing_of_a_token_is_logged(
    client: TestClient, provider: Provider, caplog: pytest.LogCaptureFixture
) -> None:
    payload = claims(provider, name="NAME-MARKER", sub="SUBJECT-MARKER", sid="SID-MARKER")
    token = sign(payload)

    with caplog.at_level(logging.DEBUG):
        client.get("/me", headers=bearer(token))
        client.get("/me", headers=bearer(token[:-4]))
        client.post("/session/end", headers=bearer(token))
        provider.answers.clear()
        client.get("/me", headers=bearer(sign(payload, kid="new")))

    server = [r.getMessage() for r in caplog.records if r.name == "uvicorn.error"]
    assert not any("MARKER" in message or token[:20] in message for message in server)


def test_what_the_issuer_sends_is_not_logged(
    client: TestClient, provider: Provider, caplog: pytest.LogCaptureFixture
) -> None:
    # A broken status line: the error's message quotes it.
    provider.raw[DISCOVERY] = b"SERVER-MARKER\r\n\r\n"

    assert_unavailable(client.get("/me", headers=bearer(sign(claims(provider)))))

    assert "BadStatusLine" in caplog.text
    assert "SERVER-MARKER" not in caplog.text
