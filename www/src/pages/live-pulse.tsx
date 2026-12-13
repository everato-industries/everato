import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Layout from "../components/layout";
import { eventAPI, matchmakingAPI, pulseAPI } from "../lib/api";
import { getRegularUser } from "../lib/auth";

interface Question {
    id: string;
    author_name: string;
    question: string;
    upvotes: number;
    is_answered?: boolean;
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

export default function LivePulsePage() {
    const { slug } = useParams<{ slug: string }>();
    const [eventId, setEventId] = useState("");
    const [eventTitle, setEventTitle] = useState("Live Event");
    const [sseConnected, setSseConnected] = useState(false);
    const [tab, setTab] = useState<"qa" | "booths" | "matches">("qa");

    const [pricing, setPricing] = useState<{
        surge_multiplier: number;
        demand_tier: string;
        recent_bookings_1h: number;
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
                const ev = res.data?.event || res.data?.data || res.data;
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
                const [pRes, qRes, bRes] = await Promise.all([
                    pulseAPI.getDynamicPricing(eventId),
                    pulseAPI.getQuestions(eventId),
                    pulseAPI.getBooths(eventId),
                ]);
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
        es.addEventListener("question_added", () => loadAll());
        es.addEventListener("question_upvoted", () => loadAll());
        es.addEventListener("question_answered", () => loadAll());
        es.addEventListener("booth_visit", () => loadAll());
        es.onerror = () => setSseConnected(false);

        return () => es.close();
    }, [eventId]);

