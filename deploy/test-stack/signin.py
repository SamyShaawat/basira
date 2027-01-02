"""Sign in at the test identity provider by HTTP, as a browser and the desktop would.

Run inside the isolated network by probe.py. Synthetic users and passwords only.
"""

import base64
import hashlib
import html
import json
import re
import secrets
from http.client import HTTPConnection
from urllib.parse import parse_qs, urlencode, urlsplit

HOST = "identity:8080"
ISSUER = f"http://{HOST}/realms/synthetic"
CLIENT = "basira-desktop"
# Nothing listens here: the code is read from the redirect.
REDIRECT = "http://127.0.0.1:53123/callback"
PASSWORD = "synthetic-password"
ROLES = {
    "clinician": {"clinician"},
    "administrator": {"administrator"},
    "auditor": {"auditor"},
    "norole": set(),
}


class Browser:
    """Keeps cookies and follows nothing."""

    def __init__(self):
        self.cookies = {}

    def open(self, url, form=None, bearer=None):
        parts = urlsplit(url)
        assert parts.netloc == HOST, url
        conn = HTTPConnection(HOST, timeout=30)
        try:
            headers = {"Cookie": "; ".join(f"{k}={v}" for k, v in self.cookies.items())}
            if bearer:
                headers["Authorization"] = f"Bearer {bearer}"
            if form is not None:
                headers["Content-Type"] = "application/x-www-form-urlencoded"
                form = urlencode(form)
            path = f"{parts.path}?{parts.query}"
            conn.request("GET" if form is None else "POST", path, form, headers)
            response = conn.getresponse()
            for cookie in response.headers.get_all("Set-Cookie") or []:
                name, _, value = cookie.split(";")[0].partition("=")
                self.cookies[name] = value
            return (
                response.status,
                response.headers.get("Location"),
                response.read().decode(),
            )
        finally:
            conn.close()


def encode(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def authorization_url(verifier=None, redirect=REDIRECT):
    query = {
        "client_id": CLIENT,
        "response_type": "code",
        "scope": "openid",
        "redirect_uri": redirect,
        "state": "synthetic-state",
        "nonce": "synthetic-nonce",
    }
    if verifier:
        query["code_challenge"] = encode(hashlib.sha256(verifier.encode()).digest())
        query["code_challenge_method"] = "S256"
    return f"{ISSUER}/protocol/openid-connect/auth?{urlencode(query)}"


def log_in(user, password, verifier):
    """The answer to the filled-in login form."""
    browser = Browser()
    status, _, page = browser.open(authorization_url(verifier))
    assert status == 200, ("login form", status)
    form = re.search(r'<form[^>]*id="kc-form-login"[^>]*>', page)
    assert form, "no login form"
    action = html.unescape(re.search(r'action="([^"]+)"', form[0])[1])
    return browser.open(action, {"username": f"synthetic-{user}", "password": password})


def code_from(location):
    assert location and location.startswith(REDIRECT + "?"), location
    query = parse_qs(urlsplit(location).query)
    assert query["state"] == ["synthetic-state"]
    return query["code"][0]


def token(**form):
    status, _, body = Browser().open(
        f"{ISSUER}/protocol/openid-connect/token", {"client_id": CLIENT, **form}
    )
    return status, json.loads(body)


def exchange(code, verifier):
    return token(
        grant_type="authorization_code",
        code=code,
        redirect_uri=REDIRECT,
        code_verifier=verifier,
    )


def post(endpoint, **form):
    status, _, body = Browser().open(
        f"{ISSUER}/protocol/openid-connect/{endpoint}", {"client_id": CLIENT, **form}
    )
    return status, body


def user_info(access_token):
    url = f"{ISSUER}/protocol/openid-connect/userinfo"
    return Browser().open(url, bearer=access_token)[0]


def check_sign_out():
    """The calls of the desktop at sign-out and lock, without a browser."""
    verifier = secrets.token_urlsafe(48)
    _, location, _ = log_in("clinician", PASSWORD, verifier)
    status, tokens = exchange(code_from(location), verifier)
    assert status == 200 and user_info(tokens["access_token"]) == 200, status
    refresh = tokens["refresh_token"]

    status, _ = post("logout", refresh_token=refresh)
    assert status == 204, ("logout", status)
    status, _ = post("revoke", token=refresh, token_type_hint="refresh_token")
    assert status == 200, ("revoke", status)

    status, answer = token(grant_type="refresh_token", refresh_token=refresh)
    assert status == 400 and answer["error"] == "invalid_grant", ("refresh", status)
    # The identity provider's own "who am I": the session of the access token is gone.
    status = user_info(tokens["access_token"])
    assert status == 401, ("user info after logout", status)


def claims(jwt):
    payload = jwt.split(".")[1]
    return json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))


def audiences(payload):
    aud = payload["aud"]
    return [aud] if isinstance(aud, str) else aud


def check_sign_in():
    for user, roles in ROLES.items():
        verifier = secrets.token_urlsafe(48)
        _, location, _ = log_in(user, PASSWORD, verifier)
        status, tokens = exchange(code_from(location), verifier)
        assert status == 200, (user, status, tokens.get("error"))
        access = claims(tokens["access_token"])
        assert access["iss"] == ISSUER
        assert "basira-api" in audiences(access)
        assert access["sub"] and access["sid"]
        assert isinstance(access["auth_time"], int)
        assert access["exp"] - access["iat"] == 300
        assert access["preferred_username"] == f"synthetic-{user}"
        known = {"clinician", "administrator", "auditor"}
        assert known.intersection(access.get("roles", [])) == roles, (
            user,
            access.get("roles"),
        )
        # The ID token is not an access token for the service.
        assert audiences(claims(tokens["id_token"])) == [CLIENT]

    verifier = secrets.token_urlsafe(48)
    status, location, _ = log_in("clinician", "wrong-password", verifier)
    assert status == 200 and location is None, ("wrong password", status, location)

    _, location, _ = log_in("clinician", PASSWORD, verifier)
    status, answer = exchange(code_from(location), secrets.token_urlsafe(48))
    assert status == 400 and answer["error"] == "invalid_grant", (
        "wrong verifier",
        status,
    )

    status, location, _ = Browser().open(authorization_url())
    assert status == 302 and location.startswith(REDIRECT + "?"), (
        "no challenge",
        status,
    )
    query = parse_qs(urlsplit(location).query)
    assert query["error"] == ["invalid_request"] and "code" not in query

    for redirect in ("http://192.0.2.1/callback", "https://example.org/callback"):
        status, location, _ = Browser().open(authorization_url(verifier, redirect))
        assert status == 400 and location is None, (
            "foreign redirect",
            status,
            location,
        )

    status, answer = token(
        grant_type="password", username="synthetic-clinician", password=PASSWORD
    )
    assert status in (400, 401) and "access_token" not in answer, (
        "direct grant",
        status,
    )

    check_sign_out()
