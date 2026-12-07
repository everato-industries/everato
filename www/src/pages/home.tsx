import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import QRCode from "react-qr-code";
import api, { type Event, eventAPI } from "../lib/api";
import Layout from "../components/layout";
import { FaLocationPin } from "react-icons/fa6";

export default function HomePage() {
    const [events, setEvents] = useState<Event[]>([]);
    const [stats, setStats] = useState({
        total_events: 0,
        total_tickets_sold: 0,
        upcoming_events: 0,
        active_events: 0,
    });
    const [loading, setLoading] = useState(true);
    const [selectedCategory, setSelectedCategory] = useState<string>("ALL");

    useEffect(() => {
        async function fetchHomeData() {
            try {
                setLoading(true);
                const [eventsRes, statsRes] = await Promise.all([
                    eventAPI.getRecentEvents(12),
                    api.get("/dashboard/stats").catch(() => ({ data: null })),
                ]);

                if (eventsRes.data?.data?.events) {
                    setEvents(eventsRes.data.data.events);
                } else {
                    setEvents([]);
                }

                if (statsRes.data) {
                    setStats({
                        total_events: statsRes.data.total_events || 0,
                        total_tickets_sold: statsRes.data.total_tickets_sold || 0,
                        upcoming_events: statsRes.data.upcoming_events || 0,
                        active_events: statsRes.data.active_events || 0,
                    });
                }
            } catch (error) {
                console.error("Error fetching home data:", error);
                setEvents([]);
            } finally {
                setLoading(false);
            }
        }
        fetchHomeData();
    }, []);

    const formatMonthDay = (dateString: string) => {
        const d = new Date(dateString);
        return {
            month: d.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
            day: d.toLocaleDateString("en-US", { day: "2-digit" }),
            full: d.toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            }),
        };
    };

    const categories = [
        "ALL",
        ...Array.from(
            new Set(
                events
                    .map((e) => e.category?.toUpperCase())
                    .filter((c): c is string => Boolean(c)),
            ),
        ).slice(0, 6),
    ];

    const filteredEvents = selectedCategory === "ALL"
        ? events
        : events.filter(
            (e) => e.category?.toUpperCase() === selectedCategory,
        );

    const spotlightEvent = filteredEvents[0] || events[0];
    const gridEvents = filteredEvents.slice(1, 7);

    return (
        <Layout>
            {/* Asymmetric Editorial Hero */}
            <section className="relative bg-editorial-grid pt-12 pb-20 lg:pt-20 lg:pb-24 border-[#e7e2da] border-b overflow-hidden">
                <div className="mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
                    <div className="items-center gap-12 lg:gap-16 grid grid-cols-1 lg:grid-cols-12">
                        {/* Left 7 Columns: Editorial Headline & Telemetry */}
                        <div className="lg:col-span-7">
                            <div className="inline-flex items-center gap-2 bg-white shadow-xs mb-6 px-3.5 py-1.5 border border-[#dfd9cf] rounded-full">
                                <span className="bg-amber-600 rounded-full w-2 h-2 animate-pulse" />
                                <span className="font-mono font-medium text-stone-700 text-xs uppercase tracking-wider">
                                    Self-Hosted Box Office •{" "}
                                    {stats.active_events} Live Now
                                </span>
                            </div>

                            <h1 className="mb-6 font-display font-bold text-stone-900 text-5xl sm:text-6xl lg:text-[4.25rem] leading-[1.04]">
                                Gatherings,{" "}
                                <span className="font-normal text-[#1b4332] italic">
                                    curated
                                </span>{" "}
                                without compromise.
                            </h1>

                            <p className="mb-8 max-w-xl text-stone-600 text-lg sm:text-xl leading-relaxed">
                                A portable event engine you actually own.
                                Publish experiences, apply promo codes, issue
                                cryptographic QR passes, and run gate check-ins
                                from a single binary.
                            </p>

                            <div className="flex sm:flex-row flex-col gap-4 mb-12">
                                <Link to="/events" className="btn-primary">
                                    Explore All Events →
                                </Link>
                                <Link to="/admin" className="btn-secondary">
                                    Open Host Console
                                </Link>
                            </div>

                            {/* Architectural Telemetry Strip */}
                            <div className="gap-6 grid grid-cols-3 pt-8 border-[#dfd9cf] border-t">
                                <div>
                                    <div className="font-display font-bold text-stone-900 text-3xl sm:text-4xl tabular-nums">
                                        {stats.total_events}
                                    </div>
                                    <div className="mt-1 font-mono text-stone-500 text-xs uppercase tracking-wider">
                                        Events Hosted
                                    </div>
                                </div>
                                <div>
                                    <div className="font-display font-bold text-[#1b4332] text-3xl sm:text-4xl tabular-nums">
                                        {stats.total_tickets_sold}
                                    </div>
                                    <div className="mt-1 font-mono text-stone-500 text-xs uppercase tracking-wider">
                                        Passes Issued
                                    </div>
                                </div>
                                <div>
                                    <div className="font-display font-bold text-amber-700 text-3xl sm:text-4xl tabular-nums">
                                        {stats.upcoming_events}
                                    </div>
                                    <div className="mt-1 font-mono text-stone-500 text-xs uppercase tracking-wider">
                                        Upcoming
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Right 5 Columns: Interactive Physical Ticket Stub Showcase */}
                        <div className="lg:col-span-5">
                            {spotlightEvent
                                ? (
                                    <div className="ticket-stub p-6 sm:p-7">
                                        <div className="flex justify-between items-center mb-5">
                                            <span className="bg-[#1b4332] px-3 py-1 rounded-full font-mono font-semibold text-[#faf8f5] text-[11px] uppercase tracking-widest">
                                                Featured Pass
                                            </span>
                                            <span className="font-mono text-stone-400 text-xs">
                                                NO. 001 // LIVE
                                            </span>
                                        </div>

                                        <div className="flex gap-4 items-start mb-5">
                                            <div className="flex flex-col justify-center items-center bg-[#f3efea] border border-[#dfd9cf] rounded-xl w-16 h-16 shrink-0">
                                                <span className="font-mono font-bold text-amber-700 text-[11px]">
                                                    {formatMonthDay(
                                                        spotlightEvent
                                                            .start_time,
                                                    ).month}
                                                </span>
                                                <span className="font-display font-bold text-stone-900 text-2xl leading-none">
                                                    {formatMonthDay(
                                                        spotlightEvent
                                                            .start_time,
                                                    ).day}
                                                </span>
                                            </div>
                                            <div>
                                                <h3 className="font-display font-bold text-stone-900 text-2xl leading-snug">
                                                    {spotlightEvent.title}
                                                </h3>
                                                <p className="mt-1 text-stone-500 text-sm line-clamp-2">
                                                    {spotlightEvent.description}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="gap-3 grid grid-cols-2 bg-[#faf8f5] mb-5 p-3.5 border border-[#e7e2da] rounded-xl text-xs">
                                            <div>
                                                <span className="block font-mono text-[10px] text-stone-400 uppercase">
                                                    Venue
                                                </span>
                                                <span className="font-semibold text-stone-800 truncate block">
                                                    {spotlightEvent.venue_name ||
                                                        spotlightEvent.location ||
                                                        "Main Hall"}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="block font-mono text-[10px] text-stone-400 uppercase">
                                                    Availability
                                                </span>
                                                <span className="font-semibold text-[#1b4332] tabular-nums">
                                                    {spotlightEvent
                                                        .available_seats} /{" "}
                                                    {spotlightEvent.total_seats}{" "}
                                                    left
                                                </span>
                                            </div>
                                        </div>

                                        {/* Perforated Ticket Divider */}
                                        <div className="my-5 pt-5 ticket-divider flex justify-between items-center gap-4">
                                            <div className="bg-white p-2 border border-[#e7e2da] rounded-xl shrink-0">
                                                <QRCode
                                                    value={`https://everato.local/events/${spotlightEvent.slug}`}
                                                    size={64}
                                                />
                                            </div>
                                            <div className="flex-1 text-right">
                                                <p className="mb-2 font-mono text-[11px] text-stone-400">
                                                    INSTANT QR ISSUANCE
                                                </p>
                                                <Link
                                                    to={`/events/${spotlightEvent.slug}`}
                                                    className="w-full text-sm btn-primary"
                                                >
                                                    Claim Your Pass →
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                )
                                : (
                                    <div className="ticket-stub p-8 text-center">
                                        <p className="font-display text-stone-600 text-xl">
                                            Publish an event in the Host Console
                                            to feature it here.
                                        </p>
                                    </div>
                                )}
                        </div>
                    </div>
                </div>
            </section>

            {/* Curated Events Section */}
            <section className="py-16 lg:py-20">
                <div className="mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
                    {/* Header + Category Filter Pills */}
                    <div className="flex lg:flex-row flex-col justify-between lg:items-end gap-6 mb-10">
                        <div>
                            <span className="font-mono font-semibold text-amber-700 text-xs uppercase tracking-widest">
                                Box Office // Upcoming
                            </span>
                            <h2 className="mt-1 font-display font-bold text-stone-900 text-3xl sm:text-4xl">
                                Curated Experiences
                            </h2>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {categories.map((cat) => (
                                <button
                                    key={cat}
                                    onClick={() => setSelectedCategory(cat)}
                                    className={`px-4 py-1.5 rounded-full font-mono text-xs font-medium uppercase tracking-wider transition-all cursor-pointer ${
                                        selectedCategory === cat
                                            ? "bg-[#1b4332] text-[#faf8f5] shadow-sm"
                                            : "bg-white text-stone-600 border border-[#dfd9cf] hover:bg-[#f3efea]"
                                    }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>
                    </div>

                    {loading
                        ? (
                            <div className="events-grid">
                                {[1, 2, 3].map((i) => (
                                    <div
                                        key={i}
                                        className="bg-white border border-[#e7e2da] rounded-2xl h-80 animate-pulse"
                                    />
                                ))}
                            </div>
                        )
                        : filteredEvents.length === 0
                        ? (
                            <div className="py-16 text-center card">
                                <h3 className="mb-2 font-display font-bold text-stone-900 text-2xl">
                                    No events match this filter
                                </h3>
                                <p className="mb-6 text-stone-500">
                                    Try another category or browse all events.
                                </p>
                                <button
                                    onClick={() => setSelectedCategory("ALL")}
                                    className="btn-primary"
                                >
                                    Reset Filter
                                </button>
                            </div>
                        )
                        : (
                            <div className="space-y-8">
                                {/* Bento Spotlight Card for #1 Event */}
                                {spotlightEvent && (
                                    <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#dfd9cf] rounded-3xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow">
                                        <div className="relative lg:col-span-5 bg-forest-grid min-h-[260px] flex flex-col justify-between p-8 text-[#faf8f5]">
                                            <div className="flex justify-between items-center">
                                                <span className="bg-amber-600/90 px-3 py-1 rounded-full font-mono font-semibold text-xs uppercase tracking-wider">
                                                    {spotlightEvent.category ||
                                                        "Spotlight"}
                                                </span>
                                                <span className="font-mono text-[#b7c7be] text-xs">
                                                    {spotlightEvent.status}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="block font-mono text-[#9cb3a7] text-xs uppercase">
                                                    {formatMonthDay(
                                                        spotlightEvent
                                                            .start_time,
                                                    ).full}
                                                </span>
                                                <h3 className="mt-2 font-display font-bold text-3xl leading-tight">
                                                    {spotlightEvent.title}
                                                </h3>
                                            </div>
                                        </div>

                                        <div className="flex flex-col justify-between lg:col-span-7 p-8">
                                            <div>
                                                <p className="mb-6 text-stone-600 text-base leading-relaxed">
                                                    {spotlightEvent.description}
                                                </p>

                                                <div className="gap-4 grid grid-cols-2 sm:grid-cols-3 mb-6">
                                                    <div className="bg-[#faf8f5] p-3 border border-[#e7e2da] rounded-xl">
                                                        <span className="block font-mono text-[10px] text-stone-400 uppercase">
                                                            Location
                                                        </span>
                                                        <span className="font-medium text-stone-800 text-sm">
                                                            {spotlightEvent.city ||
                                                                spotlightEvent
                                                                    .location ||
                                                                "TBA"}
                                                        </span>
                                                    </div>
                                                    <div className="bg-[#faf8f5] p-3 border border-[#e7e2da] rounded-xl">
                                                        <span className="block font-mono text-[10px] text-stone-400 uppercase">
                                                            Seats Open
                                                        </span>
                                                        <span className="font-semibold text-[#1b4332] text-sm tabular-nums">
                                                            {spotlightEvent
                                                                .available_seats}{" "}
                                                            /{" "}
                                                            {spotlightEvent
                                                                .total_seats}
                                                        </span>
                                                    </div>
                                                    <div className="bg-[#faf8f5] p-3 border border-[#e7e2da] rounded-xl">
                                                        <span className="block font-mono text-[10px] text-stone-400 uppercase">
                                                            Type
                                                        </span>
                                                        <span className="font-medium text-stone-800 text-sm capitalize">
                                                            {spotlightEvent
                                                                .event_type ||
                                                                "Event"}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex sm:flex-row flex-col justify-between sm:items-center gap-4 pt-5 border-[#e7e2da] border-t">
                                                <span className="font-mono text-stone-500 text-xs">
                                                    Use code{" "}
                                                    <strong className="bg-amber-100 px-2 py-0.5 rounded text-amber-900">
                                                        WELCOME20
                                                    </strong>{" "}
                                                    at checkout
                                                </span>
                                                <Link
                                                    to={`/events/${spotlightEvent.slug}`}
                                                    className="btn-primary"
                                                >
                                                    Select Tickets →
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Grid of Additional Events */}
                                {gridEvents.length > 0 && (
                                    <div className="events-grid">
                                        {gridEvents.map((event) => {
                                            const d = formatMonthDay(
                                                event.start_time,
                                            );
                                            const pct = event.total_seats > 0
                                                ? Math.min(
                                                    100,
                                                    Math.round(
                                                        ((event.total_seats -
                                                            event
                                                                .available_seats) /
                                                            event.total_seats) *
                                                            100,
                                                    ),
                                                )
                                                : 0;
                                            return (
                                                <div
                                                    key={event.id}
                                                    className="event-card"
                                                >
                                                    <div className="relative bg-[#1b4332] p-5 text-[#faf8f5]">
                                                        <div className="flex justify-between items-start">
                                                            <div className="bg-[#faf8f5] px-3 py-1.5 rounded-xl text-center">
                                                                <span className="block font-mono font-bold text-amber-700 text-[10px]">
                                                                    {d.month}
                                                                </span>
                                                                <span className="block font-display font-bold text-stone-900 text-xl leading-none">
                                                                    {d.day}
                                                                </span>
                                                            </div>
                                                            <span className="bg-white/15 backdrop-blur-sm px-2.5 py-1 rounded-full font-mono text-[10px] uppercase tracking-wider">
                                                                {event.status}
                                                            </span>
                                                        </div>
                                                        <h3 className="mt-5 font-display font-bold text-xl leading-snug">
                                                            {event.title}
                                                        </h3>
                                                    </div>

                                                    <div className="flex flex-col flex-1 justify-between p-5">
                                                        <div>
                                                            <p className="mb-4 text-stone-600 text-sm line-clamp-2">
                                                                {event
                                                                    .description}
                                                            </p>

                                                            <div className="flex items-center mb-4 text-stone-500 text-xs">
                                                                <FaLocationPin className="mr-1.5 text-amber-700 shrink-0" />
                                                                <span className="truncate">
                                                                    {event
                                                                        .venue_name ||
                                                                        event
                                                                            .location ||
                                                                        "Venue TBA"}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="pt-4 border-[#e7e2da] border-t">
                                                            <div className="flex justify-between items-center mb-1.5 font-mono text-[11px] text-stone-500">
                                                                <span>
                                                                    {event
                                                                        .available_seats}{" "}
                                                                    seats left
                                                                </span>
                                                                <span>
                                                                    {pct}%
                                                                    booked
                                                                </span>
                                                            </div>
                                                            <div className="bg-[#f3efea] mb-4 rounded-full w-full h-1.5 overflow-hidden">
                                                                <div
                                                                    className="bg-[#1b4332] rounded-full h-full"
                                                                    style={{
                                                                        width:
                                                                            `${Math.max(
                                                                                6,
                                                                                pct,
                                                                            )}%`,
                                                                    }}
                                                                />
                                                            </div>

                                                            <Link
                                                                to={`/events/${event.slug}`}
                                                                className="w-full text-sm btn-secondary"
                                                            >
                                                                View &amp; Book →
                                                            </Link>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                    <div className="mt-12 text-center">
                        <Link to="/events" className="btn-primary">
                            Browse All {stats.total_events} Events →
                        </Link>
                    </div>
                </div>
            </section>

            {/* Dark Editorial Sovereignty Banner */}
            <section className="bg-forest-grid py-20 text-[#faf8f5]">
                <div className="mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
                    <div className="items-center gap-12 grid grid-cols-1 lg:grid-cols-12">
                        <div className="lg:col-span-5">
                            <span className="font-mono font-semibold text-amber-400 text-xs uppercase tracking-widest">
                                Built for Sovereignty
                            </span>
                            <h2 className="mt-2 mb-4 font-display font-bold text-3xl sm:text-4xl leading-tight">
                                Zero platform fees. Complete ownership.
                            </h2>
                            <p className="text-[#b7c7be] leading-relaxed">
                                Deploy Everato anywhere as a single portable
                                Go binary backed by PostgreSQL. Keep attendee
                                lists, ticket revenue, and check-in telemetry
                                under your own roof.
                            </p>
                        </div>

                        <div className="gap-4 grid grid-cols-1 sm:grid-cols-2 lg:col-span-7">
                            {[
                                {
                                    code: "01",
                                    title: "HMAC-Signed QR Passes",
                                    desc: "Every confirmed booking mints unique EVT-serial passes with cryptographic verification.",
                                },
                                {
                                    code: "02",
                                    title: "Live Gate Check-In",
                                    desc: "Instant duplicate detection and real-time attendance tracking inside the Host Console.",
                                },
                                {
                                    code: "03",
                                    title: "Coupons & Multi-Tier Box Office",
                                    desc: "Early Bird, General, VIP tiers and percentage promo codes validated atomically.",
                                },
                                {
                                    code: "04",
                                    title: "RBAC Team Delegation",
                                    desc: "Granular roles and permissions for organizers, door staff, and super-admins.",
                                },
                            ].map((item) => (
                                <div
                                    key={item.code}
                                    className="bg-[#1b4332]/70 p-6 border border-[#2d6a4f]/60 rounded-2xl"
                                >
                                    <span className="font-mono font-bold text-amber-400 text-xs">
                                        {item.code} //
                                    </span>
                                    <h3 className="mt-2 mb-1.5 font-display font-bold text-white text-lg">
                                        {item.title}
                                    </h3>
                                    <p className="text-[#b7c7be] text-sm leading-relaxed">
                                        {item.desc}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>
        </Layout>
    );
}
