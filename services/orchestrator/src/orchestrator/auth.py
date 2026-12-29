"""Who is calling, and may they use this route (AUTH-02, architecture section 10).

Every route is refused unless it says `Depends(public)` or `Depends(Roles(...))`. Nothing of a
token, a name or a subject is logged.
"""

import json
import logging
import math
import threading
from collections.abc import Sequence
from dataclasses import dataclass
from time import monotonic, time
from typing import Any, Literal, get_args
from urllib.request import HTTPRedirectHandler, ProxyHandler, build_opener

import jwt
from fastapi import Request
from fastapi.concurrency import run_in_threadpool

from orchestrator.settings import check_url

Role = Literal["clinician", "administrator", "auditor"]
ROLES: Sequence[Role] = get_args(Role)

ALGORITHMS = ["RS256", "PS256", "ES256"]
LEEWAY = 30
MAX_TOKEN = 16_384
MAX_DOCUMENT = 262_144
TIMEOUT = 5
# Cached keys: fetched again for an unknown key id at most once a minute, dropped after MAX_AGE so
# that a key the issuer withdraws stops working. While there are none, try again after RETRY.
REFETCH = 60
MAX_AGE = 600
RETRY = 5
# ponytail: ended sessions live in this process only, so a restart forgets them and a second
# process does not see them; move them to a table when the audit log's database arrives. Kept
# for a day, because the identity provider can give out new tokens for a session it still has.
KEEP_ENDED = 86_400

logger = logging.getLogger("uvicorn.error")


class Refused(Exception):
    def __init__(self, status: int, code: str, message: str) -> None:
        super().__init__(code)
        self.status, self.code, self.message = status, code, message
        self.headers = {"WWW-Authenticate": "Bearer"} if status == 401 else None


def not_signed_in() -> Refused:
    # One answer for every kind of bad token.
    return Refused(401, "not_signed_in", "Sign in to continue.")


def unavailable() -> Refused:
    return Refused(503, "sign_in_unavailable", "Sign-in cannot be checked now. Try again later.")


@dataclass(frozen=True)
class User:
    name: str
    roles: list[Role]
    sid: str
    signed_in: float  # auth_time, else iat
    expires: float


def public() -> None:
    """Marks a route that needs no token."""


class Roles:
    """Names the roles that may use a route. No role implies another."""

    def __init__(self, *allowed: Role) -> None:
        self.allowed = frozenset(allowed)

    def __call__(self, request: Request) -> User:
        user: User = request.state.user
        return user


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args: object) -> None:
        return None


# Straight to the issuer: no proxy from the environment, and no redirect to another place.
_opener = build_opener(ProxyHandler({}), _NoRedirect)


def _get_json(url: str) -> dict[str, Any]:
    deadline = monotonic() + TIMEOUT
    body = bytearray()
    with _opener.open(url, timeout=TIMEOUT) as response:
        while chunk := response.read1(65_536):
            body += chunk
            if len(body) > MAX_DOCUMENT or monotonic() > deadline:
                raise ValueError("answer too large or too slow")
    data = json.loads(body)
    if not isinstance(data, dict):
        raise ValueError("not an object")
    return data


class IssuerKeys:
    def __init__(self, issuer: str) -> None:
        self._issuer = issuer
        self._keys: dict[str, jwt.PyJWK] = {}
        self._fetched = self._tried = -math.inf
        self._failed = False
        self._lock = threading.Lock()

    def _fetch(self) -> dict[str, jwt.PyJWK]:
        url = self._issuer.rstrip("/") + "/.well-known/openid-configuration"
        discovery = _get_json(url)
        if discovery.get("issuer") != self._issuer:
            raise ValueError("wrong issuer")
        keys_url = check_url(str(discovery.get("jwks_uri")))
        if self._issuer.startswith("https:") and not keys_url.startswith("https:"):
            raise ValueError("keys over http")
        return {
            key.key_id: key
            for key in jwt.PyJWKSet.from_dict(_get_json(keys_url))
            if key.key_id and key.public_key_use in (None, "sig")
        }

    def get(self, kid: str) -> jwt.PyJWK | None:
        """The issuer's key with this id, or None if it has none. Blocks while fetching."""
        if monotonic() - self._fetched < MAX_AGE and (key := self._keys.get(kid)):
            return key
        with self._lock:
            fresh = monotonic() - self._fetched < MAX_AGE
            if not (fresh and kid in self._keys) and monotonic() - self._tried >= (
                REFETCH if fresh else RETRY
            ):
                try:
                    self._keys = self._fetch()
                    self._fetched = monotonic()
                    self._failed = False
                except Exception as error:
                    # The type only: the message can quote what the server sent.
                    logger.warning("Sign-in keys not fetched: %s", type(error).__name__)
                    self._failed = True
                self._tried = monotonic()
            fresh = monotonic() - self._fetched < MAX_AGE
            if fresh and kid in self._keys:
                return self._keys[kid]
            if not fresh or self._failed:
                raise unavailable()
            return None


