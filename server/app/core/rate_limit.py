"""Small in-memory sliding-window rate limiter for abuse-prone endpoints (login/signup/refresh).

State is per process: with several API instances each enforces its own budget, which is still
enough to blunt credential stuffing. Swap the store for Redis if you scale out horizontally.
"""

import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request, status


class RateLimiter:
    def __init__(self, max_requests: int, window_seconds: float, scope: str):
        self._max = max_requests
        self._window = window_seconds
        self._scope = scope
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()

    def __call__(self, request: Request) -> None:
        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        with self._lock:
            hits = self._hits[client_ip]
            while hits and now - hits[0] > self._window:
                hits.popleft()
            if len(hits) >= self._max:
                retry_after = max(1, int(self._window - (now - hits[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Too many {self._scope} attempts. Try again in {retry_after}s.",
                    headers={"Retry-After": str(retry_after)},
                )
            hits.append(now)


# 10 attempts per minute per client IP.
auth_rate_limit = RateLimiter(max_requests=10, window_seconds=60.0, scope="authentication")
# 20 AI assist calls per minute per client IP.
ai_rate_limit = RateLimiter(max_requests=20, window_seconds=60.0, scope="AI assistant")
# 20 reservation-email-parse calls per minute per client IP.
reservation_parse_rate_limit = RateLimiter(max_requests=20, window_seconds=60.0, scope="reservation email import")
