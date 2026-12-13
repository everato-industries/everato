import axios from "axios";
import { getAdminUser, getCookie } from "./auth";
import {
    clearAuthData,
    getAuthToken,
    getUserToken,
    updateLastActivity,
} from "./auth";

// Supporting interfaces
export interface TicketType {
    id: string;
    name: string;
    price: number;
    quantity?: number;
    available_tickets?: number;
    description?: string;
}

export interface Coupon {
    id: string;
    code: string;
    discount_percentage?: number;
    discount_amount?: number;
    description?: string;
}

export interface Event {
    id: string;
    title: string;
    description: string;
    banner?: string;
    icon?: string;
    start_time: string;
    end_time: string;
    location: string;
    status: string;
    slug: string;
    total_seats: number;
    available_seats: number;
    created_at: string;
    updated_at: string;
    admin_id?: string;
    tags: string[];
    venue_name?: string;
    address_line1?: string;
    address_line2?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    country?: string;
    organizer_name?: string;
    organizer_email?: string;
    event_type?: string;
    category?: string;
    max_tickets_per_user?: number;
    ticket_types?: TicketType[];
    coupons?: Coupon[];
}

const API_BASE =
    import.meta.env.VITE_API_URL || "http://localhost:8080/api/v1";

const api = axios.create({
    baseURL: API_BASE,
    headers: {
        "Content-Type": "application/json",
    },
    withCredentials: true,
});

function isAdminEndpoint(url: string = "", method: string = "get"): boolean {
    const lowerUrl = url.toLowerCase();
    const lowerMethod = method.toLowerCase();
    if (lowerUrl.startsWith("/admin")) return true;
    if (lowerUrl.startsWith("/bookings/event") || lowerUrl.startsWith("/bookings/checkin")) return true;
    if (lowerUrl.includes("/admin-confirm")) return true;
    if (lowerUrl.includes("/qa/") && lowerUrl.endsWith("/answer")) return true;
    if (lowerUrl.startsWith("/pulse/events/") && lowerUrl.endsWith("/booths") && lowerMethod === "post") {
        return true;
    }
    if (
        lowerUrl.startsWith("/events/") &&
        ["post", "put", "delete"].includes(lowerMethod)
    ) {
        return true;
    }
    return false;
}

api.interceptors.request.use(
    (config) => {
        const adminToken = getAuthToken();
        const userToken = getUserToken();

        const token = isAdminEndpoint(config.url, config.method)
            ? adminToken || userToken
            : userToken || adminToken;

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        updateLastActivity();
        return config;
    },
    (error) => Promise.reject(error),
);

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            const url = error.config?.url || "";
            if (isAdminEndpoint(url, error.config?.method)) {
                clearAuthData();
            }
        }
        return Promise.reject(error);
    },
);

export const eventAPI = {
    getRecentEvents: (limit: number = 6) => {
        return api.get(`/events/recent?limit=${limit}`);
    },
    getAllEvents: (limit: number = 6, offset: number = 0) => {
        return api.get(`/events/all?limit=${limit}&offset=${offset}`);
    },
    getAllEventsWithFilters: (params: {
        limit?: number;
        offset?: number;
        search?: string;
        sortBy?: "title" | "created_at" | "start_time";
        sortOrder?: "asc" | "desc";
    }) => {
        const queryParams = new URLSearchParams();
        if (params.limit) queryParams.append("limit", params.limit.toString());
        if (params.offset) queryParams.append("offset", params.offset.toString());
        if (params.search) queryParams.append("search", params.search);
        if (params.sortBy) queryParams.append("sortBy", params.sortBy);
        if (params.sortOrder) queryParams.append("sortOrder", params.sortOrder);
        return api.get(`/events/all?${queryParams.toString()}`);
    },
    createEvent: (
        eventData: Omit<Event, "id" | "created_at" | "updated_at" | "admin_id">,
    ) => {
        return api.post("/events/create", eventData);
    },
    getEvent: (slug: string) => {
        return api.get(`/events/${slug}`);
    },
    updateEvent: (slug: string, eventData: Partial<Event>) => {
        return api.put(`/events/${slug}`, eventData);
    },
    deleteEvent: (slug: string) => {
        return api.delete(`/events/${slug}`);
    },
    startEvent: (slug: string) => {
        return api.post(`/events/${slug}/start`);
    },
    endEvent: (slug: string) => {
        return api.post(`/events/${slug}/end`);
    },
    checkAvailability: (eventId: string) => {
        return api.get(`/events/${eventId}/availability`);
    },
};

