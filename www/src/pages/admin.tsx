import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    Camera,
    CheckCircle2,
    Copy,
    ExternalLink,
    Plus,
    QrCode,
    RefreshCw,
    ShieldCheck,
    XCircle,
} from "lucide-react";
import jsQR from "jsqr";
import MarkdownText from "../components/markdown-text";
import api, {
    adminAPI,
    aiCopilotAPI,
    bookingAPI,
    checkinAPI,
    type Event,
    eventAPI,
    pulseAPI,
} from "../lib/api";
import {
    type AdminUser,
    type AuthResponse,
    clearAuthData,
    getAdminUser,
    isAuthenticated,
    saveAuthData,
} from "../lib/auth";
import { getFallbackBannerDataUrl, resolveEventBanner } from "../lib/event-image";

interface DashboardStats {
    total_events: number;
    total_users: number;
    upcoming_events: number;
    active_events: number;
    completed_events: number;
    created_events: number;
    cancelled_events: number;
    total_tickets_sold: number;
    total_revenue: number;
    total_bookings: number;
}

interface EventFilters {
    search: string;
    sortBy: "title" | "created_at" | "start_time";
    sortOrder: "asc" | "desc";
    page: number;
    limit: number;
}

interface EventBookingRow {
    id: string;
    user_email: string;
    first_name: string;
    last_name: string;
    status: string;
    final_amount: number;
    created_at: string;
}

interface CheckinResult {
    valid: boolean;
    already_checked_in?: boolean;
    message: string;
    ticket?: {
        ticket_number?: string;
        ticket_type_name?: string;
        event_title?: string;
        first_name?: string;
        last_name?: string;
        user_email?: string;
        checked_in_at?: string;
    };
}

