import { useState } from "react";
import Layout from "../components/layout";
import MarkdownText from "../components/markdown-text";
import { aiCopilotAPI } from "../lib/api";

interface ToolCallLog {
    tool: string;
    args: Record<string, unknown>;
    output: string;
}

export default function AICopilotPage() {
    const [prompt, setPrompt] = useState("");
    const [mode, setMode] = useState<"generate" | "copilot" | "analytics">(
        "generate"
    );
    const [loading, setLoading] = useState(false);
    const [statusText, setStatusText] = useState("");
    const [reply, setReply] = useState("");
    const [toolCalls, setToolCalls] = useState<ToolCallLog[]>([]);
    const [error, setError] = useState("");

    const examples = [
        "Create a 2-day National AI & Robotics Hackathon for 300 students in Bengaluru with Free Student (200) and Pro Pass 499 (100) tickets",
        "List all upcoming events and check their dynamic surge pricing",
        "Summarize our current dashboard analytics and attendance velocity",
    ];

    const handleRun = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!prompt.trim()) return;
        setLoading(true);
        setStatusText("Connecting to AI Copilot...");
        setError("");
        setReply("");
        setToolCalls([]);

        try {
            await aiCopilotAPI.stream(mode, prompt, {
                onStatus: (msg) => setStatusText(msg),
                onToolCall: (tc) => setToolCalls((prev) => [...prev, tc]),
                onToken: (text) => setReply((prev) => prev + text),
                onError: (errMsg) => setError(errMsg),
                onDone: () => setStatusText(""),
            });
        } catch (err: unknown) {
            const msg =
                err instanceof Error ? err.message : "Failed to reach AI service";
            setError(msg);
        } finally {
            setLoading(false);
            setStatusText("");
        }
    };

    return (
        <Layout>
            <div className="bg-[#faf8f5] min-h-screen py-10">
                <div className="mx-auto px-4 max-w-5xl">
                    <div className="mb-8">
                        <span className="inline-flex items-center bg-emerald-900/10 px-3 py-1 rounded-full font-mono font-semibold text-[#1b4332] text-xs uppercase tracking-wider">
                            LangChain + Gemini Flash Agent (Streaming)
                        </span>
                        <h1 className="mt-2 font-display font-bold text-stone-900 text-3xl">
                            Everato AI Event Copilot
                        </h1>
                        <p className="mt-1 text-stone-600 text-sm">
                            Orchestrate Everato with natural language. Tool calls and responses stream in real time.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-6">
                        {(
                            [
                                ["generate", "One-Prompt Event Creator"],
                                ["copilot", "Full Ops Copilot"],
                                ["analytics", "Analytics Q&A"],
                            ] as const
                        ).map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => setMode(key)}
                                className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                                    mode === key
                                        ? "bg-[#1b4332] text-white"
                                        : "bg-[#f3efea] text-stone-700 hover:bg-[#e7e2da]"
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <form onSubmit={handleRun} className="card">
                        <label className="block mb-2 font-medium text-stone-700 text-sm">
                            Instruction for Everato AI
                        </label>
                        <textarea
                            rows={3}
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            placeholder="Create a 2-day AI Hackathon for 250 students in Mumbai with Free Student and Pro tickets"
                            className="bg-white p-3 border border-[#e7e2da] rounded-xl focus:outline-none focus:border-[#1b4332] w-full text-sm"
                        />

                        <div className="flex flex-wrap gap-2 mt-3">
                            {examples.map((ex, i) => (
                                <button
                                    key={i}
                                    type="button"
                                    onClick={() => setPrompt(ex)}
                                    className="bg-[#f3efea] hover:bg-[#e7e2da] px-3 py-1 rounded-lg text-stone-700 text-xs transition"
                                >
                                    Try: {ex.slice(0, 55)}...
                                </button>
                            ))}
                        </div>

                        <div className="flex justify-between items-center gap-3 mt-4">
                            <span className="font-mono text-stone-500 text-xs">
                                {statusText}
                            </span>
                            <button
                                type="submit"
                                disabled={loading || !prompt.trim()}
                                className="px-6 py-2.5 text-sm btn-primary disabled:opacity-50"
                            >
                                {loading ? "Streaming..." : "Run AI Copilot"}
                            </button>
                        </div>
                    </form>

                    {error && (
                        <div className="bg-rose-50 mt-6 p-4 border border-rose-200 rounded-xl text-rose-700 text-sm">
                            {error}
                        </div>
                    )}

                    {(reply || toolCalls.length > 0) && (
                        <div className="space-y-4 mt-6">
                            {reply && (
                                <div className="bg-emerald-50 p-6 border border-emerald-200 rounded-2xl">
                                    <h2 className="mb-2 font-mono font-semibold text-[#1b4332] text-xs uppercase tracking-wide">
                                        AI Copilot Response
                                    </h2>
                                    <MarkdownText content={reply} />
                                </div>
                            )}

                            {toolCalls.length > 0 && (
                                <div className="card">
                                    <h3 className="mb-3 font-semibold text-stone-800 text-sm">
                                        LangChain Tool Calls Executed ({toolCalls.length})
                                    </h3>
                                    <div className="space-y-3">
                                        {toolCalls.map((tc, idx) => (
                                            <div
                                                key={idx}
                                                className="bg-[#faf8f5] p-3 border border-[#e7e2da] rounded-xl text-xs"
                                            >
                                                <div className="font-mono font-semibold text-[#1b4332]">
                                                    {tc.tool}({JSON.stringify(tc.args)})
                                                </div>
                                                <pre className="bg-[#143326] mt-2 p-2.5 rounded-lg max-h-40 overflow-auto text-emerald-100">
                                                    {tc.output}
                                                </pre>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </Layout>
    );
}