export const bookingAPI = {
    createBooking: (data: {
        event_id: string;
        tickets: { ticket_type_id: string; quantity: number }[];
        coupon_code?: string;
    }) => {
        return api.post("/bookings/create", data);
    },
    confirmBooking: (bookingId: string) => {
        return api.post(`/bookings/${bookingId}/confirm`);
    },
    getUserBookings: (userId: string) => {
        return api.get(`/bookings/user/${userId}`);
    },
    getMyTickets: () => {
        return api.get("/bookings/tickets/me");
    },
    getBookingDetails: (bookingId: string) => {
        return api.get(`/bookings/${bookingId}`);
    },
    cancelBooking: (bookingId: string) => {
        return api.delete(`/bookings/${bookingId}`);
    },
    getEventBookings: (eventId: string) => {
        return api.get(`/bookings/event/${eventId}`);
    },
    checkInTicket: (code: string) => {
        return api.post("/bookings/checkin", { code });
    },
    adminConfirmBooking: (bookingId: string) => {
        return api.post(`/bookings/${bookingId}/admin-confirm`);
    },
    checkAvailability: (eventId: string) => {
        return api.get(`/events/${eventId}/availability`);
    },
};

export const adminAPI = {
    getAllAdmins: () => {
        return api.get("/admin/all");
    },
    createAdmin: (data: {
        name: string;
        username: string;
        email: string;
        password: string;
        role: string;
        permissions: string[];
    }) => {
        return api.post("/admin/create", data);
    },
    updateAdmin: (
        adminId: string,
        data: { name?: string; role?: string; permissions?: string[] },
    ) => {
        return api.put(`/admin/${adminId}`, data);
    },
    deleteAdmin: (adminId: string) => {
        return api.delete(`/admin/${adminId}`);
    },
    getAdminById: (adminId: string) => {
        return api.get(`/admin/${adminId}`);
    },
    getAdminByUsername: (username: string) => {
        return api.get(`/admin/u/${username}`);
    },
    getAllPermissions: () => {
        return api.get("/admin/permissions");
    },
    getAllRoles: () => {
        return api.get("/admin/roles");
    },
};

// ─── Booking API ──────────────────────────────────────────────────────────────

export interface CreateBookingRequest {
    event_id: string;
    tickets: Array<{
        ticket_type_id: string;
        quantity: number;
    }>;
    coupon_code?: string;
}

// ─── User API ─────────────────────────────────────────────────────────────────

export const userAPI = {
    /** Register a new user account */
    register: (data: {
        firstName: string;
        lastName: string;
        email: string;
        password: string;
    }) => api.post("/auth/register", data),

    /** Login and receive a JWT token */
    login: (email: string, password: string) =>
        api.post("/auth/login", { email, password }),

    /** Refresh the JWT access token */
    refresh: () => api.post("/auth/refresh"),
};

// ─── Ticket API ───────────────────────────────────────────────────────────────

export interface Ticket {
    id: string;
    booking_id: string;
    ticket_type_id?: string;
    ticket_type_name?: string;
    ticket_number: string;
    qr_code_data: string;
    qr_code_image?: string; // base64 PNG
    is_checked_in: boolean;
    checked_in_at?: string;
    created_at: string;
}

export const ticketAPI = {
    /** Get all tickets and QR codes for a booking */
    getTicketsByBooking: (bookingId: string) =>
        api.get(`/tickets/booking/${bookingId}`),

    /** Get a single ticket by its UUID */
    getTicketById: (ticketId: string) =>
        api.get(`/tickets/${ticketId}`),
};

// ─── Check-in / Attendance API ────────────────────────────────────────────────

export interface CheckinScanRequest {
    qr_data: string;
    location?: string;
    device_info?: string;
}

export interface AttendanceStats {
    total_tickets: number;
    checked_in_count: number;
    not_checked_in_count: number;
}

