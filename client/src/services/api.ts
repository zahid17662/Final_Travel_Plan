// Travel Plan REST API Client (V1)
const API_BASE = "/api/v1";
// Without a limit, an unreachable backend leaves buttons waiting forever.
const API_TIMEOUT_MS = 15000;
// Trip creation falls back to a local trip, so don't keep the user waiting for it.
const CREATE_TRIP_TIMEOUT_MS = 5000;

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem("tp_auth_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = endpoint.startsWith("http") ? endpoint : `${API_BASE}${endpoint}`;
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...getAuthHeader(),
    ...(options.headers || {}),
  };

  const signal = options.signal ?? AbortSignal.timeout(API_TIMEOUT_MS);
  const response = await fetch(url, { ...options, signal, headers, credentials: "include" });

  if (!response.ok) {
    let errorDetail = "An unexpected error occurred.";
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errJson.message || errorDetail;
    } catch {
      // ignore
    }
    const err = new Error(errorDetail) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json();
}

// ----------------- Auth API -----------------
export const authApi = {
  me: () => request<{ user: any }>("/auth/me"),
  signup: (payload: { name: string; email: string; password: string }) =>
    request<{ user: any; token: string }>("/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ user: any; token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ message: string }>("/auth/logout", { method: "POST" }),
};

// ----------------- Trips API -----------------
export const tripsApi = {
  getAll: (status?: string, page = 1, limit = 50) => {
    const q = status ? `?status=${status}&page=${page}&limit=${limit}` : `?page=${page}&limit=${limit}`;
    return request<any[]>(`/trips${q}`);
  },
  getById: (tripId: string) => request<any>(`/trips/${tripId}`),
  create: (trip: any) =>
    request<any>("/trips", {
      method: "POST",
      body: JSON.stringify(trip),
      signal: AbortSignal.timeout(CREATE_TRIP_TIMEOUT_MS),
    }),
  update: (tripId: string, updates: any) =>
    request<any>(`/trips/${tripId}`, {
      method: "PUT",
      body: JSON.stringify(updates),
    }),
  delete: (tripId: string) => request<void>(`/trips/${tripId}`, { method: "DELETE" }),

  // Members & Collaborators
  getMembers: (tripId: string) => request<any[]>(`/trips/${tripId}/members`),
  addMember: (tripId: string, emailOrHandle: string, role = "editor") =>
    request<any>(`/trips/${tripId}/members`, {
      method: "POST",
      body: JSON.stringify({ email_or_handle: emailOrHandle, role }),
    }),
  removeMember: (tripId: string, userId: string) =>
    request<void>(`/trips/${tripId}/members/${userId}`, { method: "DELETE" }),
};

// ----------------- Days & Itinerary API -----------------
export const daysApi = {
  getAll: (tripId: string) => request<any[]>(`/trips/${tripId}/days`),
  create: (tripId: string, day: { day_number: number; date?: string; title?: string; notes?: string }) =>
    request<any>(`/trips/${tripId}/days`, {
      method: "POST",
      body: JSON.stringify(day),
    }),
  update: (tripId: string, dayId: string, patch: any) =>
    request<any>(`/trips/${tripId}/days/${dayId}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  delete: (tripId: string, dayId: string) =>
    request<void>(`/trips/${tripId}/days/${dayId}`, { method: "DELETE" }),
};

// ----------------- Places & Itinerary Items API -----------------
export const placesApi = {
  getAll: (tripId: string, dayId?: string) => {
    const q = dayId ? `?day_id=${dayId}` : "";
    return request<any[]>(`/trips/${tripId}/places${q}`);
  },
  add: (tripId: string, place: any) =>
    request<any>(`/trips/${tripId}/places`, {
      method: "POST",
      body: JSON.stringify(place),
    }),
  update: (tripId: string, placeId: string, patch: any) =>
    request<any>(`/trips/${tripId}/places/${placeId}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  reorder: (tripId: string, items: { id: string; position: number; day_id?: string | null }[]) =>
    request<{ status: string; updated_count: number }>(`/trips/${tripId}/places/reorder`, {
      method: "POST",
      body: JSON.stringify({ items }),
    }),
  delete: (tripId: string, placeId: string) =>
    request<void>(`/trips/${tripId}/places/${placeId}`, { method: "DELETE" }),
  searchMaster: (q: string) => request<{ places: any[] }>(`/places/search?q=${encodeURIComponent(q)}`),

  // Smart Feature: Route Optimizer
  optimizeRoute: (tripId: string, dayId: string) =>
    request<{
      places: any[];
      total_distance_km: number;
      estimated_travel_minutes: number;
      legs: any[];
    }>(`/trips/${tripId}/days/${dayId}/optimize-route`, { method: "POST" }),
};

// ----------------- Expenses & Settle-Up API -----------------
export const expensesApi = {
  getAll: (tripId: string) => request<any[]>(`/trips/${tripId}/expenses`),
  create: (tripId: string, expense: any) =>
    request<any>(`/trips/${tripId}/expenses`, {
      method: "POST",
      body: JSON.stringify(expense),
    }),
  update: (tripId: string, expenseId: string, patch: any) =>
    request<any>(`/trips/${tripId}/expenses/${expenseId}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  delete: (tripId: string, expenseId: string) =>
    request<void>(`/trips/${tripId}/expenses/${expenseId}`, { method: "DELETE" }),

  // Smart Feature: Expense Settle-Up
  getSettleUp: (tripId: string) =>
    request<{
      total_expenses: number;
      balances: Record<string, number>;
      settlements: { from_user: string; to_user: string; amount: number; instruction: string }[];
    }>(`/trips/${tripId}/expenses/settle-up`),
};

// ----------------- Reservations API -----------------
export const reservationsApi = {
  getAll: (tripId: string) => request<any[]>(`/trips/${tripId}/reservations`),
  create: (tripId: string, res: any) =>
    request<any>(`/trips/${tripId}/reservations`, {
      method: "POST",
      body: JSON.stringify(res),
    }),
  update: (tripId: string, resId: string, patch: any) =>
    request<any>(`/trips/${tripId}/reservations/${resId}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  parseEmail: (tripId: string, emailText: string) =>
    request<{
      type: string;
      title: string;
      confirmation_no: string | null;
      starts_at: string | null;
      cost: number | null;
      notes: string | null;
    }>(`/trips/${tripId}/reservations/parse-email`, {
      method: "POST",
      body: JSON.stringify({ email_text: emailText }),
    }),
  delete: (tripId: string, resId: string) =>
    request<void>(`/trips/${tripId}/reservations/${resId}`, { method: "DELETE" }),
};

// ----------------- Checklists API -----------------
export const checklistsApi = {
  getAll: (tripId: string) => request<any[]>(`/trips/${tripId}/checklists`),
  create: (tripId: string, item: any) =>
    request<any>(`/trips/${tripId}/checklists`, {
      method: "POST",
      body: JSON.stringify(item),
    }),
  update: (tripId: string, itemId: string, patch: any) =>
    request<any>(`/trips/${tripId}/checklists/${itemId}`, {
      method: "PUT",
      body: JSON.stringify(patch),
    }),
  delete: (tripId: string, itemId: string) =>
    request<void>(`/trips/${tripId}/checklists/${itemId}`, { method: "DELETE" }),
};

// ----------------- Destination Search API -----------------
export const destinationsApi = {
  search: (q: string, limit = 8) =>
    request<{ id: string; name: string; sub: string; type: "city" | "country" | "region"; lat: number; lng: number }[]>(
      `/destinations/search?q=${encodeURIComponent(q)}&limit=${limit}`
    ),
};

// ----------------- Explore (real POIs) API -----------------
export interface ExploreSearchResult {
  id: string;
  name: string;
  category: string;
  description: string;
  lat: number;
  lng: number;
}

export const exploreApi = {
  search: (
    destination: string,
    category: "attractions" | "restaurants" | "hotels",
    limit = 20,
    signal?: AbortSignal,
  ) =>
    request<ExploreSearchResult[]>(
      `/explore/search?destination=${encodeURIComponent(destination)}&category=${category}&limit=${limit}`,
      { signal },
    ),
};

// ----------------- AI Assistant API -----------------
export interface AiSuggestion {
  name: string;
  category: string;
  rating?: number;
  note: string;
  lat?: number;
  lng?: number;
}

// Without a limit an unreachable server leaves the modal on "Thinking…" indefinitely.
const AI_TIMEOUT_MS = 12000;

export interface AiAssistResponse {
  message: string;
  suggestions: AiSuggestion[];
}

export interface AiAssistFallbackContext {
  destination: string;
  existingPlaces?: { name: string; category?: string }[];
}

export const aiAssistApi = {
  assist: async (
    tripId: string,
    prompt: string,
    fallbackContext?: AiAssistFallbackContext,
  ): Promise<AiAssistResponse> => {
    try {
      return await request<AiAssistResponse>(`/trips/${tripId}/ai-assist`, {
        method: "POST",
        body: JSON.stringify({ prompt }),
        signal: AbortSignal.timeout(AI_TIMEOUT_MS),
      });
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 404 && fallbackContext?.destination) {
        return request<AiAssistResponse>("/ai-assist", {
          method: "POST",
          signal: AbortSignal.timeout(AI_TIMEOUT_MS),
          body: JSON.stringify({
            destination: fallbackContext.destination,
            existing_places: (fallbackContext.existingPlaces || [])
              .filter((p) => p.name)
              .slice(0, 50)
              .map((p) => ({ name: p.name, category: p.category || "Attraction" })),
            prompt,
          }),
        });
      }
      throw err;
    }
  },
};

export const aiApi = aiAssistApi;

// ----------------- Guides API -----------------
export const guidesApi = {
  getAll: (page = 1, limit = 20) => request<any[]>(`/guides?page=${page}&limit=${limit}`),
  getById: (id: string) => request<any>(`/guides/${id}`),
  create: (guide: any) =>
    request<any>("/guides", {
      method: "POST",
      body: JSON.stringify(guide),
    }),
  like: (id: string) => request<{ likes: number }>(`/guides/${id}/like`, { method: "POST" }),
};

// ----------------- Admin & Moderation API -----------------
export const adminApi = {
  getStats: () =>
    request<{
      total_users: number;
      total_trips: number;
      total_guides: number;
      total_places: number;
      pending_reports: number;
      neon_db_status: string;
    }>("/admin/stats"),
  getUsers: () => request<any[]>("/admin/users"),
  updateUserStatus: (userId: string, patch: { role?: string; is_active?: boolean }) =>
    request<any>(`/admin/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  getReports: () => request<any[]>("/admin/reports"),
  updateReport: (reportId: string, status: string) =>
    request<any>(`/admin/reports/${reportId}?status_update=${encodeURIComponent(status)}`, {
      method: "PATCH",
    }),
};
