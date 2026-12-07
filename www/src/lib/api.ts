import axios from "axios";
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

export default api;