export interface EventAttendee {
    ticket_id: string;
    ticket_number: string;
    is_checked_in: boolean;
    checked_in_at?: string;
    user_email: string;
    first_name: string;
    last_name: string;
    ticket_type_name: string;
}

export const checkinAPI = {
    /** Scan and validate QR code for check-in */
    scan: (data: CheckinScanRequest) =>
        api.post("/checkin/scan", data),

    /** Get check-in statistics for an event */
    getStats: (eventId: string) =>
        api.get(`/checkin/events/${eventId}/stats`),

    /** Get full attendee list for an event */
    getAttendees: (eventId: string) =>
        api.get(`/checkin/events/${eventId}/attendees`),
};

// ─── Payment API ──────────────────────────────────────────────────────────────

export interface PaymentClientConfig {
    provider: "razorpay" | "stripe" | "cashfree" | "none";
    enabled: boolean | string;
    key_id?: string;
    publishable_key?: string;
    app_id?: string;
    env?: string;
    currency?: string;
    message?: string;
}

export interface PaymentOrderResponse {
    order_id: string;
    provider: string;
    amount: number;
    currency: string;
    key_id?: string;
    client_secret?: string;
    session_id?: string;
    metadata?: Record<string, string>;
}

export interface VerifyPaymentRequest {
    booking_id: string;
    order_id: string;
    payment_id: string;
    signature?: string;
}

export const paymentAPI = {
    /** Get active payment provider configuration and client public keys */
    getConfig: () => api.get("/payments/config"),

    /** Create payment order with active provider for a booking */
    createOrder: (bookingId: string) =>
        api.post("/payments/create-order", { booking_id: bookingId }),

    /** Verify payment signature or completion */
    verifyPayment: (data: VerifyPaymentRequest) =>
        api.post("/payments/verify", data),
};

// ─── Prize-Winning Features APIs ──────────────────────────────────────────────

const AI_SERVICE_URL =
    import.meta.env.VITE_AI_SERVICE_URL || "http://localhost:8001";

export const pulseAPI = {
    getSeatMap: (eventId: string) => api.get(`/pulse/events/${eventId}/seats`),
    lockSeat: (eventId: string, seatLabel: string) =>
        api.post(`/pulse/events/${eventId}/seats/lock`, {
            seat_label: seatLabel,
        }),
    unlockSeat: (eventId: string, seatLabel: string) =>
        api.post(`/pulse/events/${eventId}/seats/unlock`, {
            seat_label: seatLabel,
        }),
    getDynamicPricing: (eventId: string) =>
        api.get(`/pulse/events/${eventId}/pricing`),
    getQuestions: (eventId: string) => api.get(`/pulse/events/${eventId}/qa`),
    askQuestion: (eventId: string, question: string, authorName: string) =>
        api.post(`/pulse/events/${eventId}/qa`, {
            question,
            author_name: authorName,
        }),
    upvoteQuestion: (eventId: string, questionId: string) =>
        api.post(`/pulse/events/${eventId}/qa/${questionId}/upvote`),
    answerQuestion: (eventId: string, questionId: string) =>
        api.post(`/pulse/events/${eventId}/qa/${questionId}/answer`),
    getBooths: (eventId: string) => api.get(`/pulse/events/${eventId}/booths`),
    createBooth: (
        eventId: string,
        name: string,
        description: string,
        points: number
    ) =>
        api.post(`/pulse/events/${eventId}/booths`, {
            name,
            description,
            points,
        }),
    scanBooth: (eventId: string, qrToken: string) =>
        api.post(`/pulse/events/${eventId}/booths/scan`, {
            qr_token: qrToken,
        }),
};

export const certificateAPI = {
    getMyCertificates: () => api.get("/certificates/my"),
    claimCertificate: (ticketId: string) =>
        api.post(`/certificates/claim/${ticketId}`),
    verifyCertificate: (certCode: string) =>
        api.get(`/certificates/verify/${certCode}`),
    getMyStakes: () => api.get("/stakes/my"),
    lockStake: (bookingId: string, eventId: string, amount: number) =>
        api.post("/stakes/lock", {
            booking_id: bookingId,
            event_id: eventId,
            amount,
        }),
};

