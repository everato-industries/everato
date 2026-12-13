import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import QRCode from "react-qr-code";
import { bookingAPI, type Event, eventAPI } from "../lib/api";
import { getFallbackBannerDataUrl, resolveEventBanner } from "../lib/event-image";
import { getRegularUser, isUserAuthenticated } from "../lib/auth";
import Layout from "../components/layout";

interface MyTicket {
    id: string;
    ticket_number: string;
    qr_code: string;
    price: number;
    status: string;
    checked_in: boolean;
    checked_in_at?: string;
    ticket_type_name: string;
    event_title: string;
    event_slug: string;
    event_start_time: string;
    event_location?: string;
    event_venue_name?: string;
}

interface UserBooking {
    id: string;
    event_id: string;
    event_title: string;
    event_start_time: string;
    status: string;
    final_amount: number;
    created_at: string;
}

export default function DashboardPage() {
    const [tickets, setTickets] = useState<MyTicket[]>([]);
    const [bookings, setBookings] = useState<UserBooking[]>([]);
    const [recentEvents, setRecentEvents] = useState<Event[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<"tickets" | "bookings" | "discover">(
        isUserAuthenticated() ? "tickets" : "discover",
    );

    const loggedIn = isUserAuthenticated();
    const user = getRegularUser();

    const fetchDashboardData = useCallback(async () => {
        try {
            setLoading(true);
            const recentPromise = eventAPI.getRecentEvents(6);

            if (loggedIn && user?.id) {
                const [ticketsRes, bookingsRes, recentRes] = await Promise.all([
                    bookingAPI.getMyTickets().catch(() => ({ data: { data: [] } })),
                    bookingAPI
                        .getUserBookings(user.id)
                        .catch(() => ({ data: { data: [] } })),
                    recentPromise,
                ]);
                setTickets(ticketsRes.data?.data || []);
                setBookings(bookingsRes.data?.data || []);
                setRecentEvents(recentRes.data?.data?.events || []);
            } else {
                const recentRes = await recentPromise;
                setRecentEvents(recentRes.data?.data?.events || []);
            }
        } catch (error) {
            console.error("Error fetching dashboard data:", error);
        } finally {
            setLoading(false);
        }
    }, [loggedIn, user?.id]);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    const handleCancelBooking = async (bookingId: string) => {
        if (!confirm("Are you sure you want to cancel this booking?")) return;
        try {
            await bookingAPI.cancelBooking(bookingId);
            fetchDashboardData();
        } catch (error) {
            console.error("Failed to cancel booking:", error);
            alert("Could not cancel booking.");
        }
    };

    const formatDate = (dateString: string) => {
        if (!dateString) return "TBA";
        return new Date(dateString).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    return (
        <Layout>
            <div className="mx-auto px-4 sm:px-6 lg:px-8 py-10 max-w-7xl">
                {/* Masthead */}
                <div className="flex sm:flex-row flex-col justify-between sm:items-end gap-4 mb-8 pb-6 border-[#dfd9cf] border-b">
                    <div>
                        <span className="font-mono font-semibold text-amber-700 text-xs uppercase tracking-widest">
                            {loggedIn ? "Attendee Wallet" : "Community Feed"}
                        </span>
                        <h1 className="mt-1 font-display font-bold text-stone-900 text-3xl sm:text-4xl">
                            {loggedIn && user
                                ? `${user.firstName}'s Passes & Bookings`
                                : "Upcoming Events"}
                        </h1>
                    </div>
                    <div className="flex gap-3">
                        {loggedIn && tickets.length > 0 && (
                            <button
                                onClick={() => window.print()}
                                className="text-sm btn-secondary"
                            >
                                Print Passes
                            </button>
                        )}
                        <Link to="/events" className="text-sm btn-primary">
                            Browse Events
                        </Link>
                    </div>
                </div>

                {!loggedIn && (
                    <div className="flex sm:flex-row flex-col justify-between items-center gap-4 bg-[#f3efea] mb-8 p-6 border border-[#dfd9cf] rounded-2xl">
                        <div>
                            <h2 className="font-display font-bold text-stone-900 text-xl">
                                Access your QR passes
                            </h2>
                            <p className="text-stone-600 text-sm">
                                Sign in with your attendee account (or try{" "}
                                <code className="bg-white px-1.5 py-0.5 rounded font-mono text-xs">
                                    demo@everato.org / demo1234
                                </code>
                                ).
                            </p>
                        </div>
                        <div className="flex gap-3">
                            <Link to="/auth/login" className="btn-primary">
                                Sign In
                            </Link>
                            <Link to="/auth/register" className="btn-secondary">
                                Register
                            </Link>
                        </div>
                    </div>
                )}

                {/* Tabs */}
                {loggedIn && (
                    <div className="flex flex-wrap gap-2 mb-8">
                        {[
                            {
                                id: "tickets",
                                label: `QR Passes (${tickets.length})`,
                            },
                            {
                                id: "bookings",
                                label: `Order History (${bookings.length})`,
                            },
                            { id: "discover", label: "Discover Events" },
                        ].map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id as any)}
                                className={`px-4 py-2 rounded-full font-mono text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                                    activeTab === tab.id
                                        ? "bg-[#1b4332] text-[#faf8f5] shadow-sm"
                                        : "bg-white text-stone-600 border border-[#dfd9cf] hover:bg-[#f3efea]"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                )}

                {/* Physical Boarding-Pass QR Tickets */}
                {loggedIn && activeTab === "tickets" && (
                    <div>
                        {loading
                            ? (
                                <div className="gap-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                                    {[1, 2, 3].map((i) => (
                                        <div
                                            key={i}
                                            className="bg-white border border-[#e7e2da] rounded-2xl h-80 animate-pulse"
                                        />
                                    ))}
                                </div>
                            )
                            : tickets.length === 0
                            ? (
                                <div className="py-16 text-center card">
                                    <h3 className="mb-2 font-display font-bold text-stone-900 text-2xl">
                                        No passes in your wallet yet
                                    </h3>
                                    <p className="mb-6 text-stone-500 text-sm">
                                        Book an upcoming event to receive your
                                        cryptographic QR pass here.
                                    </p>
                                    <Link to="/events" className="btn-primary">
                                        Find an Event
                                    </Link>
                                </div>
                            )
                            : (
                                <div className="gap-7 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                                    {tickets.map((ticket) => (
                                        <div
                                            key={ticket.id}
                                            className="ticket-stub flex flex-col justify-between p-6"
                                        >
                                            <div>
                                                <div className="flex justify-between items-center mb-4">
                                                    <span className="bg-[#f3efea] px-3 py-1 border border-[#dfd9cf] rounded-full font-mono font-semibold text-stone-800 text-[11px] uppercase">
                                                        {ticket.ticket_type_name}
                                                    </span>
                                                    <span
                                                        className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider ${
                                                            ticket.checked_in
                                                                ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                                                                : "bg-amber-100 text-amber-900 border border-amber-300"
                                                        }`}
                                                    >
                                                        {ticket.checked_in
                                                            ? (
                                                                <span className="inline-flex items-center gap-1">
                                                                    <Check className="w-3 h-3" />
                                                                    <span>Checked In</span>
                                                                </span>
                                                            )
                                                            : "Valid Entry"}
                                                    </span>
                                                </div>

                                                <Link
                                                    to={`/events/${ticket.event_slug}`}
                                                    className="block mb-1 font-display font-bold text-stone-900 hover:text-[#1b4332] text-xl transition-colors"
                                                >
                                                    {ticket.event_title}
                                                </Link>
                                                <p className="text-stone-500 text-xs">
                                                    {formatDate(
                                                        ticket.event_start_time,
                                                    )}
                                                </p>
                                                <p className="mb-4 text-stone-500 text-xs">
                                                    {ticket.event_venue_name ||
                                                        ticket.event_location ||
                                                        "Venue TBA"}
                                                </p>
                                            </div>

                                            <div className="pt-5 ticket-divider">
                                                <div className="flex justify-center bg-[#faf8f5] mb-4 p-4 border border-[#e7e2da] rounded-xl">
                                                    <QRCode
                                                        value={ticket.qr_code ||
                                                            ticket.ticket_number}
                                                        size={140}
                                                    />
                                                </div>

                                                <div className="flex justify-between items-center text-xs">
                                                    <span className="font-mono font-bold text-stone-900">
                                                        {ticket.ticket_number}
                                                    </span>
                                                    <span className="font-mono font-semibold text-[#1b4332] tabular-nums">
                                                        $
                                                        {Number(ticket.price)
                                                            .toFixed(2)}
                                                    </span>
                                                </div>
                                                {ticket.event_slug && (
                                                    <Link
                                                        to={`/events/${ticket.event_slug}/live`}
                                                        className="mt-3 block w-full text-center text-xs btn-secondary"
                                                    >
                                                        Open Live Hub (Q&amp;A &amp; Booths)
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                    </div>
                )}

                {/* Order History */}
                {loggedIn && activeTab === "bookings" && (
                    <div className="card">
                        {bookings.length === 0
                            ? (
                                <div className="py-12 text-stone-500 text-center">
                                    No bookings found.
                                </div>
                            )
                            : (
                                <div className="divide-y divide-[#e7e2da]">
                                    {bookings.map((b) => (
                                        <div
                                            key={b.id}
                                            className="flex sm:flex-row flex-col justify-between sm:items-center gap-4 py-4"
                                        >
                                            <div>
                                                <h3 className="font-display font-bold text-stone-900 text-lg">
                                                    {b.event_title}
                                                </h3>
                                                <p className="text-stone-500 text-xs">
                                                    {formatDate(
                                                        b.event_start_time,
                                                    )}{" "}
                                                    • Booked{" "}
                                                    {formatDate(b.created_at)}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className={`px-3 py-1 rounded-full font-mono text-[11px] font-semibold uppercase ${
                                                        b.status === "CONFIRMED"
                                                            ? "bg-emerald-100 text-emerald-900"
                                                            : b.status ===
                                                                    "CANCELLED"
                                                            ? "bg-rose-100 text-rose-900"
                                                            : "bg-amber-100 text-amber-900"
                                                    }`}
                                                >
                                                    {b.status}
                                                </span>
                                                {b.status !== "CANCELLED" && (
                                                    <button
                                                        onClick={() =>
                                                            handleCancelBooking(
                                                                b.id,
                                                            )}
                                                        className="px-3 py-1.5 border border-rose-200 rounded-lg font-medium text-rose-700 hover:bg-rose-50 text-xs cursor-pointer"
                                                    >
                                                        Cancel
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                    </div>
                )}

                {/* Discover Tab */}
                {(!loggedIn || activeTab === "discover") && (
                    <div className="card">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="font-display font-bold text-stone-900 text-2xl">
                                Upcoming &amp; Recent Events
                            </h2>
                            <Link
                                to="/events"
                                className="inline-flex items-center gap-1 font-semibold text-[#1b4332] hover:underline text-sm"
                            >
                                <span>View all</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>

                        {recentEvents.length === 0
                            ? (
                                <p className="py-8 text-stone-500 text-center">
                                    No events available yet.
                                </p>
                            )
                            : (
                                <div className="divide-y divide-[#e7e2da]">
                                    {recentEvents.map((event) => (
                                        <div
                                            key={event.id}
                                            className="flex sm:flex-row flex-col justify-between sm:items-center gap-4 py-4"
                                        >
                                            <div className="flex items-center gap-4 min-w-0">
                                                <img
                                                    src={resolveEventBanner(
                                                        event.banner,
                                                        event.title,
                                                    )}
                                                    onError={(e) => {
                                                        e.currentTarget.src =
                                                            getFallbackBannerDataUrl(
                                                                event.title,
                                                            );
                                                    }}
                                                    alt={event.title}
                                                    className="rounded-xl w-20 h-14 object-cover border border-[#e7e2da] shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <Link
                                                        to={`/events/${event.slug}`}
                                                        className="font-display font-bold text-stone-900 hover:text-[#1b4332] text-lg transition-colors truncate block"
                                                    >
                                                        {event.title}
                                                    </Link>
                                                    <p className="text-stone-500 text-xs">
                                                        {formatDate(
                                                            event.start_time,
                                                        )}{" "}
                                                        •{" "}
                                                        {event.venue_name ||
                                                            event.location}
                                                    </p>
                                                </div>
                                            </div>
                                            <Link
                                                to={`/events/${event.slug}`}
                                                className="text-sm btn-secondary"
                                            >
                                                View Event
                                            </Link>
                                        </div>
                                    ))}
                                </div>
                            )}
                    </div>
                )}
            </div>
        </Layout>
    );
}