function LoginForm({ onLoginSuccess }: { onLoginSuccess: () => void }) {
    const [credentials, setCredentials] = useState({
        email: "",
        password: "",
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError("");

        try {
            const response = await api.post("/admin/login", credentials);
            const authData: AuthResponse = response.data;
            saveAuthData(authData);
            onLoginSuccess();
        } catch (err: unknown) {
            const msg = err && typeof err === "object" && "response" in err
                ? (err as any).response?.data?.message ||
                    (err as any).response?.data?.error ||
                    "Login failed"
                : "Login failed";
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex justify-center items-center bg-forest-grid px-4 min-h-screen">
            <div className="w-full max-w-md bg-[#faf8f5] shadow-2xl p-8 border border-[#dfd9cf] rounded-3xl">
                <div className="mb-8 text-center">
                    <div className="flex justify-center items-center bg-[#1b4332] shadow-sm mx-auto mb-4 rounded-2xl w-12 h-12 font-display font-bold text-[#faf8f5] text-2xl">
                        E
                    </div>
                    <span className="font-mono font-semibold text-amber-700 text-[11px] uppercase tracking-widest">
                        Host Command Center
                    </span>
                    <h1 className="mt-1 font-display font-bold text-stone-900 text-3xl">
                        Organizer Sign In
                    </h1>
                </div>

                {error && (
                    <div className="bg-rose-50 mb-5 p-3.5 border border-rose-200 rounded-xl text-rose-800 text-sm">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block mb-1.5 font-mono font-medium text-stone-700 text-xs uppercase tracking-wider">
                            Admin Email
                        </label>
                        <input
                            type="email"
                            required
                            placeholder="admin@everato.org"
                            className="input-field"
                            value={credentials.email}
                            onChange={(e) =>
                                setCredentials((prev) => ({
                                    ...prev,
                                    email: e.target.value,
                                }))}
                        />
                    </div>

                    <div>
                        <label className="block mb-1.5 font-mono font-medium text-stone-700 text-xs uppercase tracking-wider">
                            Password
                        </label>
                        <input
                            type="password"
                            required
                            placeholder="••••••••"
                            className="input-field"
                            value={credentials.password}
                            onChange={(e) =>
                                setCredentials((prev) => ({
                                    ...prev,
                                    password: e.target.value,
                                }))}
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full btn-primary"
                    >
                        {loading ? "Authenticating..." : (
                            <span className="inline-flex items-center justify-center gap-1.5">
                                <span>Enter Console</span>
                                <ArrowRight className="w-4 h-4" />
                            </span>
                        )}
                    </button>
                </form>

                <div className="mt-6 pt-5 border-[#dfd9cf] border-t text-center">
                    <Link
                        to="/"
                        className="font-mono text-stone-500 hover:text-[#1b4332] text-xs transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5 inline mr-1" />
                        Return to Public Box Office
                    </Link>
                </div>
            </div>
        </div>
    );
}

function AdminDashboard() {
    const [activeTab, setActiveTab] = useState<
        | "dashboard"
        | "events"
        | "checkin"
        | "team"
        | "settings"
        | "ai-copilot"
        | "live-pulse"
    >("dashboard");
    const [aiPrompt, setAiPrompt] = useState("");
    const [aiLoading, setAiLoading] = useState(false);
    const [aiReply, setAiReply] = useState("");
    const [aiToolCalls, setAiToolCalls] = useState<
        Array<{ tool: string; args: Record<string, unknown>; output: string }>
    >([]);
    const [pulseEventId, setPulseEventId] = useState("");
    const [pulseQuestions, setPulseQuestions] = useState<
        Array<{
            id: string;
            author_name: string;
            question: string;
            upvotes: number;
            is_answered: boolean;
        }>
    >([]);
    const [pulseBooths, setPulseBooths] = useState<
        Array<{
            id: string;
            name: string;
            points: number;
            qr_token: string;
        }>
    >([]);
    const [copiedHubUrl, setCopiedHubUrl] = useState(false);

    const loadPulseData = async (eventId: string) => {
        if (!eventId) {
            setPulseQuestions([]);
            setPulseBooths([]);
            return;
        }
        try {
            const [qRes, bRes] = await Promise.all([
                pulseAPI.getQuestions(eventId),
                pulseAPI.getBooths(eventId),
            ]);
            setPulseQuestions(qRes.data?.data || []);
            setPulseBooths(bRes.data?.data?.booths || []);
        } catch {
            setPulseQuestions([]);
            setPulseBooths([]);
        }
    };
    const [boothName, setBoothName] = useState("");
    const [boothPoints, setBoothPoints] = useState(25);
    const [boothMsg, setBoothMsg] = useState("");
    const [cameraActive, setCameraActive] = useState(false);
    const [cameraMsg, setCameraMsg] = useState("");
    const gateVideoRef = useRef<HTMLVideoElement | null>(null);
    const gateStreamRef = useRef<MediaStream | null>(null);

    const stopGateCamera = useCallback(() => {
        if (gateStreamRef.current) {
            gateStreamRef.current.getTracks().forEach((t) => t.stop());
            gateStreamRef.current = null;
        }
        setCameraActive(false);
    }, []);

    useEffect(() => {
        return () => stopGateCamera();
    }, [stopGateCamera]);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);

    const [stats, setStats] = useState<DashboardStats>({
        total_events: 0,
        total_users: 0,
        upcoming_events: 0,
        active_events: 0,
        completed_events: 0,
        created_events: 0,
        cancelled_events: 0,
        total_tickets_sold: 0,
        total_revenue: 0,
        total_bookings: 0,
    });
    const [events, setEvents] = useState<Event[]>([]);
    const [allEventsList, setAllEventsList] = useState<Event[]>([]);
    const [totalEventsCount, setTotalEventsCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [eventsLoading, setEventsLoading] = useState(false);
    const [actionMessage, setActionMessage] = useState<string | null>(null);

    const [eventFilters, setEventFilters] = useState<EventFilters>({
        search: "",
        sortBy: "start_time",
        sortOrder: "desc",
        page: 1,
        limit: 10,
    });

    // Check-in & Bookings state
    const [selectedEventId, setSelectedEventId] = useState<string>("");
    const [eventBookings, setEventBookings] = useState<EventBookingRow[]>([]);
    const [attendeeSearch, setAttendeeSearch] = useState("");
    const [checkinStats, setCheckinStats] = useState({
        total_tickets: 0,
        checked_in_count: 0,
    });
    const [bookingsLoading, setBookingsLoading] = useState(false);
    const [ticketCode, setTicketCode] = useState("");
    const [checkinLoading, setCheckinLoading] = useState(false);
    const [checkinResult, setCheckinResult] = useState<CheckinResult | null>(
        null,
    );
    const [recentScans, setRecentScans] = useState<CheckinResult[]>([]);

    // Team / Sub-admins state
    const [admins, setAdmins] = useState<AdminUser[]>([]);
    const [availableRoles, setAvailableRoles] = useState<string[]>([]);
    const [availablePermissions, setAvailablePermissions] = useState<string[]>(
        [],
    );
    const [showNewAdminForm, setShowNewAdminForm] = useState(false);
    const [newAdmin, setNewAdmin] = useState({
        name: "",
        username: "",
        email: "",
        password: "",
        role: "ADMIN",
        permissions: ["MANAGE_EVENTS", "VIEW_BOOKING"] as string[],
    });

    const [serverInfo, setServerInfo] = useState<Record<string, string>>({});
    const currentAdmin = getAdminUser();

    const showToast = (msg: string) => {
        setActionMessage(msg);
        setTimeout(() => setActionMessage(null), 3500);
    };

    const fetchDashboardData = useCallback(async () => {
        try {
            setLoading(true);
            const [statsRes, eventsRes, infoRes] = await Promise.all([
                api.get("/dashboard/stats"),
                eventAPI.getAllEvents(50, 0),
                api.get("/dashboard/info").catch(() => ({ data: {} })),
            ]);

            if (statsRes.data) {
                setStats(statsRes.data);
            }
            const rawEv = eventsRes.data?.data;
            const evList: Event[] = Array.isArray(rawEv)
                ? rawEv
                : rawEv?.events || [];
            setAllEventsList(evList);
            if (evList.length > 0 && !selectedEventId) {
                setSelectedEventId(evList[0].id);
            }
            setServerInfo(infoRes.data || {});
        } catch (err) {
            console.error("Failed to load dashboard data:", err);
        } finally {
            setLoading(false);
        }
    }, [selectedEventId]);

    const fetchAllEvents = useCallback(async () => {
        try {
            setEventsLoading(true);
            const offset = (eventFilters.page - 1) * eventFilters.limit;
            const res = await eventAPI.getAllEventsWithFilters({
                limit: eventFilters.limit,
                offset,
                search: eventFilters.search || undefined,
                sortBy: eventFilters.sortBy,
                sortOrder: eventFilters.sortOrder,
            });
            const raw = res.data?.data;
            const list = Array.isArray(raw) ? raw : raw?.events || [];
            setEvents(list);
            setTotalEventsCount(
                res.data?.pagination?.total_count ?? raw?.total ?? list.length,
            );
        } catch (err) {
            console.error("Failed to fetch events:", err);
        } finally {
            setEventsLoading(false);
        }
    }, [eventFilters]);

    const fetchEventBookings = useCallback(async (eventId: string) => {
        if (!eventId) return;
        try {
            setBookingsLoading(true);
            const res = await bookingAPI.getEventBookings(eventId);
            setEventBookings(res.data?.data?.bookings || []);
            setCheckinStats(
                res.data?.data?.checkin_stats || {
                    total_tickets: 0,
                    checked_in_count: 0,
                },
            );
        } catch (err) {
            console.error("Failed to fetch event bookings:", err);
        } finally {
            setBookingsLoading(false);
        }
    }, []);

    const fetchTeamData = useCallback(async () => {
        try {
            const [adminsRes, rolesRes, permsRes] = await Promise.all([
                adminAPI.getAllAdmins(),
                adminAPI.getAllRoles(),
                adminAPI.getAllPermissions(),
            ]);
            setAdmins(
                adminsRes.data?.data?.admins || adminsRes.data?.admins || [],
            );
            setAvailableRoles(
                rolesRes.data?.data?.roles ||
                    rolesRes.data?.roles || ["ADMIN", "SUPER_ADMIN"],
            );
            setAvailablePermissions(
                permsRes.data?.data?.permissions ||
                    permsRes.data?.permissions || [],
            );
        } catch (err) {
            console.error("Failed to fetch team data:", err);
        }
    }, []);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    useEffect(() => {
        if (activeTab === "events") {
            fetchAllEvents();
        } else if (activeTab === "checkin" && selectedEventId) {
            fetchEventBookings(selectedEventId);
        } else if (activeTab === "team") {
            fetchTeamData();
        }
    }, [
        activeTab,
        fetchAllEvents,
        fetchEventBookings,
        fetchTeamData,
        selectedEventId,
    ]);

    const handleEventAction = async (
        action: "start" | "end" | "delete",
        slug: string,
        title: string,
    ) => {
        if (
            action === "delete" &&
            !confirm(`Delete "${title}"? This action cannot be undone.`)
        ) {
            return;
        }
        try {
            if (action === "start") {
                await eventAPI.startEvent(slug);
                showToast(`"${title}" is now live!`);
            } else if (action === "end") {
                await eventAPI.endEvent(slug);
                showToast(`"${title}" marked as completed.`);
            } else {
                await eventAPI.deleteEvent(slug);
                showToast(`"${title}" deleted.`);
            }
            fetchAllEvents();
            fetchDashboardData();
        } catch (err) {
            console.error("Event action failed:", err);
            alert("Action failed. Check permissions or try again.");
        }
    };

    const submitGateTicket = async (code: string) => {
        const trimmed = code.trim();
        if (!trimmed) return;
        setCheckinLoading(true);
        setCheckinResult(null);

        try {
            const res = await checkinAPI.scan({
                qr_data: trimmed,
                location: "Admin Gate Terminal",
                device_info: "Host Console",
            });
            const data = res.data?.data ?? res.data;
            const [firstName = "", ...restName] = (data.attendee_name || "").split(" ");
            const mapped: CheckinResult = {
                valid: true,
                message: `Admitted${data.certificate_code ? ` • Cert: ${data.certificate_code}` : ""}`,
                ticket: {
                    ticket_number: data.ticket_number,
                    first_name: firstName,
                    last_name: restName.join(" "),
                    user_email: data.attendee_email || "",
                    ticket_type_name: "Verified Pass",
                },
            };
            setCheckinResult(mapped);
            setRecentScans((prev) => [mapped, ...prev].slice(0, 5));
            setTicketCode("");
            if (selectedEventId) {
                fetchEventBookings(selectedEventId);
            }
        } catch (err: any) {
            const status = err.response?.status;
            const errData = err.response?.data;
            const failObj: CheckinResult = {
                valid: false,
                already_checked_in: status === 409,
                message: errData?.message || errData?.error || "Invalid ticket code",
                ticket: errData?.ticket,
            };
            setCheckinResult(failObj);
            setRecentScans((prev) => [failObj, ...prev].slice(0, 5));
        } finally {
            setCheckinLoading(false);
        }
    };

    const handleCheckInSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        await submitGateTicket(ticketCode);
    };

    const startGateCamera = async () => {
        setCameraMsg("");
        if (!navigator.mediaDevices?.getUserMedia) {
            setCameraMsg("Camera API unavailable in this browser. Enter Ticket ID manually below.");
            return;
        }
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: "environment" },
            });
            gateStreamRef.current = stream;
            setCameraActive(true);
            setTimeout(() => {
                if (gateVideoRef.current) {
                    gateVideoRef.current.srcObject = stream;
                    gateVideoRef.current.play().catch(() => {});
                }
            }, 50);

            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d", { willReadFrequently: true });
            const scanFrame = async () => {
                if (!gateStreamRef.current || !gateVideoRef.current || !ctx) return;
                const video = gateVideoRef.current;
                if (video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
                    canvas.width = video.videoWidth;
                    canvas.height = video.videoHeight;
                    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const code = jsQR(imgData.data, imgData.width, imgData.height, {
                        inversionAttempts: "dontInvert",
                    });
                    if (code?.data) {
                        stopGateCamera();
                        setTicketCode(code.data);
                        await submitGateTicket(code.data);
                        return;
                    }
                }
                if (gateStreamRef.current) requestAnimationFrame(scanFrame);
            };
            requestAnimationFrame(scanFrame);
        } catch {
            setCameraMsg("Camera permission denied or no camera found. Use manual Ticket ID below.");
        }
    };

    const exportAttendeesCSV = () => {
        if (eventBookings.length === 0) return;
        const headers = ["Name", "Email", "Status", "Amount", "Booked At"];
        const rows = eventBookings.map((b) => [
            `${b.first_name} ${b.last_name}`,
            b.user_email,
            b.status,
            Number(b.final_amount || 0).toFixed(2),
            b.created_at,
        ]);
        const csv = [headers, ...rows]
            .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
            .join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `attendees-${selectedEventId.slice(0, 8)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleCreateAdmin = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await adminAPI.createAdmin(newAdmin);
            setShowNewAdminForm(false);
            setNewAdmin({
                name: "",
                username: "",
                email: "",
                password: "",
                role: "ADMIN",
                permissions: ["MANAGE_EVENTS", "VIEW_BOOKING"],
            });
            showToast("Sub-admin created successfully!");
            fetchTeamData();
        } catch (err: any) {
            alert(
                err.response?.data?.message ||
                    err.response?.data?.error ||
                    "Failed to create admin",
            );
        }
    };

    const handleDeleteAdmin = async (id: string, name: string) => {
        if (!confirm(`Remove admin "${name}"?`)) return;
        try {
            await adminAPI.deleteAdmin(id);
            showToast(`Removed admin "${name}"`);
            fetchTeamData();
        } catch (err: any) {
            alert(err.response?.data?.message || "Failed to delete admin");
        }
    };

    const handleLogout = () => {
        clearAuthData();
        window.location.reload();
    };

    const formatDate = (d: string) =>
        new Date(d).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });

    const getStatusBadge = (status: string) => {
        switch (status?.toUpperCase()) {
            case "STARTED":
            case "PUBLISHED":
                return "bg-emerald-100 text-emerald-900 border border-emerald-200";
            case "CREATED":
            case "DRAFT":
                return "bg-amber-100 text-amber-900 border border-amber-200";
            case "COMPLETED":
                return "bg-stone-200 text-stone-800 border border-stone-300";
            case "CANCELLED":
                return "bg-rose-100 text-rose-900 border border-rose-200";
            default:
                return "bg-stone-100 text-stone-700";
        }
    };

    const totalPages = Math.max(
        1,
        Math.ceil(totalEventsCount / eventFilters.limit),
    );

    const navItems = [
        { id: "dashboard", label: "Command Center", code: "01" },
        { id: "events", label: "Box Office", code: "02" },
        { id: "checkin", label: "Gate Check-In", code: "03" },
        { id: "team", label: "Team & RBAC", code: "04" },
        { id: "settings", label: "Node Settings", code: "05" },
        { id: "ai-copilot", label: "AI Event Copilot", code: "06" },
        { id: "live-pulse", label: "Live Pulse & Booths", code: "07" },
    ] as const;

    const filteredBookings = eventBookings.filter((b) => {
        if (!attendeeSearch.trim()) return true;
        const q = attendeeSearch.toLowerCase();
        return (
            `${b.first_name} ${b.last_name}`.toLowerCase().includes(q) ||
            b.user_email.toLowerCase().includes(q)
        );
    });

    const chartEvents = allEventsList.slice(0, 6);

    return (
        <div className="flex bg-[#faf8f5] min-h-screen">
            {/* Persistent Dark Forest Sidebar (Desktop) */}
            <aside className="hidden lg:flex flex-col justify-between bg-[#143326] border-[#1f4938] border-r w-72 shrink-0 text-[#faf8f5]">
                <div>
                    <div className="p-6 border-[#1f4938] border-b">
                        <Link to="/" className="flex items-center space-x-3">
                            <div className="flex justify-center items-center bg-[#faf8f5] rounded-xl w-9 h-9 font-display font-bold text-[#143326] text-lg">
                                E
                            </div>
                            <div>
                                <span className="block font-display font-bold text-lg leading-none">
                                    Everato
                                </span>
                                <span className="font-mono text-[10px] text-amber-400 uppercase tracking-widest">
                                    Host Console
                                </span>
                            </div>
                        </Link>
                    </div>

                    <nav className="space-y-1.5 p-4">
                        {navItems.map((item) => {
                            const active = activeTab === item.id;
                            return (
                                <button
                                    key={item.id}
                                    onClick={() => setActiveTab(item.id)}
                                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                                        active
                                            ? "bg-[#1b4332] text-white border border-[#2d6a4f] shadow-sm"
                                            : "text-[#b7c7be] hover:bg-[#1b4332]/50 hover:text-white"
                                    }`}
                                >
                                    <span>{item.label}</span>
                                    <span
                                        className={`font-mono text-[11px] ${
                                            active
                                                ? "text-amber-400"
                                                : "text-[#6f8c7d]"
                                        }`}
                                    >
                                        {item.code}
                                    </span>
                                </button>
                            );
                        })}
                    </nav>
                </div>

                <div className="p-4 border-[#1f4938] border-t">
                    <div className="bg-[#1b4332]/70 mb-3 p-3.5 border border-[#2d6a4f]/50 rounded-xl">
                        <p className="font-semibold text-white text-sm truncate">
                            {currentAdmin?.name || currentAdmin?.username}
                        </p>
                        <p className="font-mono text-[#9cb3a7] text-[11px] truncate">
                            {currentAdmin?.email}
                        </p>
                        <span className="inline-block bg-amber-500/20 mt-2 px-2 py-0.5 rounded font-mono text-[10px] text-amber-300 uppercase">
                            {currentAdmin?.role || "ADMIN"}
                        </span>
                    </div>
                    <div className="flex gap-2">
                        <Link
                            to="/"
                            className="flex-1 bg-[#1b4332] hover:bg-[#245742] py-2 rounded-lg font-mono text-[#d6e2db] text-xs text-center transition-colors"
                        >
                            Public Site
                        </Link>
                        <button
                            onClick={handleLogout}
                            className="flex-1 bg-rose-950/60 hover:bg-rose-900/80 py-2 border border-rose-800/40 rounded-lg font-mono text-rose-200 text-xs transition-colors cursor-pointer"
                        >
                            Sign Out
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main Workspace */}
            <div className="flex flex-col flex-1 min-w-0">
                {/* Top Command Bar */}
                <header className="top-0 z-30 sticky flex justify-between items-center bg-[#faf8f5]/90 backdrop-blur-md px-4 sm:px-8 py-4 border-[#dfd9cf] border-b">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setMobileNavOpen(!mobileNavOpen)}
                            className="lg:hidden p-2 border border-[#dfd9cf] rounded-lg text-stone-700"
                        >
                            ☰
                        </button>
                        <div>
                            <span className="font-mono text-[11px] text-amber-700 uppercase tracking-widest">
                                Operations //{" "}
                                {navItems.find((n) => n.id === activeTab)?.code}
                            </span>
                            <h1 className="font-display font-bold text-stone-900 text-2xl">
                                {navItems.find((n) => n.id === activeTab)
                                    ?.label}
                            </h1>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setActiveTab("checkin")}
                            className="hidden sm:inline-flex text-sm btn-secondary"
                        >
                            Gate Scanner
                        </button>
                        <Link
                            to="/create-event"
                            className="inline-flex items-center gap-1.5 text-sm btn-primary"
                        >
                            <Plus className="w-4 h-4" />
                            <span>New Event</span>
                        </Link>
                    </div>
                </header>

                {/* Mobile Sidebar Drawer */}
                {mobileNavOpen && (
                    <div className="lg:hidden bg-[#143326] p-4 text-white">
                        <div className="flex flex-wrap gap-2">
                            {navItems.map((item) => (
                                <button
                                    key={item.id}
                                    onClick={() => {
                                        setActiveTab(item.id);
                                        setMobileNavOpen(false);
                                    }}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                                        activeTab === item.id
                                            ? "bg-amber-600 text-white"
                                            : "bg-[#1b4332] text-[#d6e2db]"
                                    }`}
                                >
                                    {item.label}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Toast */}
                {actionMessage && (
                    <div className="right-6 bottom-6 z-50 fixed bg-[#143326] shadow-xl px-5 py-3 border border-[#2d6a4f] rounded-xl font-medium text-[#faf8f5] text-sm">
                        {actionMessage}
                    </div>
                )}

                {/* Content */}
                <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
                    {/* 01: COMMAND CENTER OVERVIEW */}
                    {activeTab === "dashboard" && (
                        <div className="space-y-8">
                            {/* KPI Row */}
                            <div className="gap-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
                                <div className="card">
                                    <div className="flex justify-between items-center">
                                        <span className="font-mono text-[11px] text-stone-500 uppercase tracking-wider">
                                            Gross Revenue
                                        </span>
                                        <span className="bg-emerald-100 px-2 py-0.5 rounded font-mono text-[10px] text-emerald-900">
                                            CONFIRMED
                                        </span>
                                    </div>
                                    <p className="mt-3 font-display font-bold text-[#1b4332] text-4xl tabular-nums">
                                        $
                                        {loading
                                            ? "..."
                                            : Number(stats.total_revenue || 0)
                                                .toLocaleString("en-US", {
                                                    minimumFractionDigits: 2,
                                                    maximumFractionDigits: 2,
                                                })}
                                    </p>
                                    <p className="mt-2 font-mono text-stone-400 text-xs">
                                        {stats.total_bookings} settled orders
                                    </p>
                                </div>

                                <div className="card">
                                    <div className="flex justify-between items-center">
                                        <span className="font-mono text-[11px] text-stone-500 uppercase tracking-wider">
                                            Passes Issued
                                        </span>
                                        <span className="bg-amber-100 px-2 py-0.5 rounded font-mono text-[10px] text-amber-900">
                                            QR ACTIVE
                                        </span>
                                    </div>
                                    <p className="mt-3 font-display font-bold text-stone-900 text-4xl tabular-nums">
                                        {loading
                                            ? "..."
                                            : stats.total_tickets_sold}
                                    </p>
                                    <p className="mt-2 font-mono text-stone-400 text-xs">
                                        HMAC-signed digital tickets
                                    </p>
                                </div>

                                <div className="card">
                                    <div className="flex justify-between items-center">
                                        <span className="font-mono text-[11px] text-stone-500 uppercase tracking-wider">
                                            Events Catalog
                                        </span>
                                        <span className="bg-stone-100 px-2 py-0.5 rounded font-mono text-[10px] text-stone-700">
                                            {stats.active_events} LIVE
                                        </span>
                                    </div>
                                    <p className="mt-3 font-display font-bold text-stone-900 text-4xl tabular-nums">
                                        {loading ? "..." : stats.total_events}
                                    </p>
                                    <p className="mt-2 font-mono text-stone-400 text-xs">
                                        {stats.upcoming_events} upcoming •{" "}
                                        {stats.created_events} drafts
                                    </p>
                                </div>

                                <div className="card">
                                    <div className="flex justify-between items-center">
                                        <span className="font-mono text-[11px] text-stone-500 uppercase tracking-wider">
                                            Community
                                        </span>
                                        <span className="bg-stone-100 px-2 py-0.5 rounded font-mono text-[10px] text-stone-700">
                                            USERS
                                        </span>
                                    </div>
                                    <p className="mt-3 font-display font-bold text-stone-900 text-4xl tabular-nums">
                                        {loading ? "..." : stats.total_users}
                                    </p>
                                    <p className="mt-2 font-mono text-stone-400 text-xs">
                                        Registered attendee accounts
                                    </p>
                                </div>
                            </div>

                            {/* Capacity Visualization + Live Feed */}
                            <div className="gap-6 grid grid-cols-1 lg:grid-cols-12">
                                <div className="lg:col-span-7 card">
                                    <div className="flex justify-between items-center mb-6">
                                        <div>
                                            <span className="font-mono text-[11px] text-amber-700 uppercase tracking-widest">
                                                Schedule Overview
                                            </span>
                                            <h2 className="font-display font-bold text-stone-900 text-xl">
                                                Active Event Lineup
                                            </h2>
                                        </div>
                                        <button
                                            onClick={() => setActiveTab("events")}
                                            className="font-mono font-semibold text-[#1b4332] hover:underline text-xs cursor-pointer"
                                        >
                                            Full Box Office
                                        </button>
                                    </div>

                                    {chartEvents.length === 0
                                        ? (
                                            <p className="py-10 text-stone-500 text-sm text-center">
                                                No event data available.
                                            </p>
                                        )
                                        : (
                                            <div className="space-y-3">
                                                {chartEvents.map((ev) => (
                                                    <div
                                                        key={ev.id}
                                                        className="flex justify-between items-center gap-3 bg-[#faf8f5] p-3 border border-[#e7e2da] rounded-xl"
                                                    >
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <img
                                                                src={resolveEventBanner(
                                                                    ev.banner,
                                                                    ev.title,
                                                                )}
                                                                onError={(e) => {
                                                                    e.currentTarget.src =
                                                                        getFallbackBannerDataUrl(
                                                                            ev.title,
                                                                        );
                                                                }}
                                                                alt={ev.title}
                                                                className="rounded-lg w-12 h-9 object-cover border border-[#e7e2da] shrink-0"
                                                            />
                                                            <div className="min-w-0">
                                                                <p className="font-semibold text-stone-900 text-sm truncate">
                                                                    {ev.title}
                                                                </p>
                                                                <p className="text-stone-500 text-xs truncate">
                                                                    {formatDate(ev.start_time)} • {ev.venue_name || ev.location || "Venue TBA"}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <span
                                                            className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-semibold shrink-0 ${getStatusBadge(ev.status)}`}
                                                        >
                                                            {ev.status}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                </div>

                                <div className="flex flex-col justify-between lg:col-span-5 bg-forest-grid p-7 rounded-2xl text-[#faf8f5]">
                                    <div>
                                        <span className="font-mono font-semibold text-amber-400 text-xs uppercase tracking-widest">
                                            Gate Operations
                                        </span>
                                        <h2 className="mt-2 mb-3 font-display font-bold text-2xl">
                                            Ready for Door Check-In?
                                        </h2>
                                        <p className="mb-6 text-[#b7c7be] text-sm leading-relaxed">
                                            Validate attendee passes in real
                                            time using any{" "}
                                            <code className="bg-[#1b4332] px-1.5 py-0.5 rounded font-mono text-amber-300 text-xs">
                                                EVT-XXXXXXXX
                                            </code>{" "}
                                            serial or scanned QR payload.
                                        </p>
                                    </div>
                                    <div className="space-y-3">
                                        <button
                                            onClick={() =>
                                                setActiveTab("checkin")}
                                            className="w-full btn-amber"
                                        >
                                            <span>Launch Gate Scanner</span>
                                            <ArrowRight className="w-4 h-4 inline ml-1" />
                                        </button>
                                        <Link
                                            to="/create-event"
                                            className="inline-flex justify-center items-center gap-1.5 bg-[#1b4332] hover:bg-[#245742] py-3 border border-[#2d6a4f] rounded-xl font-semibold text-white text-sm text-center transition-colors w-full"
                                        >
                                            <Plus className="w-4 h-4" />
                                            <span>Publish New Event</span>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* 02: BOX OFFICE / EVENTS */}
                    {activeTab === "events" && (
                        <div className="space-y-6">
                            <div className="flex sm:flex-row flex-col justify-between gap-4 card">
                                <input
                                    type="text"
                                    placeholder="Search events by title or slug..."
                                    className="sm:max-w-sm input-field"
                                    value={eventFilters.search}
                                    onChange={(e) =>
                                        setEventFilters((prev) => ({
                                            ...prev,
                                            search: e.target.value,
                                            page: 1,
                                        }))}
                                />
                                <div className="flex gap-3">
                                    <select
                                        className="input-field"
                                        value={eventFilters.sortBy}
                                        onChange={(e) =>
                                            setEventFilters((prev) => ({
                                                ...prev,
                                                sortBy: e.target.value as any,
                                            }))}
                                    >
                                        <option value="start_time">
                                            Event Date
                                        </option>
                                        <option value="created_at">
                                            Created Date
                                        </option>
                                        <option value="title">Title</option>
                                    </select>
                                    <select
                                        className="input-field"
                                        value={eventFilters.sortOrder}
                                        onChange={(e) =>
                                            setEventFilters((prev) => ({
                                                ...prev,
                                                sortOrder: e.target
                                                    .value as any,
                                            }))}
                                    >
                                        <option value="desc">Newest</option>
                                        <option value="asc">Oldest</option>
                                    </select>
                                </div>
                            </div>

                            <div className="overflow-x-auto card p-0">
                                {eventsLoading
                                    ? (
                                        <div className="p-12 text-stone-500 text-center">
                                            Loading box office inventory...
                                        </div>
                                    )
                                    : events.length === 0
                                    ? (
                                        <div className="p-12 text-stone-500 text-center">
                                            No events found.
                                        </div>
                                    )
                                    : (
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="bg-[#f3efea] border-[#dfd9cf] border-b font-mono text-[11px] text-stone-600 uppercase tracking-wider">
                                                    <th className="px-6 py-4">
                                                        Event
                                                    </th>
                                                    <th className="px-6 py-4">
                                                        Schedule
                                                    </th>
                                                    <th className="px-6 py-4">
                                                        Venue
                                                    </th>
                                                    <th className="px-6 py-4">
                                                        Status
                                                    </th>
                                                    <th className="px-6 py-4 text-right">
                                                        Controls
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[#efeae2] text-sm">
                                                {events.map((ev) => (
                                                    <tr
                                                        key={ev.id}
                                                        className="hover:bg-[#faf8f5] transition-colors"
                                                    >
                                                        <td className="px-6 py-4">
                                                            <div className="flex items-center gap-3">
                                                                <img
                                                                    src={resolveEventBanner(
                                                                        ev.banner,
                                                                        ev.title,
                                                                    )}
                                                                    onError={(e) => {
                                                                        e.currentTarget.src =
                                                                            getFallbackBannerDataUrl(
                                                                                ev.title,
                                                                            );
                                                                    }}
                                                                    alt={ev.title}
                                                                    className="rounded-lg w-12 h-9 object-cover border border-[#e7e2da] shrink-0"
                                                                />
                                                                <div>
                                                                    <Link
                                                                        to={`/events/${ev.slug}`}
                                                                        className="font-display font-bold text-stone-900 hover:text-[#1b4332] text-base"
                                                                    >
                                                                        {ev.title}
                                                                    </Link>
                                                                    <p className="font-mono text-stone-400 text-xs">
                                                                        /{ev.slug}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-6 py-4 text-stone-600 text-xs">
                                                            {formatDate(
                                                                ev.start_time,
                                                            )}
                                                        </td>
                                                        <td className="px-6 py-4 text-stone-700 text-xs">
                                                            {ev.venue_name ||
                                                                ev.location ||
                                                                "TBA"}
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <span
                                                                className={`px-2.5 py-1 rounded-full font-mono text-[11px] font-semibold ${
                                                                    getStatusBadge(
                                                                        ev.status,
                                                                    )
                                                                }`}
                                                            >
                                                                {ev.status}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4 text-right">
                                                            <div className="flex justify-end gap-2">
                                                                {ev.status ===
                                                                        "CREATED" && (
                                                                    <button
                                                                        onClick={() =>
                                                                            handleEventAction(
                                                                                "start",
                                                                                ev.slug,
                                                                                ev.title,
                                                                            )}
                                                                        className="bg-emerald-100 hover:bg-emerald-200 px-2.5 py-1 rounded-lg font-mono font-semibold text-emerald-900 text-xs cursor-pointer"
                                                                    >
                                                                        Publish
                                                                    </button>
                                                                )}
                                                                {ev.status ===
                                                                        "STARTED" && (
                                                                    <button
                                                                        onClick={() =>
                                                                            handleEventAction(
                                                                                "end",
                                                                                ev.slug,
                                                                                ev.title,
                                                                            )}
                                                                        className="bg-amber-100 hover:bg-amber-200 px-2.5 py-1 rounded-lg font-mono font-semibold text-amber-900 text-xs cursor-pointer"
                                                                    >
                                                                        End
                                                                    </button>
                                                                )}
                                                                <button
                                                                    onClick={() => {
                                                                        setSelectedEventId(
                                                                            ev.id,
                                                                        );
                                                                        setActiveTab(
                                                                            "checkin",
                                                                        );
                                                                    }}
                                                                    className="bg-[#f3efea] hover:bg-[#e7e2da] px-2.5 py-1 rounded-lg font-mono font-semibold text-stone-800 text-xs cursor-pointer"
                                                                >
                                                                    Roster
                                                                </button>
                                                                <Link
                                                                    to={`/edit-event/${ev.slug}`}
                                                                    className="bg-stone-100 hover:bg-stone-200 px-2.5 py-1 rounded-lg font-mono font-semibold text-stone-700 text-xs"
                                                                >
                                                                    Edit
                                                                </Link>
                                                                <button
                                                                    onClick={() =>
                                                                        handleEventAction(
                                                                            "delete",
                                                                            ev.slug,
                                                                            ev.title,
                                                                        )}
                                                                    className="bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-lg font-mono font-semibold text-rose-800 text-xs cursor-pointer"
                                                                >
                                                                    Delete
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                            </div>

                            {totalPages > 1 && (
                                <div className="flex justify-between items-center">
                                    <span className="font-mono text-stone-500 text-xs">
                                        PAGE {eventFilters.page} OF {totalPages}
                                    </span>
                                    <div className="flex gap-2">
                                        <button
                                            disabled={eventFilters.page <= 1}
                                            onClick={() =>
                                                setEventFilters((p) => ({
                                                    ...p,
                                                    page: p.page - 1,
                                                }))}
                                            className="px-4 py-2 text-xs btn-secondary"
                                        >
                                            <ArrowLeft className="w-3.5 h-3.5 inline mr-1" />
                                            Prev
                                        </button>
                                        <button
                                            disabled={eventFilters.page >=
                                                totalPages}
                                            onClick={() =>
                                                setEventFilters((p) => ({
                                                    ...p,
                                                    page: p.page + 1,
                                                }))}
                                            className="px-4 py-2 text-xs btn-secondary"
                                        >
                                            Next
                                            <ArrowRight className="w-3.5 h-3.5 inline ml-1" />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* 03: GATE CHECK-IN & ATTENDEES */}
                    {activeTab === "checkin" && (
                        <div className="gap-8 grid grid-cols-1 lg:grid-cols-12">
                            {/* Left 5 Cols: Dark Gate Scanner Terminal */}
                            <div className="space-y-6 lg:col-span-5">
                                <div className="bg-forest-grid p-6 border border-[#2d6a4f] rounded-2xl text-[#faf8f5]">
                                    <div className="flex justify-between items-center mb-3">
                                        <span className="font-mono font-semibold text-amber-400 text-xs uppercase tracking-widest">
                                            Gate Terminal // Live
                                        </span>
                                        <span className="bg-emerald-500/20 px-2 py-0.5 rounded font-mono text-[10px] text-emerald-300">
                                            READY
                                        </span>
                                    </div>
                                    <h2 className="mb-2 font-display font-bold text-2xl">
                                        Scan or Verify Pass
                                    </h2>
                                    <p className="mb-5 text-[#b7c7be] text-xs">
                                        Enter an{" "}
                                        <code className="font-mono text-amber-300">
                                            EVT-...
                                        </code>{" "}
                                        serial or full QR payload to admit an
                                        attendee.
                                    </p>

                                    <div className="mb-4 flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={cameraActive ? stopGateCamera : startGateCamera}
                                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                                cameraActive
                                                    ? "bg-rose-600 text-white"
                                                    : "bg-amber-400 text-stone-900 hover:bg-amber-300"
                                            }`}
                                        >
                                            <Camera className="w-3.5 h-3.5" />
                                            <span>{cameraActive ? "Stop Camera" : "Start Camera QR Scanner"}</span>
                                        </button>
                                    </div>

                                    {cameraActive && (
                                        <div className="mb-4 rounded-xl overflow-hidden border border-[#2d6a4f] bg-black p-2">
                                            <video ref={gateVideoRef} className="w-full rounded-lg" muted playsInline />
                                        </div>
                                    )}
                                    {cameraMsg && (
                                        <p className="mb-3 text-xs text-amber-300">{cameraMsg}</p>
                                    )}

                                    <form
                                        onSubmit={handleCheckInSubmit}
                                        className="space-y-3"
                                    >
                                        <input
                                            type="text"
                                            placeholder="Manual Ticket # (EVT-...) or QR Payload"
                                            className="bg-[#0e261c] px-4 py-3 border border-[#2d6a4f] rounded-xl focus:outline-none focus:border-amber-400 w-full font-mono text-white placeholder-[#6f8c7d] text-sm"
                                            value={ticketCode}
                                            onChange={(e) =>
                                                setTicketCode(e.target.value)}
                                        />
                                        <button
                                            type="submit"
                                            disabled={checkinLoading}
                                            className="w-full btn-amber"
                                        >
                                            {checkinLoading
                                                ? "Verifying..."
                                                : (
                                                    <span className="inline-flex items-center gap-1.5">
                                                        <span>Validate and Admit</span>
                                                        <ArrowRight className="w-4 h-4" />
                                                    </span>
                                                )}
                                        </button>
                                    </form>

                                    {checkinResult && (
                                        <div
                                            className={`mt-5 p-4 rounded-xl border text-sm ${
                                                checkinResult.valid
                                                    ? "bg-emerald-950/80 border-emerald-500 text-emerald-100"
                                                    : checkinResult
                                                            .already_checked_in
                                                    ? "bg-amber-950/80 border-amber-500 text-amber-100"
                                                    : "bg-rose-950/80 border-rose-500 text-rose-100"
                                            }`}
                                        >
                                            <p className="font-display font-bold text-base">
                                                {checkinResult.valid
                                                    ? (
                                                        <span className="inline-flex items-center gap-1.5">
                                                            <CheckCircle2 className="w-4 h-4" />
                                                            <span>ADMITTED</span>
                                                        </span>
                                                    )
                                                    : checkinResult
                                                            .already_checked_in
                                                    ? (
                                                        <span className="inline-flex items-center gap-1.5">
                                                            <AlertTriangle className="w-4 h-4" />
                                                            <span>ALREADY CHECKED IN</span>
                                                        </span>
                                                    )
                                                    : (
                                                        <span className="inline-flex items-center gap-1.5">
                                                            <XCircle className="w-4 h-4" />
                                                            <span>INVALID PASS</span>
                                                        </span>
                                                    )}
                                            </p>
                                            <p className="mt-1 text-xs opacity-90">
                                                {checkinResult.message}
                                            </p>
                                            {checkinResult.ticket && (
                                                <div className="space-y-1 mt-3 pt-2 border-white/15 border-t font-mono text-xs">
                                                    <p>
                                                        {checkinResult.ticket
                                                            .first_name}{" "}
                                                        {checkinResult.ticket
                                                            .last_name} (
                                                        {checkinResult.ticket
                                                            .user_email})
                                                    </p>
                                                    <p>
                                                        {checkinResult.ticket
                                                            .ticket_number}{" "}
                                                        •{" "}
                                                        {checkinResult.ticket
                                                            .ticket_type_name}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {recentScans.length > 0 && (
                                    <div className="card">
                                        <h3 className="mb-3 font-mono font-semibold text-stone-500 text-xs uppercase tracking-wider">
                                            Recent Gate Activity
                                        </h3>
                                        <div className="space-y-2">
                                            {recentScans.map((s, idx) => (
                                                <div
                                                    key={idx}
                                                    className="flex justify-between items-center bg-[#faf8f5] px-3 py-2 border border-[#e7e2da] rounded-lg text-xs"
                                                >
                                                    <span className="font-mono font-semibold text-stone-800">
                                                        {s.ticket
                                                            ?.ticket_number ||
                                                            "UNKNOWN"}
                                                    </span>
                                                    <span
                                                        className={s.valid
                                                            ? "text-emerald-700 font-semibold"
                                                            : "text-amber-700 font-semibold"}
                                                    >
                                                        {s.valid
                                                            ? "ADMITTED"
                                                            : "FLAGGED"}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Right 7 Cols: Event Roster */}
                            <div className="lg:col-span-7 card">
                                <div className="flex sm:flex-row flex-col justify-between sm:items-center gap-4 mb-5">
                                    <div>
                                        <h2 className="font-display font-bold text-stone-900 text-xl">
                                            Attendee Roster
                                        </h2>
                                        <p className="font-mono text-stone-500 text-xs">
                                            Checked in:{" "}
                                            <strong className="text-[#1b4332]">
                                                {checkinStats.checked_in_count}
                                            </strong>{" "}
                                            / {checkinStats.total_tickets}{" "}
                                            tickets
                                        </p>
                                    </div>
                                    <div className="flex gap-2">
                                        <select
                                            className="max-w-[210px] text-sm input-field"
                                            value={selectedEventId}
                                            onChange={(e) =>
                                                setSelectedEventId(
                                                    e.target.value,
                                                )}
                                        >
                                            {allEventsList.map((ev) => (
                                                <option
                                                    key={ev.id}
                                                    value={ev.id}
                                                >
                                                    {ev.title}
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            onClick={exportAttendeesCSV}
                                            disabled={eventBookings.length ===
                                                0}
                                            className="px-3 py-2 text-xs btn-secondary shrink-0"
                                        >
                                            Export CSV
                                        </button>
                                    </div>
                                </div>

                                <input
                                    type="text"
                                    placeholder="Filter attendees by name or email..."
                                    className="mb-4 text-sm input-field"
                                    value={attendeeSearch}
                                    onChange={(e) =>
                                        setAttendeeSearch(e.target.value)}
                                />

                                {bookingsLoading
                                    ? (
                                        <div className="py-12 text-stone-500 text-center">
                                            Loading roster...
                                        </div>
                                    )
                                    : filteredBookings.length === 0
                                    ? (
                                        <div className="py-12 text-stone-500 text-sm text-center">
                                            No bookings found for this event.
                                        </div>
                                    )
                                    : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="border-[#dfd9cf] border-b font-mono text-[11px] text-stone-500 uppercase">
                                                        <th className="py-3">
                                                            Attendee
                                                        </th>
                                                        <th className="py-3">
                                                            Status
                                                        </th>
                                                        <th className="py-3">
                                                            Paid
                                                        </th>
                                                        <th className="py-3">
                                                            Booked
                                                        </th>
                                                        <th className="py-3 text-right">
                                                            Desk Action
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-[#efeae2] text-sm">
                                                    {filteredBookings.map(
                                                        (b) => (
                                                            <tr key={b.id}>
                                                                <td className="py-3">
                                                                    <p className="font-semibold text-stone-900">
                                                                        {b
                                                                            .first_name}{" "}
                                                                        {b
                                                                            .last_name}
                                                                    </p>
                                                                    <p className="font-mono text-stone-400 text-xs">
                                                                        {b
                                                                            .user_email}
                                                                    </p>
                                                                </td>
                                                                <td className="py-3">
                                                                    <span
                                                                        className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold ${
                                                                            b.status ===
                                                                                    "CONFIRMED"
                                                                                ? "bg-emerald-100 text-emerald-900"
                                                                                : b.status ===
                                                                                        "CANCELLED"
                                                                                ? "bg-rose-100 text-rose-900"
                                                                                : "bg-amber-100 text-amber-900"
                                                                        }`}
                                                                    >
                                                                        {b
                                                                            .status}
                                                                    </span>
                                                                </td>
                                                                <td className="py-3 font-mono font-semibold text-stone-800 tabular-nums">
                                                                    $
                                                                    {Number(
                                                                        b
                                                                            .final_amount ||
                                                                            0,
                                                                    ).toFixed(
                                                                        2,
                                                                    )}
                                                                </td>
                                                                <td className="py-3 text-stone-500 text-xs">
                                                                    {formatDate(
                                                                        b
                                                                            .created_at,
                                                                    )}
                                                                </td>
                                                                <td className="py-3 text-right">
                                                                    {(b.status ===
                                                                        "PENDING" ||
                                                                        b.status ===
                                                                            "PENDING_PAYMENT") ? (
                                                                        <button
                                                                            type="button"
                                                                            onClick={async () => {
                                                                                try {
                                                                                    const res =
                                                                                        await bookingAPI.adminConfirmBooking(
                                                                                            b.id,
                                                                                        );
                                                                                    const count =
                                                                                        res.data?.data?.tickets?.length ||
                                                                                        1;
                                                                                    showToast(
                                                                                        `Verified payment and issued ${count} QR pass(es) for ${b.first_name} ${b.last_name}.`,
                                                                                    );
                                                                                    fetchEventBookings(
                                                                                        selectedEventId,
                                                                                    );
                                                                                } catch {
                                                                                    showToast(
                                                                                        "Failed to verify booking.",
                                                                                    );
                                                                                }
                                                                            }}
                                                                            className="bg-[#1b4332] hover:bg-[#143326] px-3 py-1.5 rounded-lg font-semibold text-white text-xs transition cursor-pointer"
                                                                        >
                                                                            Verify &amp; Issue Pass
                                                                        </button>
                                                                    ) : (
                                                                        <span className="font-mono text-stone-400 text-xs">
                                                                            {b.status === "CONFIRMED"
                                                                                ? "Pass Issued"
                                                                                : "Closed"}
                                                                        </span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        ),
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                            </div>
                        </div>
                    )}

                    {/* 04: TEAM & RBAC */}
                    {activeTab === "team" && (
                        <div className="space-y-6">
                            <div className="flex justify-between items-center">
                                <div>
                                    <h2 className="font-display font-bold text-stone-900 text-2xl">
                                        Organizers &amp; Sub-Admins
                                    </h2>
                                    <p className="text-stone-500 text-sm">
                                        Role-based access control for event
                                        staff and door managers.
                                    </p>
                                </div>
                                <button
                                    onClick={() =>
                                        setShowNewAdminForm(!showNewAdminForm)}
                                    className="btn-primary"
                                >
                                    {showNewAdminForm
                                        ? "Cancel"
                                        : (
                                            <span className="inline-flex items-center gap-1.5">
                                                <Plus className="w-4 h-4" />
                                                <span>Add Team Member</span>
                                            </span>
                                        )}
                                </button>
                            </div>

                            {showNewAdminForm && (
                                <form
                                    onSubmit={handleCreateAdmin}
                                    className="space-y-4 card"
                                >
                                    <h3 className="font-display font-bold text-stone-900 text-lg">
                                        Create Sub-Admin Account
                                    </h3>
                                    <div className="gap-4 grid grid-cols-1 sm:grid-cols-2">
                                        <input
                                            type="text"
                                            required
                                            placeholder="Full Name"
                                            className="input-field"
                                            value={newAdmin.name}
                                            onChange={(e) =>
                                                setNewAdmin((p) => ({
                                                    ...p,
                                                    name: e.target.value,
                                                }))}
                                        />
                                        <input
                                            type="text"
                                            required
                                            placeholder="Username"
                                            className="input-field"
                                            value={newAdmin.username}
                                            onChange={(e) =>
                                                setNewAdmin((p) => ({
                                                    ...p,
                                                    username: e.target.value,
                                                }))}
                                        />
                                        <input
                                            type="email"
                                            required
                                            placeholder="Email"
                                            className="input-field"
                                            value={newAdmin.email}
                                            onChange={(e) =>
                                                setNewAdmin((p) => ({
                                                    ...p,
                                                    email: e.target.value,
                                                }))}
                                        />
                                        <input
                                            type="password"
                                            required
                                            placeholder="Password (min 8 chars)"
                                            className="input-field"
                                            value={newAdmin.password}
                                            onChange={(e) =>
                                                setNewAdmin((p) => ({
                                                    ...p,
                                                    password: e.target.value,
                                                }))}
                                        />
                                        <select
                                            className="input-field"
                                            value={newAdmin.role}
                                            onChange={(e) =>
                                                setNewAdmin((p) => ({
                                                    ...p,
                                                    role: e.target.value,
                                                }))}
                                        >
                                            {availableRoles.map((r) => (
                                                <option key={r} value={r}>
                                                    {r}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    {availablePermissions.length > 0 && (
                                        <div>
                                            <p className="mb-2 font-mono font-medium text-stone-600 text-xs uppercase">
                                                Permissions
                                            </p>
                                            <div className="flex flex-wrap gap-2">
                                                {availablePermissions.map(
                                                    (perm) => (
                                                        <label
                                                            key={perm}
                                                            className="flex items-center gap-1.5 bg-[#faf8f5] px-3 py-1.5 border border-[#dfd9cf] rounded-lg font-mono text-xs cursor-pointer"
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={newAdmin
                                                                    .permissions
                                                                    .includes(
                                                                        perm,
                                                                    )}
                                                                onChange={(
                                                                    e,
                                                                ) => {
                                                                    setNewAdmin(
                                                                        (p) => ({
                                                                            ...p,
                                                                            permissions:
                                                                                e
                                                                                    .target
                                                                                    .checked
                                                                                    ? [
                                                                                        ...p
                                                                                            .permissions,
                                                                                        perm,
                                                                                    ]
                                                                                    : p
                                                                                        .permissions
                                                                                        .filter(
                                                                                            (
                                                                                                x,
                                                                                            ) =>
                                                                                                x !==
                                                                                                    perm,
                                                                                        ),
                                                                        }),
                                                                    );
                                                                }}
                                                            />
                                                            <span>{perm}</span>
                                                        </label>
                                                    ),
                                                )}
                                            </div>
                                        </div>
                                    )}
                                    <button
                                        type="submit"
                                        className="btn-primary"
                                    >
                                        Create Admin
                                    </button>
                                </form>
                            )}

                            <div className="gap-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                                {admins.map((adm) => (
                                    <div key={adm.id} className="card">
                                        <div className="flex justify-between items-start mb-3">
                                            <div>
                                                <h3 className="font-display font-bold text-stone-900 text-lg">
                                                    {adm.name || adm.username}
                                                </h3>
                                                <p className="font-mono text-stone-500 text-xs">
                                                    {adm.email}
                                                </p>
                                            </div>
                                            <span className="bg-emerald-100 px-2.5 py-1 rounded-full font-mono font-semibold text-emerald-900 text-[10px]">
                                                {adm.role}
                                            </span>
                                        </div>
                                        <div className="flex flex-wrap gap-1.5 mb-4">
                                            {(adm.permissions || []).slice(
                                                0,
                                                4,
                                            ).map((p) => (
                                                <span
                                                    key={p}
                                                    className="bg-[#f3efea] px-2 py-0.5 rounded font-mono text-[10px] text-stone-700"
                                                >
                                                    {p}
                                                </span>
                                            ))}
                                        </div>
                                        {adm.id !== currentAdmin?.id && (
                                            <button
                                                onClick={() =>
                                                    handleDeleteAdmin(
                                                        adm.id,
                                                        adm.name ||
                                                            adm.username,
                                                    )}
                                                className="font-mono font-semibold text-rose-700 hover:text-rose-900 text-xs cursor-pointer"
                                            >
                                                Remove Access
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 05: NODE SETTINGS */}
                    {activeTab === "settings" && (
                        <div className="gap-6 grid grid-cols-1 md:grid-cols-2">
                            <div className="card">
                                <h2 className="mb-4 font-display font-bold text-stone-900 text-xl">
                                    Self-Hosted Node
                                </h2>
                                <div className="space-y-3 text-sm">
                                    <div className="flex justify-between py-2.5 border-[#efeae2] border-b">
                                        <span className="text-stone-500">
                                            Organization
                                        </span>
                                        <span className="font-semibold text-stone-900">
                                            {serverInfo.org_name || "Everato"}
                                        </span>
                                    </div>
                                    <div className="flex justify-between py-2.5 border-[#efeae2] border-b">
                                        <span className="text-stone-500">
                                            Binary Version
                                        </span>
                                        <span className="font-mono text-stone-900">
                                            {serverInfo.version || "1.0.0"}
                                        </span>
                                    </div>
                                    <div className="flex justify-between py-2.5">
                                        <span className="text-stone-500">
                                            API Prefix
                                        </span>
                                        <span className="font-mono text-stone-900">
                                            {serverInfo.api || "/api/v1"}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="card">
                                <h2 className="mb-4 font-display font-bold text-stone-900 text-xl">
                                    Active Session
                                </h2>
                                <div className="space-y-3 text-sm">
                                    <div className="flex justify-between py-2.5 border-[#efeae2] border-b">
                                        <span className="text-stone-500">
                                            Operator
                                        </span>
                                        <span className="font-semibold text-stone-900">
                                            {currentAdmin?.name}
                                        </span>
                                    </div>
                                    <div className="flex justify-between py-2.5 border-[#efeae2] border-b">
                                        <span className="text-stone-500">
                                            Email
                                        </span>
                                        <span className="font-mono text-stone-900">
                                            {currentAdmin?.email}
                                        </span>
                                    </div>
                                    <div className="flex justify-between py-2.5">
                                        <span className="text-stone-500">
                                            Role
                                        </span>
                                        <span className="font-mono font-semibold text-[#1b4332]">
                                            {currentAdmin?.role}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === "ai-copilot" && (
                        <div className="space-y-6">
                            <div className="card">
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                                    <div>
                                        <span className="inline-block bg-indigo-100 text-indigo-800 text-xs font-semibold px-2.5 py-0.5 rounded-full mb-1">
                                            LangChain + Gemini Flash
                                        </span>
                                        <h2 className="font-display font-bold text-stone-900 text-xl">
                                            AI Event Copilot (One-Prompt Event Builder & Ops)
                                        </h2>
                                    </div>
                                    <Link
                                        to="/ai-copilot"
                                        className="text-xs font-semibold text-indigo-700 hover:underline"
                                    >
                                        <span className="inline-flex items-center gap-1">
                                            <span>Open Fullscreen Copilot</span>
                                            <ArrowRight className="w-3.5 h-3.5" />
                                        </span>
                                    </Link>
                                </div>
                                <form
                                    onSubmit={async (e) => {
                                        e.preventDefault();
                                        if (!aiPrompt.trim()) return;
                                        setAiLoading(true);
                                        setAiReply("");
                                        setAiToolCalls([]);
                                        try {
                                            await aiCopilotAPI.stream(
                                                "copilot",
                                                aiPrompt,
                                                {
                                                    onStatus: (msg) => {
                                                        if (!aiReply) setAiReply(msg);
                                                    },
                                                    onToolCall: (tc) =>
                                                        setAiToolCalls((prev) => [...prev, tc]),
                                                    onToken: (text) =>
                                                        setAiReply((prev) =>
                                                            prev.startsWith("Thinking") ||
                                                            prev.startsWith("Running tool")
                                                                ? text
                                                                : prev + text,
                                                        ),
                                                    onError: (errMsg) => setAiReply(errMsg),
                                                },
                                                currentAdmin?.id || "",
                                            );
                                            fetchDashboardData();
                                        } catch (err) {
                                            setAiReply(err instanceof Error ? err.message : "AI service error");
                                        } finally {
                                            setAiLoading(false);
                                        }
                                    }}
                                    className="space-y-3"
                                >
                                    <textarea
                                        rows={3}
                                        value={aiPrompt}
                                        onChange={(e) => setAiPrompt(e.target.value)}
                                        placeholder="e.g. Create a 2-day National AI Hackathon for 200 students in Bengaluru with Free Student and ₹499 Pro tickets"
                                        className="w-full rounded-xl border border-stone-300 p-3 text-sm"
                                    />
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setAiPrompt(
                                                    "Create a 2-day AI & Robotics Summit 2026 for 250 attendees in Bengaluru with Free Student (150) and Pro Pass 499 (100) tickets"
                                                )
                                            }
                                            className="text-xs bg-stone-100 hover:bg-stone-200 px-3 py-1.5 rounded-lg text-stone-700"
                                        >
                                            Fill Sample Event Prompt
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={aiLoading || !aiPrompt.trim()}
                                            className="bg-[#1b4332] hover:bg-[#143326] text-white px-5 py-2 rounded-xl text-sm font-semibold disabled:opacity-50"
                                        >
                                            {aiLoading ? "Gemini Thinking & Calling API..." : "Run AI Copilot"}
                                        </button>
                                    </div>
                                </form>
                                {aiReply && (
                                    <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                                        <MarkdownText content={aiReply} />
                                    </div>
                                )}
                                {aiToolCalls.length > 0 && (
                                    <div className="mt-4 space-y-2">
                                        <p className="text-xs font-semibold text-stone-600">
                                            Tools Executed ({aiToolCalls.length}):
                                        </p>
                                        {aiToolCalls.map((tc, i) => (
                                            <div key={i} className="rounded-lg bg-stone-900 text-stone-100 p-3 text-xs font-mono overflow-auto max-h-40">
                                                <div className="text-amber-300">{tc.tool}({JSON.stringify(tc.args)})</div>
                                                <div className="mt-1 opacity-80">{tc.output}</div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {activeTab === "live-pulse" && (() => {
                        const selectedPulseEvent = allEventsList.find((e) => e.id === pulseEventId);
                        const liveHubPath = selectedPulseEvent ? `/events/${selectedPulseEvent.slug}/live` : "";
                        const liveHubFullUrl = selectedPulseEvent
                            ? `${window.location.origin}/www/events/${selectedPulseEvent.slug}/live`
                            : "";
                        const unansweredCount = pulseQuestions.filter((q) => !q.is_answered).length;

                        return (
                            <div className="space-y-6">
                                {/* Event Selector & Quick Links */}
                                <div className="card space-y-5">
                                    <div className="flex flex-wrap justify-between items-start gap-4">
                                        <div>
                                            <h2 className="font-display font-bold text-stone-900 text-xl">
                                                Live Hub, Booths &amp; Certificates
                                            </h2>
                                            <p className="mt-1 text-stone-500 text-sm">
                                                Manage live Q&amp;A, sponsor booth passports, and attendee certificate verification.
                                            </p>
                                        </div>
                                        <Link
                                            to="/verify"
                                            className="inline-flex items-center gap-2 px-4 py-2 text-xs btn-secondary"
                                        >
                                            <ShieldCheck className="w-4 h-4 text-[#1b4332]" />
                                            <span>Certificate Verifier</span>
                                        </Link>
                                    </div>

                                    <div className="flex flex-col lg:flex-row lg:items-end gap-3 pt-4 border-[#e7e2da] border-t">
                                        <div className="flex-1 min-w-0">
                                            <label className="block mb-1.5 font-mono font-semibold text-[11px] text-stone-500 uppercase tracking-wider">
                                                Target Event
                                            </label>
                                            <select
                                                value={pulseEventId}
                                                onChange={(e) => {
                                                    const id = e.target.value;
                                                    setPulseEventId(id);
                                                    setBoothMsg("");
                                                    loadPulseData(id);
                                                }}
                                                className="bg-white px-3.5 py-2.5 border border-[#e7e2da] rounded-xl focus:outline-none focus:border-[#1b4332] w-full text-stone-900 text-sm"
                                            >
                                                <option value="">Select an event to manage...</option>
                                                {allEventsList.map((ev) => (
                                                    <option key={ev.id} value={ev.id}>
                                                        {ev.title}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        {selectedPulseEvent && (
                                            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(liveHubFullUrl);
                                                        setCopiedHubUrl(true);
                                                        setTimeout(() => setCopiedHubUrl(false), 2000);
                                                    }}
                                                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs btn-secondary cursor-pointer"
                                                >
                                                    <Copy className="w-3.5 h-3.5" />
                                                    <span>{copiedHubUrl ? "Copied Hub URL" : "Copy Hub URL"}</span>
                                                </button>
                                                <Link
                                                    to={liveHubPath}
                                                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs btn-primary"
                                                >
                                                    <span>Open Live Hub</span>
                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                </Link>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {pulseEventId && (
                                    <div className="gap-6 grid lg:grid-cols-2">
                                        {/* Booth Passport Management */}
                                        <div className="card space-y-4">
                                            <div>
                                                <h3 className="font-display font-bold text-stone-900 text-lg">
                                                    Sponsor &amp; Activity Booths
                                                </h3>
                                                <p className="mt-0.5 text-stone-500 text-xs">
                                                    Create check-in booths so attendees can collect passport points.
                                                </p>
                                            </div>

                                            <form
                                                onSubmit={async (e) => {
                                                    e.preventDefault();
                                                    if (!boothName.trim()) return;
                                                    try {
                                                        const res = await pulseAPI.createBooth(
                                                            pulseEventId,
                                                            boothName.trim(),
                                                            "Sponsor / Activity Booth",
                                                            boothPoints
                                                        );
                                                        setBoothMsg(
                                                            `Created "${boothName.trim()}" • QR Token: ${res.data?.data?.qr_token}`
                                                        );
                                                        setBoothName("");
                                                        loadPulseData(pulseEventId);
                                                    } catch {
                                                        setBoothMsg("Failed to create booth.");
                                                    }
                                                }}
                                                className="flex flex-col sm:flex-row sm:items-end gap-2.5"
                                            >
                                                <div className="flex-1 min-w-0">
                                                    <label className="block mb-1 font-mono text-[11px] text-stone-500 uppercase tracking-wider">
                                                        Booth Name
                                                    </label>
                                                    <input
                                                        value={boothName}
                                                        onChange={(e) => setBoothName(e.target.value)}
                                                        placeholder="e.g. AI Robotics Stall"
                                                        className="bg-white px-3.5 py-2 border border-[#e7e2da] rounded-xl focus:outline-none focus:border-[#1b4332] w-full text-sm"
                                                    />
                                                </div>
                                                <div className="w-full sm:w-24">
                                                    <label className="block mb-1 font-mono text-[11px] text-stone-500 uppercase tracking-wider">
                                                        Points
                                                    </label>
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        value={boothPoints}
                                                        onChange={(e) => setBoothPoints(Number(e.target.value))}
                                                        className="bg-white px-3 py-2 border border-[#e7e2da] rounded-xl focus:outline-none focus:border-[#1b4332] w-full text-sm"
                                                    />
                                                </div>
                                                <button
                                                    type="submit"
                                                    className="inline-flex justify-center items-center gap-1.5 px-4 py-2 text-xs btn-primary shrink-0 cursor-pointer"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                    <span>Add Booth</span>
                                                </button>
                                            </form>

                                            {boothMsg && (
                                                <div className="bg-emerald-50 p-3 border border-emerald-200 rounded-xl font-mono text-emerald-900 text-xs">
                                                    {boothMsg}
                                                </div>
                                            )}

                                            <div className="space-y-2 pt-2 border-[#e7e2da] border-t">
                                                {pulseBooths.length === 0 ? (
                                                    <p className="py-5 text-stone-500 text-xs text-center">
                                                        No booths configured for this event yet.
                                                    </p>
                                                ) : (
                                                    pulseBooths.map((booth) => (
                                                        <div
                                                            key={booth.id}
                                                            className="flex justify-between items-center gap-3 bg-[#faf8f5] px-3.5 py-2.5 border border-[#e7e2da] rounded-xl"
                                                        >
                                                            <div className="min-w-0">
                                                                <p className="font-semibold text-stone-900 text-sm truncate">
                                                                    {booth.name}
                                                                </p>
                                                                <p className="inline-flex items-center gap-1 font-mono text-[11px] text-stone-500">
                                                                    <QrCode className="w-3 h-3" />
                                                                    <span>{booth.qr_token}</span>
                                                                </p>
                                                            </div>
                                                            <div className="flex items-center gap-2 shrink-0">
                                                                <span className="bg-emerald-100 px-2.5 py-0.5 rounded-full font-mono font-semibold text-[#1b4332] text-xs">
                                                                    {booth.points} pts
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        navigator.clipboard.writeText(booth.qr_token);
                                                                        showToast(`Copied token ${booth.qr_token}`);
                                                                    }}
                                                                    title="Copy QR token"
                                                                    className="hover:bg-stone-200 p-1.5 rounded-lg text-stone-600 cursor-pointer"
                                                                >
                                                                    <Copy className="w-3.5 h-3.5" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>

                                        {/* Live Session Q&A Moderation */}
                                        <div className="card space-y-4">
                                            <div className="flex justify-between items-start gap-3">
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <h3 className="font-display font-bold text-stone-900 text-lg">
                                                            Live Session Q&amp;A Moderation
                                                        </h3>
                                                        {pulseQuestions.length > 0 && (
                                                            <span className="bg-stone-100 px-2 py-0.5 rounded-full font-mono font-medium text-stone-600 text-[11px] shrink-0">
                                                                {unansweredCount} open
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="mt-0.5 text-stone-500 text-xs">
                                                        Review attendee questions and mark them answered as the host responds.
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => loadPulseData(pulseEventId)}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs btn-secondary shrink-0 cursor-pointer"
                                                >
                                                    <RefreshCw className="w-3.5 h-3.5" />
                                                    <span>Refresh</span>
                                                </button>
                                            </div>

                                            {pulseQuestions.length === 0 ? (
                                                <p className="py-8 text-stone-500 text-xs text-center">
                                                    No live questions submitted for this event yet.
                                                </p>
                                            ) : (
                                                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                                                    {pulseQuestions.map((q) => (
                                                        <div
                                                            key={q.id}
                                                            className="flex flex-wrap justify-between items-center gap-3 bg-[#faf8f5] p-3.5 border border-[#e7e2da] rounded-xl"
                                                        >
                                                            <div className="flex-1 min-w-0">
                                                                <p className="font-medium text-stone-900 text-sm">
                                                                    {q.question}
                                                                </p>
                                                                <p className="mt-0.5 font-mono text-[11px] text-stone-500">
                                                                    {q.author_name} • {q.upvotes} upvote(s)
                                                                </p>
                                                            </div>
                                                            {q.is_answered ? (
                                                                <span className="inline-flex items-center gap-1 bg-emerald-100 px-2.5 py-1 rounded-full font-mono font-semibold text-[#1b4332] text-xs shrink-0">
                                                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                                                    <span>Answered</span>
                                                                </span>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={async () => {
                                                                        try {
                                                                            await pulseAPI.answerQuestion(pulseEventId, q.id);
                                                                            setPulseQuestions((prev) =>
                                                                                prev.map((item) =>
                                                                                    item.id === q.id
                                                                                        ? { ...item, is_answered: true }
                                                                                        : item,
                                                                                ),
                                                                            );
                                                                            showToast("Question marked as answered.");
                                                                        } catch {
                                                                            showToast("Failed to update question.");
                                                                        }
                                                                    }}
                                                                    className="bg-[#1b4332] hover:bg-[#143326] px-3 py-1.5 rounded-lg font-semibold text-white text-xs cursor-pointer shrink-0"
                                                                >
                                                                    Mark Answered
                                                                </button>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })()}
                </main>
            </div>
        </div>
    );
}

export default function AdminPage() {
    const [authenticated, setAuthenticated] = useState(false);
    const [checking, setChecking] = useState(true);

    useEffect(() => {
        setAuthenticated(isAuthenticated());
        setChecking(false);
    }, []);

    if (checking) {
        return (
            <div className="flex justify-center items-center bg-[#faf8f5] min-h-screen font-mono text-stone-500 text-sm">
                INITIALIZING HOST CONSOLE...
            </div>
        );
    }

    if (!authenticated) {
        return <LoginForm onLoginSuccess={() => setAuthenticated(true)} />;
    }

    return <AdminDashboard />;
}