export const matchmakingAPI = {
    upsertProfile: (data: {
        bio: string;
        skills: string[];
        interests: string[];
        looking_for: string;
    }) => api.put("/matchmaking/profile", data),
    getEventMatches: (eventId: string) =>
        api.get(`/matchmaking/events/${eventId}/matches`),
};

export const rotatingTicketAPI = {
    getRotatingQR: (ticketId: string) =>
        api.get(`/tickets/${ticketId}/rotating-qr`),
    getOfflineManifest: (eventId: string) =>
        api.get(`/checkin/events/${eventId}/offline-manifest`),
    syncOfflineCheckins: (
        scans: Array<{
            ticket_id?: string;
            qr_data?: string;
            location?: string;
            device_info?: string;
            scanned_at?: string;
        }>
    ) => api.post("/checkin/offline-sync", { scans }),
};

function getCopilotAuth() {
    const token =
        getCookie("everato_admin_token") ||
        localStorage.getItem("everato_admin_token") ||
        localStorage.getItem("token") ||
        "";
    const adminId = getAdminUser()?.id || "";
    return { token, adminId };
}

export const aiCopilotAPI = {
    copilot: (prompt: string, adminId = "") => {
        const auth = getCopilotAuth();
        return axios.post(
            `${AI_SERVICE_URL}/ai/copilot`,
            { prompt, admin_id: adminId || auth.adminId },
            { headers: auth.token ? { Authorization: `Bearer ${auth.token}` } : {} }
        );
    },
    generateEvent: (prompt: string, adminId = "") => {
        const auth = getCopilotAuth();
        return axios.post(
            `${AI_SERVICE_URL}/ai/generate-event`,
            { prompt, admin_id: adminId || auth.adminId },
            { headers: auth.token ? { Authorization: `Bearer ${auth.token}` } : {} }
        );
    },
    analyticsAsk: (prompt: string) => {
        const auth = getCopilotAuth();
        return axios.post(
            `${AI_SERVICE_URL}/ai/analytics-ask`,
            { prompt, admin_id: auth.adminId },
            { headers: auth.token ? { Authorization: `Bearer ${auth.token}` } : {} }
        );
    },
    stream: async (
        mode: "copilot" | "generate" | "analytics",
        prompt: string,
        handlers: {
            onStatus?: (msg: string) => void;
            onToolCall?: (tc: { tool: string; args: Record<string, unknown>; output: string }) => void;
            onToken?: (text: string) => void;
            onError?: (err: string) => void;
            onDone?: () => void;
        },
        adminId = ""
    ) => {
        const auth = getCopilotAuth();
        const path =
            mode === "generate"
                ? "/ai/generate-event/stream"
                : mode === "analytics"
                ? "/ai/analytics-ask/stream"
                : "/ai/copilot/stream";

        const res = await fetch(`${AI_SERVICE_URL}${path}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(auth.token ? { Authorization: `Bearer ${auth.token}` } : {}),
            },
            body: JSON.stringify({ prompt, admin_id: adminId || auth.adminId }),
        });

        if (!res.ok || !res.body) {
            throw new Error(`AI service error (${res.status})`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            const frames = buffer.split("\n\n");
            buffer = frames.pop() || "";

            for (const frame of frames) {
                const lines = frame.split("\n");
                let eventName = "message";
                let dataStr = "";
                for (const line of lines) {
                    if (line.startsWith("event:")) {
                        eventName = line.slice(6).trim();
                    } else if (line.startsWith("data:")) {
                        dataStr += line.slice(5).trim();
                    }
                }
                if (!dataStr) continue;
                try {
                    const payload = JSON.parse(dataStr);
                    if (eventName === "status") handlers.onStatus?.(payload.message || "");
                    else if (eventName === "tool_call") handlers.onToolCall?.(payload);
                    else if (eventName === "token") handlers.onToken?.(payload.text || "");
                    else if (eventName === "error") handlers.onError?.(payload.detail || "AI error");
                    else if (eventName === "done") handlers.onDone?.();
                } catch {
                    // ignore malformed SSE chunk
                }
            }
        }
    },
};

export default api;
