import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/layout";
import { eventAPI, matchmakingAPI, pulseAPI } from "../lib/api";

interface SeatLock {
    seat_label: string;
    status: string;
    user_id: string;
    expires_at: string;
}

interface Question {
    id: string;
    author_name: string;
    question: string;
    upvotes: number;
}

interface Booth {
    id: string;
    name: string;
    description: string;
    points: number;
    qr_token: string;
}

interface LeaderboardEntry {
    user_id: string;
    first_name: string;
    last_name: string;
    total_points: number;
    booths_visited: number;
}

interface MatchItem {
    user_id: string;
    name: string;
    bio: string;
    skills: string[];
    interests: string[];
    shared_tags: string[];
    compatibility_pct: number;
}

const SEAT_ROWS = ["A", "B", "C", "D"];
const SEAT_COLS = [1, 2, 3, 4, 5, 6, 7, 8];

export default function LivePulsePage() {
    const { slug } = useParams<{ slug: string }>();
    const [eventId, setEventId] = useState("");
    const [eventTitle, setEventTitle] = useState("Live Event");
    const [sseConnected, setSseConnected] = useState(false);
    const [tab, setTab] = useState<"seats" | "qa" | "booths" | "matches">("seats");

    const [seats, setSeats] = useState<Record<string, SeatLock>>({});
    const [pricing, setPricing] = useState<{
        surge_multiplier: number;
        demand_tier: string;
        utilization_pct: number;
        recent_bookings_1h: number;
        available_seats: number;
        total_seats: number;
    } | null>(null);

    const [questions, setQuestions] = useState<Question[]>([]);
    const [newQuestion, setNewQuestion] = useState("");
    const [booths, setBooths] = useState<Booth[]>([]);
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
    const [boothToken, setBoothToken] = useState("");

    const [skills, setSkills] = useState("Go, React, AI");
    const [interests, setInterests] = useState("Hackathons, Distributed Systems");
    const [matches, setMatches] = useState<MatchItem[]>([]);
    const [statusMsg, setStatusMsg] = useState("");

    useEffect(() => {
        if (!slug) return;
        eventAPI
            .getEvent(slug)
            .then((res) => {
                const ev = res.data?.data || res.data;
                if (ev?.id) {
                    setEventId(ev.id);
                    setEventTitle(ev.title || "Live Event");
                }
            })
            .catch(() => {});
    }, [slug]);

    useEffect(() => {
        if (!eventId) return;
        const loadAll = async () => {
            try {
                const [sRes, pRes, qRes, bRes] = await Promise.all([
                    pulseAPI.getSeatMap(eventId),
                    pulseAPI.getDynamicPricing(eventId),
                    pulseAPI.getQuestions(eventId),
                    pulseAPI.getBooths(eventId),
                ]);
                const seatMap: Record<string, SeatLock> = {};
                for (const s of sRes.data?.data?.seats || []) {
                    seatMap[s.seat_label] = s;
                }
                setSeats(seatMap);
                setPricing(pRes.data?.data || null);
                setQuestions(qRes.data?.data || []);
                setBooths(bRes.data?.data?.booths || []);
                setLeaderboard(bRes.data?.data?.leaderboard || []);
            } catch {
                // ignore initial load errors
            }
        };
        loadAll();

        const base =
            import.meta.env.VITE_API_URL || "http://localhost:8080/api/v1";
        const es = new EventSource(`${base}/pulse/events/${eventId}/stream`);
        es.addEventListener("connected", () => setSseConnected(true));
        es.addEventListener("seat_locked", () => loadAll());
        es.addEventListener("seat_released", () => loadAll());
        es.addEventListener("question_added", () => loadAll());
        es.addEventListener("question_upvoted", () => loadAll());
        es.addEventListener("booth_visit", () => loadAll());
        es.onerror = () => setSseConnected(false);

        return () => es.close();
    }, [eventId]);

    const handleToggleSeat = async (label: string) => {
        if (!eventId) return;
        setStatusMsg("");
        try {
            if (seats[label]) {
                await pulseAPI.unlockSeat(eventId, label);
                setStatusMsg(`Released 5-minute hold on seat ${label}.`);
            } else {
                await pulseAPI.lockSeat(eventId, label);
                setStatusMsg(`Seat ${label} locked for 5 minutes across all live users.`);
            }
        } catch {
            setStatusMsg("Please sign in as an attendee to hold or release seats.");
        }
    };

    const handleAsk = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!eventId || !newQuestion.trim()) return;
        try {
            await pulseAPI.askQuestion(eventId, newQuestion, "Attendee");
            setNewQuestion("");
            setStatusMsg("Question posted live to the speaker queue.");
        } catch {
            setStatusMsg("Please sign in to post a question.");
        }
    };

    const handleUpvote = async (qid: string) => {
        if (!eventId) return;
        try {
            await pulseAPI.upvoteQuestion(eventId, qid);
        } catch {
            setStatusMsg("Already upvoted or sign in required.");
        }
    };

    const handleScanBooth = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!eventId || !boothToken.trim()) return;
        try {
            const res = await pulseAPI.scanBooth(eventId, boothToken.trim());
            setStatusMsg(res.data?.message || "Booth points collected!");
            setBoothToken("");
        } catch {
            setStatusMsg("Invalid booth token, already collected, or sign in required.");
        }
    };

    const handleFindMatches = async () => {
        if (!eventId) return;
        try {
            await matchmakingAPI.upsertProfile({
                bio: "Looking to collaborate at this event!",
                skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
                interests: interests.split(",").map((s) => s.trim()).filter(Boolean),
                looking_for: "Co-builders & peers",
            });
            const res = await matchmakingAPI.getEventMatches(eventId);
            setMatches(res.data?.data || []);
            setStatusMsg("Profile saved & attendee compatibility computed.");
        } catch {
            setStatusMsg("Please sign in as an attendee to find matches.");
        }
    };

    return (
        <Layout>
            <div className="bg-[#faf8f5] min-h-screen">
                {/* Editorial Dark Forest Header */}
                <section className="bg-[#143326] border-[#1f4938] border-b text-[#faf8f5]">
                    <div className="mx-auto px-4 sm:px-6 lg:px-8 py-10 max-w-6xl">
                        <div className="flex flex-wrap justify-between items-center gap-6">
                            <div>
                                <div className="flex items-center gap-3 mb-3">
                                    <Link
                                        to={slug ? `/events/${slug}` : "/events"}
                                        className="font-mono text-[#b7c7be] hover:text-white text-xs"
                                    >
                                        ← Back to Event
                                    </Link>
                                    <span className="inline-flex items-center gap-1.5 bg-emerald-500/20 px-2.5 py-0.5 rounded-full font-mono text-[11px] text-emerald-300">
                                        <span className={`rounded-full w-2 h-2 ${sseConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
                                        {sseConnected ? "LIVE SSE STREAMING" : "CONNECTING STREAM..."}
                                    </span>
                                </div>
                                <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
                                    {eventTitle} — Live Experience Hub
                                </h1>
                                <p className="mt-2 max-w-2xl text-[#b7c7be] text-sm">
                                    Real-time venue operations: reserve seats with a 5-minute distributed lock, watch demand-driven surge pricing, ask speakers questions, collect booth passport points, and network with compatible attendees.
                                </p>
                            </div>

                            {pricing && (
                                <div className="bg-[#0e261c] px-5 py-4 border border-[#2d6a4f] rounded-2xl min-w-[230px]">
                                    <div className="font-mono text-[10px] text-amber-400 uppercase tracking-widest">
                                        Dynamic Surge Pricing
                                    </div>
                                    <div className="flex items-baseline gap-2 mt-1">
                                        <span className="font-display font-bold text-white text-3xl">
                                            {pricing.surge_multiplier}x
                                        </span>
                                        <span className="bg-amber-400/20 px-2 py-0.5 rounded font-mono text-[11px] text-amber-300">
                                            {pricing.demand_tier}
                                        </span>
                                    </div>
                                    <p className="mt-1.5 font-mono text-[#b7c7be] text-xs">
                                        {pricing.utilization_pct}% full • {pricing.recent_bookings_1h} bookings/hr
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Navigation Tabs */}
                        <div className="flex flex-wrap gap-2 mt-8">
                            {(
                                [
                                    ["seats", "01 · Venue Seat Map"],
                                    ["qa", "02 · Live Session Q&A"],
                                    ["booths", "03 · Booth Passport"],
                                    ["matches", "04 · Smart Matchmaking"],
                                ] as const
                            ).map(([k, label]) => (
                                <button
                                    key={k}
                                    type="button"
                                    onClick={() => setTab(k)}
                                    className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
                                        tab === k
                                            ? "bg-[#faf8f5] text-[#143326] shadow-sm font-semibold"
                                            : "bg-[#1b4332] text-[#d8e3dc] hover:bg-[#23533f]"
                                    }`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                </section>

                {/* Main Content */}
                <div className="mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-6xl">
                    {statusMsg && (
                        <div className="bg-emerald-50 mb-6 px-4 py-3 border border-emerald-200 rounded-xl text-emerald-900 text-sm">
                            {statusMsg}
                        </div>
                    )}

                    {tab === "seats" && (
                        <div className="card">
                            <div className="flex flex-wrap justify-between items-start gap-4 mb-6 pb-4 border-[#efeae2] border-b">
                                <div>
                                    <h2 className="font-display font-bold text-stone-900 text-xl">
                                        Interactive Venue Seat Map
                                    </h2>
                                    <p className="mt-1 text-stone-500 text-sm">
                                        Click any available seat to place a <strong>5-minute distributed hold</strong>. Other attendees see held seats turn amber in real time via SSE.
                                    </p>
                                </div>
                                <div className="flex items-center gap-4 text-xs">
                                    <span className="flex items-center gap-1.5">
                                        <span className="bg-emerald-100 border border-emerald-300 rounded w-3 h-3" />
                                        Available
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <span className="bg-amber-100 border border-amber-400 rounded w-3 h-3" />
                                        Held (5m)
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <span className="bg-rose-100 border border-rose-300 rounded w-3 h-3" />
                                        Booked
                                    </span>
                                </div>
                            </div>

                            <div className="bg-[#f3efea] mb-5 py-2 rounded-lg font-mono text-stone-500 text-xs text-center uppercase tracking-widest">
                                Stage / Main Screen
                            </div>

                            <div className="gap-2.5 grid grid-cols-4 sm:grid-cols-8">
                                {SEAT_ROWS.flatMap((row) =>
                                    SEAT_COLS.map((col) => {
                                        const label = `${row}-${col}`;
                                        const lock = seats[label];
                                        const isBooked = lock?.status === "BOOKED";
                                        const isLocked = lock?.status === "LOCKED";
                                        return (
                                            <button
                                                key={label}
                                                type="button"
                                                disabled={isBooked}
                                                onClick={() => handleToggleSeat(label)}
                                                className={`rounded-xl border py-3 font-mono text-xs font-semibold transition ${
                                                    isBooked
                                                        ? "cursor-not-allowed bg-rose-100 text-rose-800 border-rose-300"
                                                        : isLocked
                                                        ? "bg-amber-100 text-amber-900 border-amber-400 hover:bg-amber-200"
                                                        : "bg-emerald-50 text-[#1b4332] border-emerald-300 hover:bg-emerald-100"
                                                }`}
                                            >
                                                <div>{label}</div>
                                                <div className="mt-0.5 font-sans font-normal text-[10px] opacity-80">
                                                    {isBooked ? "Booked" : isLocked ? "Held" : "Free"}
                                                </div>
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    )}

                    {tab === "qa" && (
                        <div className="card space-y-5">
                            <div>
                                <h2 className="font-display font-bold text-stone-900 text-xl">
                                    Live Session Q&amp;A
                                </h2>
                                <p className="mt-1 text-stone-500 text-sm">
                                    Submit questions for the speaker and upvote the ones you want answered first. Updates stream live to all participants.
                                </p>
                            </div>

                            <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-3">
                                <input
                                    value={newQuestion}
                                    onChange={(e) => setNewQuestion(e.target.value)}
                                    placeholder="Ask the speaker a question..."
                                    className="flex-1 bg-white px-4 py-2.5 border border-[#e7e2da] rounded-xl focus:outline-none focus:border-[#1b4332] text-sm"
                                />
                                <button type="submit" className="px-6 py-2.5 text-sm btn-primary">
                                    Ask Question
                                </button>
                            </form>

                            <div className="space-y-3">
                                {questions.length === 0 ? (
                                    <p className="py-6 text-stone-500 text-sm text-center">
                                        No questions yet. Be the first to ask!
                                    </p>
                                ) : (
                                    questions.map((q) => (
                                        <div
                                            key={q.id}
                                            className="flex justify-between items-center gap-4 bg-[#faf8f5] p-4 border border-[#e7e2da] rounded-xl"
                                        >
                                            <div>
                                                <p className="font-medium text-stone-900 text-sm">
                                                    {q.question}
                                                </p>
                                                <span className="font-mono text-stone-500 text-xs">
                                                    Asked by {q.author_name}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleUpvote(q.id)}
                                                className="bg-white hover:bg-emerald-50 px-3.5 py-1.5 border border-[#e7e2da] rounded-lg font-mono font-semibold text-[#1b4332] text-xs transition"
                                            >
                                                ▲ {q.upvotes}
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    )}

                    {tab === "booths" && (
                        <div className="gap-6 grid md:grid-cols-2">
                            <div className="card space-y-4">
                                <div>
                                    <h2 className="font-display font-bold text-stone-900 text-xl">
                                        Gamified Booth Passport
                                    </h2>
                                    <p className="mt-1 text-stone-500 text-sm">
                                        Visit sponsor or activity stalls at the venue and enter their <code className="font-mono text-xs">BOOTH-...</code> token to collect points.
                                    </p>
                                </div>

                                <form onSubmit={handleScanBooth} className="flex gap-2">
                                    <input
                                        value={boothToken}
                                        onChange={(e) => setBoothToken(e.target.value)}
                                        placeholder="Paste BOOTH-... token"
                                        className="flex-1 bg-white px-3.5 py-2 border border-[#e7e2da] rounded-xl font-mono text-sm"
                                    />
                                    <button type="submit" className="px-4 py-2 text-sm btn-primary">
                                        Claim
                                    </button>
                                </form>

                                <div className="space-y-2.5 pt-2">
                                    {booths.length === 0 ? (
                                        <p className="text-stone-500 text-xs">
                                            No booths configured for this event yet. Organizers can add booths in Admin → 07 Live Pulse &amp; Booths.
                                        </p>
                                    ) : (
                                        booths.map((b) => (
                                            <div
                                                key={b.id}
                                                className="bg-[#faf8f5] p-3.5 border border-[#e7e2da] rounded-xl text-sm"
                                            >
                                                <div className="flex justify-between items-center font-semibold text-stone-900">
                                                    <span>{b.name}</span>
                                                    <span className="bg-emerald-100 px-2 py-0.5 rounded-full font-mono text-[#1b4332] text-xs">
                                                        +{b.points} pts
                                                    </span>
                                                </div>
                                                <div className="mt-1 font-mono text-stone-500 text-xs">
                                                    Token: {b.qr_token}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            <div className="card space-y-4">
                                <div>
                                    <h2 className="font-display font-bold text-stone-900 text-xl">
                                        Live Event Leaderboard
                                    </h2>
                                    <p className="mt-1 text-stone-500 text-sm">
                                        Top attendees ranked by booth passport points earned.
                                    </p>
                                </div>
                                <div className="space-y-2">
                                    {leaderboard.length === 0 ? (
                                        <p className="py-6 text-stone-500 text-sm text-center">
                                            No booth check-ins recorded yet.
                                        </p>
                                    ) : (
                                        leaderboard.map((entry, idx) => (
                                            <div
                                                key={entry.user_id}
                                                className="flex justify-between items-center bg-[#faf8f5] px-4 py-2.5 border border-[#e7e2da] rounded-xl text-sm"
                                            >
                                                <span className="font-medium text-stone-900">
                                                    #{idx + 1} {entry.first_name} {entry.last_name}
                                                </span>
                                                <span className="font-mono font-bold text-[#1b4332]">
                                                    {entry.total_points} pts
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {tab === "matches" && (
                        <div className="card space-y-5">
                            <div>
                                <h2 className="font-display font-bold text-stone-900 text-xl">
                                    Smart Attendee Matchmaking
                                </h2>
                                <p className="mt-1 text-stone-500 text-sm">
                                    Save your skills and interests to compute Jaccard similarity against other registered attendees at this event.
                                </p>
                            </div>

                            <div className="gap-4 grid md:grid-cols-2">
                                <div>
                                    <label className="block mb-1 font-medium text-stone-700 text-xs">
                                        Your Skills (comma separated)
                                    </label>
                                    <input
                                        value={skills}
                                        onChange={(e) => setSkills(e.target.value)}
                                        className="bg-white px-3.5 py-2.5 border border-[#e7e2da] rounded-xl w-full text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block mb-1 font-medium text-stone-700 text-xs">
                                        Your Interests (comma separated)
                                    </label>
                                    <input
                                        value={interests}
                                        onChange={(e) => setInterests(e.target.value)}
                                        className="bg-white px-3.5 py-2.5 border border-[#e7e2da] rounded-xl w-full text-sm"
                                    />
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleFindMatches}
                                className="px-5 py-2.5 text-sm btn-primary"
                            >
                                Save Profile &amp; Find Top Matches
                            </button>

                            <div className="gap-4 grid md:grid-cols-2 pt-2">
                                {matches.map((m) => (
                                    <div
                                        key={m.user_id}
                                        className="bg-[#faf8f5] p-4 border border-[#e7e2da] rounded-xl"
                                    >
                                        <div className="flex justify-between items-center">
                                            <h3 className="font-display font-bold text-stone-900">
                                                {m.name}
                                            </h3>
                                            <span className="bg-emerald-100 px-2.5 py-0.5 rounded-full font-mono font-bold text-[#1b4332] text-xs">
                                                {m.compatibility_pct}% Match
                                            </span>
                                        </div>
                                        <p className="mt-1.5 text-stone-600 text-xs">
                                            Shared tags: {m.shared_tags.join(", ") || "None yet"}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </Layout>
    );
}
