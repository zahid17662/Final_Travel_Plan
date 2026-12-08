from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, EmailStr, Field

from app.core.sanitize import SafeStr

TripPrivacy = Literal["private", "friends", "public"]
MemberRole = Literal["editor", "viewer"]
UserRole = Literal["user", "admin"]

# ----------------- Auth Schemas -----------------
class UserSignup(BaseModel):
    name: SafeStr = Field(..., min_length=1, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class GoogleLogin(BaseModel):
    access_token: str = Field(..., min_length=10, max_length=4096)

class UserResponse(BaseModel):
    id: str
    name: SafeStr
    email: str
    handle: Optional[str] = None
    role: Optional[str] = "user"
    avatar_url: Optional[str] = None
    bio: Optional[SafeStr] = None
    is_active: Optional[bool] = True

class AuthResponse(BaseModel):
    user: UserResponse
    token: str
    refresh_token: Optional[str] = None

# ----------------- Trip Schemas -----------------
class TripCreate(BaseModel):
    title: SafeStr = Field(..., min_length=1, max_length=150)
    destination: SafeStr = Field(..., min_length=1, max_length=150)
    dates_str: Optional[SafeStr] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    places_summary: Optional[SafeStr] = "0 places"
    status: Optional[str] = "upcoming"
    privacy: Optional[TripPrivacy] = "friends"
    photo_url: Optional[str] = "photo-1507525428034-b723cf961d3e"
    cover_url: Optional[str] = "photo-1507525428034-b723cf961d3e"
    collaborators: Optional[List[str]] = []
    budget_target: Optional[float] = Field(default=0, ge=0)
    currency: Optional[str] = Field(default="USD", min_length=3, max_length=3)

class TripUpdate(BaseModel):
    title: Optional[SafeStr] = None
    destination: Optional[SafeStr] = None
    dates_str: Optional[SafeStr] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    places_summary: Optional[SafeStr] = None
    status: Optional[str] = None
    privacy: Optional[TripPrivacy] = None
    photo_url: Optional[str] = None
    cover_url: Optional[str] = None
    collaborators: Optional[List[str]] = None
    budget_target: Optional[float] = Field(default=None, ge=0)
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)

class TripMemberCreate(BaseModel):
    email_or_handle: str
    role: MemberRole = "editor"

class TripMemberResponse(BaseModel):
    id: str
    trip_id: str
    user_id: str
    name: SafeStr
    email: str
    role: str
    created_at: Optional[Any] = None

class TripResponse(BaseModel):
    id: str
    owner_id: str
    title: SafeStr
    destination: SafeStr
    dates_str: Optional[SafeStr] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    places_summary: Optional[SafeStr] = "0 places"
    status: str
    privacy: str
    photo_url: str
    cover_url: Optional[str] = None
    collaborators: List[Any] = []
    budget_target: float = 0
    currency: str = "USD"
    created_at: Optional[Any] = None

# ----------------- Day & Places Schemas -----------------
class DayCreate(BaseModel):
    day_number: int
    date: Optional[str] = None
    title: Optional[SafeStr] = None
    notes: Optional[SafeStr] = None

class DayUpdate(BaseModel):
    date: Optional[str] = None
    title: Optional[SafeStr] = None
    notes: Optional[SafeStr] = None

class DayResponse(BaseModel):
    id: str
    trip_id: str
    day_number: int
    date: Optional[str] = None
    title: Optional[SafeStr] = None
    notes: Optional[SafeStr] = None

class TripPlaceCreate(BaseModel):
    name: SafeStr
    category: Optional[str] = "Attraction"
    day_id: Optional[str] = None  # Nullable: null means unassigned "Places to visit"
    position: Optional[float] = None  # Fractional position for drag-and-drop
    note: Optional[SafeStr] = None
    time: Optional[str] = None
    cost: Optional[float] = 0.0
    lat: Optional[float] = None
    lng: Optional[float] = None
    address: Optional[SafeStr] = None

class TripPlaceUpdate(BaseModel):
    day_id: Optional[str] = None
    position: Optional[float] = None
    note: Optional[SafeStr] = None
    time: Optional[str] = None
    cost: Optional[float] = None
    name: Optional[SafeStr] = None
    category: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    address: Optional[SafeStr] = None

class TripPlaceResponse(BaseModel):
    id: str
    trip_id: str
    day_id: Optional[str] = None
    place_id: Optional[str] = None
    name: SafeStr
    category: str
    position: float
    note: Optional[SafeStr] = None
    time: Optional[str] = None
    cost: float = 0.0
    lat: Optional[float] = None
    lng: Optional[float] = None
    address: Optional[SafeStr] = None

class PlaceReorderItem(BaseModel):
    id: str
    position: float
    day_id: Optional[str] = None

class PlaceReorderPayload(BaseModel):
    items: List[PlaceReorderItem]

# ----------------- Route Optimization -----------------
class RouteOptimizeResponse(BaseModel):
    places: List[Dict[str, Any]]
    total_distance_km: float
    estimated_travel_minutes: int
    legs: List[Dict[str, Any]]

# ----------------- Expense Schemas -----------------
class ExpenseSplitItem(BaseModel):
    user_id: str
    share: float

class ExpenseCreate(BaseModel):
    amount: float = Field(..., gt=0)
    category: str
    paid_by: str
    description: SafeStr
    date: Optional[str] = None
    splits: Optional[List[ExpenseSplitItem]] = None

