import { useState } from "react";
import Layout from "../components/layout";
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
        setError("");
        setReply("");
        setToolCalls([]);

        try {
            let res;
            if (mode === "generate") {
                res = await aiCopilotAPI.generateEvent(prompt);
            } else if (mode === "analytics") {
                res = await aiCopilotAPI.analyticsAsk(prompt);
            } else {
                res = await aiCopilotAPI.copilot(prompt);
            }
            const data = res.data?.data;
            setReply(data?.reply || "Done.");
            setToolCalls(data?.tool_calls || []);
        } catch (err: unknown) {
            const msg =
                err instanceof Error ? err.message : "Failed to reach AI service";
            setError(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Layout>
            <div className="bg-[#faf8f5] min-h-screen py-10">
                <div className="mx-auto px-4 max-w-5xl">
                    <div className="mb-8">
                        <span className="inline-flex items-center bg-emerald-900/10 px-3 py-1 rounded-full font-mono font-semibold text-[#1b4332] text-xs uppercase tracking-wider">
                            LangChain + Gemini Flash Agent
                        </span>
                        <h1 className="mt-2 font-display font-bold text-stone-900 text-3xl">
                            Everato AI Event Copilot
                        </h1>
                        <p className="mt-1 text-stone-600 text-sm">
                            Orchestrate Everato with natural language. Gemini automatically invokes custom LangChain tools connected to the Go REST API.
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
                            placeholder="e.g. Create a 2-day AI Hackathon for 250 students in Mumbai next month with Free Student and ₹499 Pro tickets..."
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

                        <div className="flex justify-end mt-4">
                            <button
                                type="submit"
                                disabled={loading || !prompt.trim()}
                                className="px-6 py-2.5 text-sm btn-primary disabled:opacity-50"
                            >
                                {loading
                                    ? "Agent Thinking & Calling Tools..."
                                    : "Run AI Copilot"}
                            </button>
                        </div>
                    </form>

                    {error && (
                        <div className="bg-rose-50 mt-6 p-4 border border-rose-200 rounded-xl text-rose-700 text-sm">
                            {error}
                        </div>
                    )}

                    {reply && (
                        <div className="space-y-4 mt-6">
                            <div className="bg-emerald-50 p-6 border border-emerald-200 rounded-2xl">
                                <h2 className="mb-2 font-mono font-semibold text-[#1b4332] text-xs uppercase tracking-wide">
                                    AI Copilot Response
                                </h2>
                                <p className="text-stone-800 text-sm whitespace-pre-wrap">
                                    {reply}
                                </p>
                            </div>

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
