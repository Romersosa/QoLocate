from supabase import create_client, Client
from app.core.config import settings

_supabase_client: Client = None
_supabase_admin: Client = None


def get_supabase() -> Client:
    global _supabase_client
    if _supabase_client is None:
        _supabase_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
    return _supabase_client


def get_supabase_admin() -> Client:
    global _supabase_admin
    if _supabase_admin is None:
        _supabase_admin = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)
    return _supabase_admin


def contains_pattern(term: str) -> str:
    """Build a `%term%` pattern that survives the trip to PostgREST.

    postgrest-py 0.16.11 interpolates filter values into the query string
    without escaping them, so `ilike("name", "%quez%")` is sent literally as
    `name=ilike.%quez%`. Supabase fronts PostgREST with a Cloudflare Worker
    that percent-decodes the query string first, `%qu` is not a valid escape
    sequence, and the Worker aborts with error 1101 — which reaches us as an
    opaque `APIError: JSON could not be generated, code 500`, not as anything
    resembling "bad pattern".

    Encoding the wildcards ourselves as %25 is therefore correct rather than
    double-encoding: the client passes them through untouched and the Worker
    decodes them back to the `%` PostgREST expects. Verified against prod —
    `%25quez%25` matches exactly Quezon City, while `%quez%` 500s.

    The user's own term is escaped too: a literal `%` or `_` typed into a
    search box is a wildcard to SQL's LIKE, so someone searching for "100%"
    would otherwise match everything.
    """
    # Order matters twice over. First escape the LIKE metacharacters, so a
    # literal "%" or "_" the user typed stays literal. Only then percent-encode
    # every "%" in the finished pattern — including the ones just introduced by
    # that escaping, which are otherwise raw "%" again and re-break the Worker.
    escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%".replace("%", "%25")
