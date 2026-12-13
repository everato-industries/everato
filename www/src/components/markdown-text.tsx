import React from "react";

function renderInline(text: string): React.ReactNode[] {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
            return (
                <strong key={idx} className="font-semibold text-stone-900">
                    {part.slice(2, -2)}
                </strong>
            );
        }
        if (part.startsWith("`") && part.endsWith("`")) {
            return (
                <code
                    key={idx}
                    className="bg-stone-200/70 px-1.5 py-0.5 rounded font-mono text-xs text-stone-900"
                >
                    {part.slice(1, -1)}
                </code>
            );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

export default function MarkdownText({ content }: { content: string }) {
    const lines = content.split("\n");
    return (
        <div className="space-y-1.5 text-sm text-stone-800 leading-relaxed">
            {lines.map((line, i) => {
                const trimmed = line.trim();
                if (!trimmed) {
                    return <div key={i} className="h-1.5" />;
                }
                if (trimmed.startsWith("### ")) {
                    return (
                        <h4 key={i} className="pt-2 font-display font-bold text-stone-900 text-base">
                            {renderInline(trimmed.slice(4))}
                        </h4>
                    );
                }
                if (trimmed.startsWith("## ")) {
                    return (
                        <h3 key={i} className="pt-2 font-display font-bold text-stone-900 text-lg">
                            {renderInline(trimmed.slice(3))}
                        </h3>
                    );
                }
                if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                    return (
                        <div key={i} className="flex items-start gap-2 pl-2">
                            <span className="mt-2 bg-[#1b4332] rounded-full w-1.5 h-1.5 shrink-0" />
                            <span>{renderInline(trimmed.slice(2))}</span>
                        </div>
                    );
                }
                return <p key={i}>{renderInline(line)}</p>;
            })}
        </div>
    );
}
