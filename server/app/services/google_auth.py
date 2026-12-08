"""Check a Google OAuth access token and return the profile it belongs to."""

import httpx

TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo"
USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"
_TIMEOUT_SECONDS = 10


class GoogleAuthError(Exception):
    """The token could not be trusted."""


def fetch_google_profile(access_token: str, client_id: str) -> dict[str, str]:
    try:
        token_response = httpx.post(TOKENINFO_URL, data={"access_token": access_token}, timeout=_TIMEOUT_SECONDS)
        token_response.raise_for_status()
        claims = token_response.json()

        # The audience check stops a token issued to another website from signing in here.
        if claims.get("aud") != client_id:
            raise GoogleAuthError("Token was issued for a different app.")
        email = str(claims.get("email") or "").lower().strip()
        if not email or str(claims.get("email_verified")).lower() != "true":
            raise GoogleAuthError("Google account has no verified email.")

        profile_response = httpx.get(
            USERINFO_URL, headers={"Authorization": f"Bearer {access_token}"}, timeout=_TIMEOUT_SECONDS
        )
        profile_response.raise_for_status()
        profile = profile_response.json()
    except (httpx.HTTPError, ValueError) as error:
        raise GoogleAuthError("Google did not accept the token.") from error

    return {
        "email": email,
        "name": str(profile.get("name") or email.split("@")[0]),
        "avatar_url": str(profile.get("picture") or ""),
    }
