import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { type Event, eventAPI } from "../lib/api";
import Layout from "../components/layout";
import { FaSearch } from "react-icons/fa";
import { FaLocationPin } from "react-icons/fa6";

interface FilterOptions {
    sortBy: string;
}

export default function EventsPage() {
    const [events, setEvents] = useState<Event[]>([]);
    const [loading, setLoading] = useState(true);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalEvents, setTotalEvents] = useState(0);
    const [filters, setFilters] = useState<FilterOptions>({
        sortBy: "date",
    });
    const [searchParams, setSearchParams] = useSearchParams();
    const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");

    const eventsPerPage = 9;

    useEffect(() => {
        const fetchEvents = async () => {
            try {
                setLoading(true);
                const offset = (currentPage - 1) * eventsPerPage;
                const response = await eventAPI.getAllEvents(
                    eventsPerPage,
                    offset,
                );

                if (response.data && response.data.data) {
                    const fetchedEvents: Event[] =
                        Array.isArray(response.data.data)
                            ? response.data.data
                            : [];
                    const totalFromAPI =
                        response.data.pagination?.total_count || 0;

                    let filteredEvents = fetchedEvents;
                    if (searchQuery) {
                        const q = searchQuery.toLowerCase();
                        filteredEvents = filteredEvents.filter(
                            (event) =>
                                event.title.toLowerCase().includes(q) ||
                                event.description.toLowerCase().includes(q) ||
                                (event.category || "").toLowerCase().includes(q),
                        );
                        setTotalEvents(filteredEvents.length);
                    } else {
                        setTotalEvents(totalFromAPI);
                    }

                    if (filters.sortBy === "title") {
                        filteredEvents.sort((a, b) =>
                            a.title.localeCompare(b.title)
                        );
                    } else {
                        filteredEvents.sort(
                            (a, b) =>
                                new Date(a.start_time).getTime() -
                                new Date(b.start_time).getTime(),
                        );
                    }

                    setEvents(filteredEvents);
                } else {
                    setEvents([]);
                    setTotalEvents(0);
                }
            } catch (error) {
                console.error("Error fetching events:", error);
                setEvents([]);
                setTotalEvents(0);
            } finally {
                setLoading(false);
            }
        };

        fetchEvents();
    }, [filters, searchQuery, currentPage, eventsPerPage]);

    const handleFilterChange = (key: keyof FilterOptions, value: string) => {
        setCurrentPage(1);
        setFilters((prev) => ({ ...prev, [key]: value }));
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setCurrentPage(1);
        if (searchQuery) {
            setSearchParams({ q: searchQuery });
        } else {
            setSearchParams({});
        }
    };

    const formatDateParts = (dateString: string) => {
        const d = new Date(dateString);
        return {
            month: d.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
            day: d.toLocaleDateString("en-US", { day: "2-digit" }),
            full: d.toLocaleDateString("en-US", {
                weekday: "short",
                month: "short",
                day: "numeric",
                year: "numeric",
            }),
        };
    };

    const totalPages = Math.max(1, Math.ceil(totalEvents / eventsPerPage));

    return (
        <Layout>
            {/* Editorial Masthead */}
            <section className="bg-forest-grid py-16 lg:py-20 text-[#faf8f5]">
                <div className="mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
                    <div className="mx-auto max-w-3xl text-center">
                        <span className="font-mono font-semibold text-amber-400 text-xs uppercase tracking-widest">
                            Box Office // Directory
                        </span>
                        <h1 className="mt-2 mb-4 font-display font-bold text-4xl sm:text-5xl lg:text-6xl">
                            Discover Events
                        </h1>
                        <p className="mb-8 text-[#b7c7be] text-lg">
                            Conferences, concerts, workshops, and community
                            gatherings—hosted and ticketed directly.
                        </p>

                        {/* Search Bar */}
                        <form
                            onSubmit={handleSearchSubmit}
                            className="mx-auto max-w-2xl"
                        >
                            <div className="flex bg-[#faf8f5] shadow-xl p-1.5 border border-[#dfd9cf] rounded-2xl">
                                <input
                                    type="text"
                                    placeholder="Search by title, topic, or description..."
                                    className="flex-1 bg-transparent px-4 py-3 focus:outline-none text-stone-900 placeholder-stone-400 text-base"
                                    value={searchQuery}
                                    onChange={(e) =>
                                        setSearchQuery(e.target.value)}
                                />
                                <button
                                    type="submit"
                                    className="px-6 py-3 text-sm btn-primary shrink-0"
                                >
                                    <FaSearch className="text-xs" />
                                    <span>Search</span>
                                </button>
                            </div>
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearchQuery("");
                                        setSearchParams({});
                                    }}
                                    className="mt-3 font-mono text-amber-300 hover:text-amber-200 text-xs underline cursor-pointer"
                                >
                                    Clear search filter
                                </button>
                            )}
                        </form>
                    </div>
                </div>
            </section>

            {/* Filters and Events Grid */}
            <section className="py-12 lg:py-16">
                <div className="mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
                    {/* Controls Bar */}
                    <div className="flex sm:flex-row flex-col justify-between sm:items-center gap-4 mb-10 pb-6 border-[#dfd9cf] border-b">
                        <div>
                            <h2 className="font-display font-bold text-stone-900 text-2xl">
                                {loading
                                    ? "Loading catalog..."
                                    : `${totalEvents} Events Available`}
                            </h2>
                            <p className="font-mono text-stone-500 text-xs">
                                Showing {events.length} on page {currentPage} of{" "}
                                {totalPages}
                            </p>
                        </div>

                        <div className="flex items-center gap-3">
                            <select
                                className="px-4 py-2.5 text-sm input-field w-auto"
                                value={filters.sortBy}
                                onChange={(e) =>
                                    handleFilterChange("sortBy", e.target.value)}
                            >
                                <option value="date">Sort by Date</option>
                                <option value="title">Sort by Title</option>
                            </select>
                            <Link
                                to="/create-event"
                                className="text-sm btn-secondary shrink-0"
                            >
                                + Host Event
                            </Link>
                        </div>
                    </div>

                    {/* Grid */}
                    {loading
                        ? (
                            <div className="gap-7 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                                {[1, 2, 3, 4, 5, 6].map((i) => (
                                    <div
                                        key={i}
                                        className="bg-white border border-[#e7e2da] rounded-2xl h-80 animate-pulse"
                                    />
                                ))}
                            </div>
                        )
                        : events.length === 0
                        ? (
                            <div className="py-16 text-center card">
                                <h3 className="mb-2 font-display font-bold text-stone-900 text-2xl">
                                    No events found
                                </h3>
                                <p className="mb-6 text-stone-500 text-sm">
                                    Try adjusting your search or create a new
                                    event from the Host Console.
                                </p>
                                <Link to="/create-event" className="btn-primary">
                                    Create an Event
                                </Link>
                            </div>
                        )
                        : (
                            <div className="gap-7 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                                {events.map((event) => {
                                    const d = formatDateParts(event.start_time);
                                    const booked = Math.max(
                                        0,
                                        event.total_seats -
                                            event.available_seats,
                                    );
                                    const pct = event.total_seats > 0
                                        ? Math.min(
                                            100,
                                            Math.round(
                                                (booked / event.total_seats) *
                                                    100,
                                            ),
                                        )
                                        : 0;

                                    return (
                                        <article
                                            key={event.id}
                                            className="event-card"
                                        >
                                            {/* Card Header */}
                                            <div className="bg-[#1b4332] p-6 text-[#faf8f5]">
                                                <div className="flex justify-between items-start gap-3">
                                                    <div className="bg-[#faf8f5] px-3 py-1.5 rounded-xl text-center shrink-0">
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

                                                <h3 className="mt-5 font-display font-bold text-2xl leading-snug">
                                                    {event.title}
                                                </h3>
                                                <p className="mt-1 font-mono text-[#b7c7be] text-xs">
                                                    {d.full}
                                                </p>
                                            </div>

                                            {/* Card Body */}
                                            <div className="flex flex-col flex-1 justify-between p-6">
                                                <div>
                                                    <p className="mb-5 text-stone-600 text-sm leading-relaxed line-clamp-3">
                                                        {event.description}
                                                    </p>

                                                    <div className="flex items-center gap-2 mb-5 text-stone-600 text-xs">
                                                        <FaLocationPin className="text-amber-700 shrink-0" />
                                                        <span className="truncate">
                                                            {event.venue_name ||
                                                                event.location ||
                                                                "Online / TBA"}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="pt-4 border-[#e7e2da] border-t">
                                                    <div className="flex justify-between items-center mb-1.5 font-mono text-[11px] text-stone-500">
                                                        <span>
                                                            {event
                                                                .available_seats}{" "}
                                                            of{" "}
                                                            {event.total_seats}{" "}
                                                            seats left
                                                        </span>
                                                        <span>{pct}%</span>
                                                    </div>
                                                    <div className="bg-[#f3efea] mb-5 rounded-full w-full h-1.5 overflow-hidden">
                                                        <div
                                                            className="bg-[#1b4332] rounded-full h-full"
                                                            style={{
                                                                width:
                                                                    `${Math.max(
                                                                        5,
                                                                        pct,
                                                                    )}%`,
                                                            }}
                                                        />
                                                    </div>

                                                    <Link
                                                        to={`/events/${event.slug}`}
                                                        className="w-full text-sm btn-primary"
                                                    >
                                                        View &amp; Book →
                                                    </Link>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex justify-center items-center gap-2 mt-12">
                            <button
                                className="px-4 py-2 text-xs btn-secondary"
                                onClick={() =>
                                    currentPage > 1 &&
                                    setCurrentPage(currentPage - 1)}
                                disabled={currentPage === 1}
                            >
                                ← Previous
                            </button>

                            <span className="px-4 py-2 font-mono text-stone-600 text-xs">
                                Page {currentPage} / {totalPages}
                            </span>

                            <button
                                className="px-4 py-2 text-xs btn-secondary"
                                onClick={() =>
                                    currentPage < totalPages &&
                                    setCurrentPage(currentPage + 1)}
                                disabled={currentPage >= totalPages}
                            >
                                Next →
                            </button>
                        </div>
                    )}
                </div>
            </section>
        </Layout>
    );
}