class ExpenseUpdate(BaseModel):
    amount: Optional[float] = Field(default=None, gt=0)
    category: Optional[str] = None
    paid_by: Optional[str] = None
    description: Optional[SafeStr] = None
    date: Optional[str] = None

class ExpenseResponse(BaseModel):
    id: str
    trip_id: str
    amount: float
    category: str
    paid_by: str
    description: SafeStr
    date: Optional[str] = None
    splits: List[Dict[str, Any]] = []
    created_at: Optional[Any] = None

class SettleUpResponse(BaseModel):
    total_expenses: float
    balances: Dict[str, float]
    settlements: List[Dict[str, Any]]

# ----------------- Reservation Schemas -----------------
class ReservationCreate(BaseModel):
    type: str  # flight, hotel, car, restaurant, activity
    title: SafeStr
    confirmation_no: Optional[SafeStr] = None
    starts_at: Optional[str] = None
    file_url: Optional[str] = None
    cost: Optional[float] = 0.0
    notes: Optional[SafeStr] = None

class ReservationParseRequest(BaseModel):
    email_text: SafeStr = Field(..., min_length=1, max_length=10_000)

class ReservationParseResponse(BaseModel):
    type: str
    title: SafeStr
    confirmation_no: Optional[SafeStr] = None
    starts_at: Optional[str] = None
    cost: Optional[float] = None
    notes: Optional[SafeStr] = None

class ReservationUpdate(BaseModel):
    type: Optional[str] = None
    title: Optional[SafeStr] = None
    confirmation_no: Optional[SafeStr] = None
    starts_at: Optional[str] = None
    file_url: Optional[str] = None
    cost: Optional[float] = None
    notes: Optional[SafeStr] = None

class ReservationResponse(BaseModel):
    id: str
    trip_id: str
    type: str
    title: SafeStr
    confirmation_no: Optional[SafeStr] = None
    starts_at: Optional[str] = None
    file_url: Optional[str] = None
    cost: float = 0.0
    notes: Optional[SafeStr] = None
    created_at: Optional[Any] = None

# ----------------- Checklist Schemas -----------------
class ChecklistItemCreate(BaseModel):
    text: SafeStr
    group: Optional[SafeStr] = "General"
    done: Optional[bool] = False
    assigned_to: Optional[SafeStr] = None

class ChecklistItemUpdate(BaseModel):
    text: Optional[SafeStr] = None
    group: Optional[SafeStr] = None
    done: Optional[bool] = None
    assigned_to: Optional[SafeStr] = None

class ChecklistItemResponse(BaseModel):
    id: str
    trip_id: str
    text: SafeStr
    group: SafeStr
    done: bool
    assigned_to: Optional[SafeStr] = None

# ----------------- Destination Search Schemas -----------------
class DestinationSearchResult(BaseModel):
    id: str
    name: SafeStr
    sub: SafeStr
    type: str
    lat: float
    lng: float

# ----------------- Explore (real POIs) Schemas -----------------
class ExploreSearchResult(BaseModel):
    id: str
    name: SafeStr
    category: str
    description: SafeStr
    lat: float
    lng: float

# ----------------- AI Assistant Schemas -----------------
class AIAssistRequest(BaseModel):
    prompt: SafeStr = Field(..., min_length=1, max_length=500)


class AIExistingPlace(BaseModel):
    name: SafeStr = Field(..., min_length=1, max_length=200)
    category: Optional[SafeStr] = "Attraction"


class AIStatelessAssistRequest(BaseModel):
    destination: SafeStr = Field(..., min_length=1, max_length=150)
    existing_places: List[AIExistingPlace] = Field(default_factory=list, max_length=50)
    prompt: SafeStr = Field(..., min_length=1, max_length=500)


class AISuggestion(BaseModel):
    name: SafeStr
    category: str
    rating: float
    note: SafeStr

class AIAssistResponse(BaseModel):
    message: SafeStr
    suggestions: List[AISuggestion]

# ----------------- Guide Schemas -----------------
class GuidePlaceCreate(BaseModel):
    name: SafeStr
    note: Optional[SafeStr] = None
    lat: Optional[float] = None
    lng: Optional[float] = None
    address: Optional[SafeStr] = None

class GuideCreate(BaseModel):
    id: Optional[str] = None
    title: SafeStr
    blurb: SafeStr
    cover_url: Optional[str] = "photo-1493976040374-85c8e12f0c0e"
    status: Optional[str] = "published"
    places: Optional[List[GuidePlaceCreate]] = []

class GuideResponse(BaseModel):
    id: str
    author_id: Optional[str] = None
    author_name: Optional[str] = None
    title: SafeStr
    blurb: SafeStr
    cover_url: Optional[str] = None
    status: str
    likes: int = 0
    views: int = 0
    created_at: Optional[Any] = None

# ----------------- Admin & Moderation Schemas -----------------
class AdminUserUpdate(BaseModel):
    role: Optional[UserRole] = None
    is_active: Optional[bool] = None

class ReportCreate(BaseModel):
    target_type: str  # guide, trip, user, comment
    target_id: str
    reason: SafeStr

class ReportResponse(BaseModel):
    id: str
    reporter_id: Optional[str] = None
    target_type: str
    target_id: str
    reason: SafeStr
    status: str
    created_at: Optional[Any] = None

class AdminStatsResponse(BaseModel):
    total_users: int
    total_trips: int
    total_guides: int
    total_places: int
    pending_reports: int
    neon_db_status: str
