"""Server-side sanitization of user-supplied free text (stored-XSS defence in depth).

React escapes text by default, but the API is consumed by more than one client and the
data is rendered in several places (maps, exports, emails). Markup is therefore stripped
at the API boundary rather than trusted to every renderer.
"""

import re
from typing import Annotated, Optional

from pydantic import AfterValidator

_DANGEROUS_BLOCKS = re.compile(r"<\s*(script|style|iframe|object|embed)\b.*?<\s*/\s*\1\s*>", re.IGNORECASE | re.DOTALL)
_TAGS = re.compile(r"<!--.*?-->|</?[A-Za-z][^>]*>", re.DOTALL)
_CONTROL_CHARS = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")
_SCRIPT_URL = re.compile(r"\b(javascript|vbscript|data)\s*:", re.IGNORECASE)


def sanitize_text(value: str) -> str:
    """Return ``value`` with HTML tags, script URLs and control characters removed."""
    cleaned = _DANGEROUS_BLOCKS.sub("", value)
    cleaned = _TAGS.sub("", cleaned)
    cleaned = _CONTROL_CHARS.sub("", cleaned)
    cleaned = _SCRIPT_URL.sub("", cleaned)
    return cleaned.strip()


SafeStr = Annotated[str, AfterValidator(sanitize_text)]
OptionalSafeStr = Optional[SafeStr]
