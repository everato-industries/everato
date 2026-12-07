import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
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
    const [eventTitle, setEventTitle] = useState("Live Event Command Center");
    const [tab, setTab] = useState<"seats" | "qa" | "booths" | "matches">("seats");

    const [seats, setSeats] = useState<Record<string, SeatLock>>({});
    const [pricing, setPricing] = useState<{
        surge_multiplier: number;
        demand_tier: string;
        utilization_pct: number;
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

        // Connect to Live Pulse SSE stream
        const base =
            import.meta.env.VITE_API_URL || "http://localhost:8080/api/v1";
        const es = new EventSource(`${base}/pulse/events/${eventId}/stream`);
        es.addEventListener("seat_locked", () => loadAll());
        es.addEventListener("seat_released", () => loadAll());
        es.addEventListener("question_added", () => loadAll());
        es.addEventListener("question_upvoted", () => loadAll());
        es.addEventListener("booth_visit", () => loadAll());

        return () => es.close();
    }, [eventId]);

    const handleToggleSeat = async (label: string) => {
        if (!eventId) return;
        setStatusMsg("");
        try {
            if (seats[label]) {
                await pulseAPI.unlockSeat(eventId, label);
                setStatusMsg(`Released lock on seat ${label}`);
            } else {
                await pulseAPI.lockSeat(eventId, label);
                setStatusMsg(`Locked seat ${label} for 5 minutes`);
            }
        } catch (err: unknown) {
            setStatusMsg(
                err instanceof Error ? err.message : "Seat action failed"
            );
        }
    };

    const handleAsk = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!eventId || !newQuestion.trim()) return;
        try {
            await pulseAPI.askQuestion(eventId, newQuestion, "Attendee");
            setNewQuestion("");
        } catch {
            setStatusMsg("Sign in to post questions");
        }
    };

    const handleUpvote = async (qid: string) => {
        if (!eventId) return;
        try {
            await pulseAPI.upvoteQuestion(eventId, qid);
        } catch {
            setStatusMsg("Already upvoted or sign in required");
        }
    };

    const handleScanBooth = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!eventId || !boothToken.trim()) return;
        try {
            const res = await pulseAPI.scanBooth(eventId, boothToken.trim());
            setStatusMsg(res.data?.message || "Points collected!");
            setBoothToken("");
        } catch {
            setStatusMsg("Invalid booth token or already visited");
        }
    };

    const handleFindMatches = async () => {
        if (!eventId) return;
        try {
            await matchmakingAPI.upsertProfile({
                bio: "Looking to collaborate!",
                skills: skills.split(",").map((s) => s.trim()),
                interests: interests.split(",").map((s) => s.trim()),
                looking_for: "Co-builders & peers",
            });
            const res = await matchmakingAPI.getEventMatches(eventId);
            setMatches(res.data?.data || []);
            setStatusMsg("Updated profile & computed Jaccard matches!");
        } catch {
            setStatusMsg("Sign in to use Attendee Matchmaking");
        }
    };

    return (
        <Layout>
            <div className="mx-auto max-w-6xl px-4 py-8">
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                            LIVE PULSE SSE CONNECTED
                        </span>
                        <h1 className="mt-2 text-2xl font-bold text-gray-900">
                            {eventTitle} — Live Command Center
                        </h1>
                    </div>

                    {pricing && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-right">
                            <div className="text-xs font-semibold uppercase text-amber-700">
                                Dynamic Surge Pricing ({pricing.demand_tier})
                            </div>
                            <div className="text-2xl font-bold text-amber-900">
                                {pricing.surge_multiplier}x
                            </div>
                            <div className="text-xs text-amber-700">
                                {pricing.utilization_pct}% capacity filled
                            </div>
                        </div>
                    )}
                </div>

                {statusMsg && (
                    <div className="mb-4 rounded-lg bg-indigo-50 px-4 py-2 text-sm text-indigo-800">
                        {statusMsg}
                    </div>
                )}

                <div className="mb-6 flex flex-wrap gap-2 border-b border-gray-200 pb-3">
                    {(
                        [
                            ["seats", "Real-Time Seat Map"],
                            ["qa", "Live Session Q&A"],
                            ["booths", "Booth Passport & Leaderboard"],
                            ["matches", "Smart Matchmaking"],
                        ] as const
                    ).map(([k, label]) => (
                        <button
                            key={k}
                            type="button"
                            onClick={() => setTab(k)}
                            className={`rounded-lg px-4 py-2 text-sm font-medium ${
                                tab === k
                                    ? "bg-indigo-600 text-white"
                                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {tab === "seats" && (
                    <div className="rounded-xl border border-gray-200 bg-white p-6">
                        <h2 className="mb-4 text-lg font-semibold">
                            Interactive Venue Seat Map (5-Min Distributed Lock)
                        </h2>
                        <div className="grid grid-cols-8 gap-2">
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
                                            className={`rounded-lg border py-3 text-xs font-semibold transition ${
                                                isBooked
                                                    ? "cursor-not-allowed bg-red-100 text-red-700 border-red-300"
                                                    : isLocked
                                                    ? "bg-amber-100 text-amber-800 border-amber-400"
                                                    : "bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
                                            }`}
                                        >
                                            {label}
                                            <div className="text-[10px] font-normal">
                                                {isBooked
                                                    ? "Booked"
                                                    : isLocked
                                                    ? "Held"
                                                    : "Free"}
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </div>
                )}

                {tab === "qa" && (
                    <div className="space-y-4">
                        <form onSubmit={handleAsk} className="flex gap-2">
                            <input
                                value={newQuestion}
                                onChange={(e) => setNewQuestion(e.target.value)}
                                placeholder="Ask the speaker a question..."
                                className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm"
                            />
                            <button
                                type="submit"
                                className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
                            >
                                Ask
                            </button>
                        </form>

                        <div className="space-y-2">
                            {questions.map((q) => (
                                <div
                                    key={q.id}
                                    className="flex items-center justify-between rounded-lg border border-gray-200 bg-white p-4"
                                >
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">
                                            {q.question}
                                        </p>
                                        <span className="text-xs text-gray-500">
                                            Asked by {q.author_name}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleUpvote(q.id)}
                                        className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700"
                                    >
                                        ▲ {q.upvotes}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {tab === "booths" && (
                    <div className="grid gap-6 md:grid-cols-2">
                        <div className="rounded-xl border border-gray-200 bg-white p-6">
                            <h2 className="mb-3 text-lg font-semibold">
                                Scan Booth QR Passport
                            </h2>
                            <form onSubmit={handleScanBooth} className="flex gap-2">
                                <input
                                    value={boothToken}
                                    onChange={(e) => setBoothToken(e.target.value)}
                                    placeholder="Paste BOOTH-... token"
                                    className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                />
                                <button
                                    type="submit"
                                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
                                >
                                    Claim
                                </button>
                            </form>
                            <div className="mt-4 space-y-2">
                                {booths.map((b) => (
                                    <div
                                        key={b.id}
                                        className="rounded-lg border border-gray-100 bg-gray-50 p-3 text-sm"
                                    >
                                        <div className="font-semibold">
                                            {b.name} (+{b.points} pts)
                                        </div>
                                        <div className="font-mono text-xs text-gray-500">
                                            Token: {b.qr_token}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="rounded-xl border border-gray-200 bg-white p-6">
                            <h2 className="mb-3 text-lg font-semibold">
                                Live Event Leaderboard
                            </h2>
                            <div className="space-y-2">
                                {leaderboard.map((entry, idx) => (
                                    <div
                                        key={entry.user_id}
                                        className="flex items-center justify-between rounded-lg bg-gray-50 px-4 py-2 text-sm"
                                    >
                                        <span>
                                            #{idx + 1} {entry.first_name}{" "}
                                            {entry.last_name}
                                        </span>
                                        <span className="font-bold text-indigo-700">
                                            {entry.total_points} pts
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {tab === "matches" && (
                    <div className="rounded-xl border border-gray-200 bg-white p-6">
                        <h2 className="mb-4 text-lg font-semibold">
                            Smart Attendee Matchmaking (Jaccard Similarity)
                        </h2>
                        <div className="grid gap-4 md:grid-cols-2">
                            <input
                                value={skills}
                                onChange={(e) => setSkills(e.target.value)}
                                placeholder="Skills (comma separated)"
                                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                            <input
                                value={interests}
                                onChange={(e) => setInterests(e.target.value)}
                                placeholder="Interests (comma separated)"
                                className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={handleFindMatches}
                            className="mt-4 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white"
                        >
                            Save Profile & Find Top Matches
                        </button>

                        <div className="mt-6 grid gap-4 md:grid-cols-2">
                            {matches.map((m) => (
                                <div
                                    key={m.user_id}
                                    className="rounded-lg border border-gray-200 p-4"
                                >
                                    <div className="flex items-center justify-between">
                                        <h3 className="font-semibold">{m.name}</h3>
                                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                                            {m.compatibility_pct}% Match
                                        </span>
                                    </div>
                                    <p className="mt-1 text-xs text-gray-600">
                                        Shared: {m.shared_tags.join(", ") || "None"}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </Layout>
    );
}
