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
        "Create a 2-day National AI & Robotics Hackathon for 300 students in Bengaluru with Early Bird (Free) and Pro (499) tickets",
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
            <div className="mx-auto max-w-5xl px-4 py-10">
                <div className="mb-8 flex flex-col gap-2">
                    <span className="inline-flex w-fit items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800">
                        LangChain + Gemini Flash Agent
                    </span>
                    <h1 className="text-3xl font-bold text-gray-900">
                        Everato AI Event Copilot
                    </h1>
                    <p className="text-gray-600">
                        Orchestrate Everato with natural language. Gemini
                        automatically invokes custom LangChain tools connected to
                        the Go REST API.
                    </p>
                </div>

                <div className="mb-6 flex gap-2">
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
                            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                                mode === key
                                    ? "bg-indigo-600 text-white"
                                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                <form
                    onSubmit={handleRun}
                    className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
                >
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                        Instruction for Everato AI
                    </label>
                    <textarea
                        rows={3}
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        placeholder="e.g. Create a 2-day AI Hackathon for 250 students in Mumbai next month with Free Student and ₹499 Pro tickets..."
                        className="w-full rounded-lg border border-gray-300 p-3 text-sm focus:border-indigo-500 focus:outline-none"
                    />

                    <div className="mt-3 flex flex-wrap gap-2">
                        {examples.map((ex, i) => (
                            <button
                                key={i}
                                type="button"
                                onClick={() => setPrompt(ex)}
                                className="rounded-md bg-gray-50 px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-100"
                            >
                                Try: {ex.slice(0, 55)}...
                            </button>
                        ))}
                    </div>

                    <div className="mt-4 flex justify-end">
                        <button
                            type="submit"
                            disabled={loading || !prompt.trim()}
                            className="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                            {loading ? "Agent Thinking & Calling Tools..." : "Run AI Copilot"}
                        </button>
                    </div>
                </form>

                {error && (
                    <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {reply && (
                    <div className="mt-6 space-y-4">
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6">
                            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-emerald-800">
                                AI Copilot Response
                            </h2>
                            <p className="whitespace-pre-wrap text-sm text-gray-800">
                                {reply}
                            </p>
                        </div>

                        {toolCalls.length > 0 && (
                            <div className="rounded-xl border border-gray-200 bg-gray-50 p-6">
                                <h3 className="mb-3 text-sm font-semibold text-gray-800">
                                    LangChain Tool Calls Executed ({toolCalls.length})
                                </h3>
                                <div className="space-y-3">
                                    {toolCalls.map((tc, idx) => (
                                        <div
                                            key={idx}
                                            className="rounded-lg border border-gray-200 bg-white p-3 text-xs"
                                        >
                                            <div className="font-mono font-semibold text-indigo-700">
                                                {tc.tool}({JSON.stringify(tc.args)})
                                            </div>
                                            <pre className="mt-2 max-h-40 overflow-auto rounded bg-gray-900 p-2 text-gray-100">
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
        </Layout>
    );
}