    const handleAsk = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!eventId || !newQuestion.trim()) return;
        const user = getRegularUser();
        const author = user ? `${user.firstName} ${user.lastName}`.trim() : "Attendee";
        try {
            await pulseAPI.askQuestion(eventId, newQuestion, author || "Attendee");
            setNewQuestion("");
            setStatusMsg("Question posted live to the speaker queue.");
        } catch (err: any) {
            const msg = err?.response?.data?.error || err?.response?.data?.message;
            setStatusMsg(msg || "Sign in to post a question.");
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
            setStatusMsg(res.data?.message || "Booth points collected.");
            setBoothToken("");
        } catch {
            setStatusMsg("Invalid booth token, already collected, or sign in required.");
        }
    };

    const handleFindMatches = async () => {
        if (!eventId) return;
        try {
            await matchmakingAPI.upsertProfile({
                bio: "Looking to collaborate at this event.",
                skills: skills.split(",").map((s) => s.trim()).filter(Boolean),
                interests: interests.split(",").map((s) => s.trim()).filter(Boolean),
                looking_for: "Co-builders and peers",
            });
            const res = await matchmakingAPI.getEventMatches(eventId);
            setMatches(res.data?.data || []);
            setStatusMsg("Profile saved and attendee compatibility computed.");
        } catch {
            setStatusMsg("Sign in as an attendee to find matches.");
        }
    };

    return (
        <Layout>
            <div className="bg-[#faf8f5] min-h-screen">
                <section className="bg-[#143326] border-[#1f4938] border-b text-[#faf8f5]">
                    <div className="mx-auto px-4 sm:px-6 lg:px-8 py-10 max-w-6xl">
                        <div className="flex flex-wrap justify-between items-center gap-6">
                            <div>
                                <div className="flex items-center gap-3 mb-3">
                                    <Link
                                        to={slug ? `/events/${slug}` : "/events"}
                                        className="font-mono text-[#b7c7be] hover:text-white text-xs"
                                    >
                                        Back to event
                                    </Link>
                                    <span className="inline-flex items-center gap-1.5 bg-emerald-500/20 px-2.5 py-0.5 rounded-full font-mono text-[11px] text-emerald-300">
                                        <span className={`rounded-full w-2 h-2 ${sseConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
                                        {sseConnected ? "Live stream connected" : "Connecting stream"}
                                    </span>
                                </div>
                                <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
                                    {eventTitle} Live Hub
                                </h1>
                                <p className="mt-2 max-w-2xl text-[#b7c7be] text-sm">
                                    Ask speakers questions in real time, collect booth passport points, and connect with attendees who share your skills.
                                </p>
                            </div>

                            {pricing && (
                                <div className="bg-[#0e261c] px-5 py-4 border border-[#2d6a4f] rounded-2xl min-w-[220px]">
                                    <div className="font-mono text-[10px] text-amber-400 uppercase tracking-widest">
                                        Demand pricing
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
                                        {pricing.recent_bookings_1h} bookings in the last hour
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="flex flex-wrap gap-2 mt-8">
                            {(
                                [
                                    ["qa", "01. Live session Q&A"],
                                    ["booths", "02. Booth passport"],
                                    ["matches", "03. Smart matchmaking"],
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

                <div className="mx-auto px-4 sm:px-6 lg:px-8 py-8 max-w-6xl">
                    {statusMsg && (
                        <div className="bg-emerald-50 mb-6 px-4 py-3 border border-emerald-200 rounded-xl text-emerald-900 text-sm">
                            {statusMsg}
                        </div>
                    )}

                    {tab === "qa" && (
                        <div className="card space-y-5">
                            <div>
                                <h2 className="font-display font-bold text-stone-900 text-xl">
                                    Live session Q&amp;A
                                </h2>
                                <p className="mt-1 text-stone-500 text-sm">
                                    Submit questions for the speaker and upvote questions from other attendees.
                                </p>
                            </div>

                            <form onSubmit={handleAsk} className="flex flex-col sm:flex-row gap-3">
                                <input
                                    value={newQuestion}
                                    onChange={(e) => setNewQuestion(e.target.value)}
                                    placeholder="Ask the speaker a question"
                                    className="flex-1 bg-white px-4 py-2.5 border border-[#e7e2da] rounded-xl focus:outline-none focus:border-[#1b4332] text-sm"
                                />
                                <button type="submit" className="px-6 py-2.5 text-sm btn-primary">
                                    Ask question
                                </button>
                            </form>

                            <div className="space-y-3">
                                {questions.length === 0 ? (
                                    <p className="py-6 text-stone-500 text-sm text-center">
                                        No questions yet.
                                    </p>
                                ) : (
                                    questions.map((q) => (
                                        <div
                                            key={q.id}
                                            className="flex justify-between items-center gap-4 bg-[#faf8f5] p-4 border border-[#e7e2da] rounded-xl"
                                        >
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <p className="font-medium text-stone-900 text-sm">
                                                        {q.question}
                                                    </p>
                                                    {q.is_answered && (
                                                        <span className="bg-emerald-100 px-2 py-0.5 rounded-full font-mono font-semibold text-[#1b4332] text-[10px]">
                                                            Answered
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="font-mono text-stone-500 text-xs">
                                                    Asked by {q.author_name}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleUpvote(q.id)}
                                                className="bg-white hover:bg-emerald-50 px-3.5 py-1.5 border border-[#e7e2da] rounded-lg font-mono font-semibold text-[#1b4332] text-xs transition"
                                            >
                                                Upvote ({q.upvotes})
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
                                        Booth passport
                                    </h2>
                                    <p className="mt-1 text-stone-500 text-sm">
                                        Enter the booth token shown at a sponsor or activity stall to earn points.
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
                                            No booths configured for this event yet.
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
                                        Event leaderboard
                                    </h2>
                                    <p className="mt-1 text-stone-500 text-sm">
                                        Attendees ranked by booth passport points.
                                    </p>
                                </div>
                                <div className="space-y-2">
                                    {leaderboard.length === 0 ? (
                                        <p className="py-6 text-stone-500 text-sm text-center">
                                            No booth visits recorded yet.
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
                                    Attendee matchmaking
                                </h2>
                                <p className="mt-1 text-stone-500 text-sm">
                                    Save your skills and interests to find attendees at this event with overlapping backgrounds.
                                </p>
                            </div>

                            <div className="gap-4 grid md:grid-cols-2">
                                <div>
                                    <label className="block mb-1 font-medium text-stone-700 text-xs">
                                        Your skills (comma separated)
                                    </label>
                                    <input
                                        value={skills}
                                        onChange={(e) => setSkills(e.target.value)}
                                        className="bg-white px-3.5 py-2.5 border border-[#e7e2da] rounded-xl w-full text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block mb-1 font-medium text-stone-700 text-xs">
                                        Your interests (comma separated)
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
                                Save profile and find matches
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
                                                {m.compatibility_pct}% match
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