class Auth:
    def __init__(self, issuer: str, audience: str) -> None:
        self._issuer = issuer
        self._audience = audience
        self._keys = IssuerKeys(issuer)
        # sid -> (tokens signed in up to this moment are refused, when to forget it)
        self._ended: dict[str, tuple[float, float]] = {}

    def _verify(self, token: str) -> User:
        """Check an access token. Blocks while the issuer's keys are fetched."""
        try:
            kid = jwt.get_unverified_header(token).get("kid")
            key = self._keys.get(kid) if kid else None
            if key is None:
                raise not_signed_in()
            claims = jwt.decode(
                token,
                key,
                algorithms=ALGORITHMS,
                audience=self._audience,
                issuer=self._issuer,
                leeway=LEEWAY,
                options={
                    "require": ["exp", "iat", "iss", "aud", "sub", "sid"],
                    "enforce_minimum_key_length": True,
                },
            )
            sid = claims["sid"]
            signed_in = claims.get("auth_time", claims["iat"])
            if not (claims["sub"] and isinstance(sid, str) and sid and math.isfinite(signed_in)):
                raise not_signed_in()
            held = claims.get("roles")
            name = claims.get("name") or claims.get("preferred_username")
            return User(
                name=name[:200] if isinstance(name, str) else "",
                roles=[role for role in ROLES if isinstance(held, list) and role in held],
                sid=sid,
                signed_in=signed_in,
                expires=int(claims["exp"]),
            )
        except (jwt.PyJWTError, TypeError, ValueError, OverflowError):
            raise not_signed_in() from None

    def end_session(self, user: User) -> None:
        now = time()
        self._ended = {sid: entry for sid, entry in self._ended.items() if entry[1] > now}
        until, forget = self._ended.get(user.sid, (0.0, 0.0))
        self._ended[user.sid] = (
            # Not before the token's own sign-in: the issuer's clock can be ahead of ours.
            max(until, now, user.signed_in),
            max(forget, now + KEEP_ENDED, user.expires + LEEWAY),
        )

    def _has_ended(self, user: User) -> bool:
        entry = self._ended.get(user.sid)
        if entry is None or user.signed_in > entry[0]:
            return False
        until, forget = entry
        self._ended[user.sid] = (until, max(forget, user.expires + LEEWAY))
        return True

    async def gate(self, request: Request) -> None:
        """The dependency of every route."""
        marks = [dependency.call for dependency in request.scope["route"].dependant.dependencies]
        if public in marks:
            return
        headers = request.headers.getlist("authorization")
        scheme, _, token = headers[0].partition(" ") if len(headers) == 1 else ("", "", "")
        if scheme.lower() != "bearer" or not 0 < len(token) <= MAX_TOKEN:
            raise not_signed_in()
        user = await run_in_threadpool(self._verify, token)
        if self._has_ended(user):
            raise not_signed_in()
        if not user.roles:
            raise Refused(403, "no_role", "Your account has no role for this application.")
        # A route that names no roles is refused to everyone.
        if not any(isinstance(m, Roles) and m.allowed.intersection(user.roles) for m in marks):
            raise Refused(403, "not_allowed", "Your role does not allow this.")
        request.state.user = user
