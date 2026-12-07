import { Link } from "react-router-dom";

export default function Footer() {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="bg-[#143326] border-[#1b4332] border-t w-full text-[#e7e2da]">
            <div className="mx-auto px-4 sm:px-6 lg:px-8 py-14 w-full max-w-7xl">
                <div className="gap-10 grid grid-cols-1 md:grid-cols-4">
                    {/* Brand Section */}
                    <div className="md:col-span-2">
                        <Link
                            to="/"
                            className="inline-flex items-center space-x-3"
                        >
                            <div className="flex justify-center items-center bg-[#faf8f5] rounded-xl w-9 h-9 font-display font-bold text-[#143326] text-lg">
                                E
                            </div>
                            <span className="font-display font-bold text-[#faf8f5] text-2xl">
                                Everato
                            </span>
                        </Link>
                        <p className="mt-4 max-w-md text-[#b7c7be] text-sm leading-relaxed">
                            A portable, self-hostable event management &amp;
                            ticketing engine. Built for communities,
                            conferences, and organizers who own their data.
                        </p>
                    </div>

                    <div>
                        <h3 className="font-mono font-semibold text-[#d97706] text-xs uppercase tracking-widest">
                            Explore
                        </h3>
                        <ul className="space-y-3 mt-4 text-sm">
                            <li>
                                <Link
                                    to="/events"
                                    className="text-[#d6e2db] hover:text-white transition-colors"
                                >
                                    All Events
                                </Link>
                            </li>
                            <li>
                                <Link
                                    to="/dashboard"
                                    className="text-[#d6e2db] hover:text-white transition-colors"
                                >
                                    My Passes &amp; QR
                                </Link>
                            </li>
                            <li>
                                <Link
                                    to="/auth/register"
                                    className="text-[#d6e2db] hover:text-white transition-colors"
                                >
                                    Create Account
                                </Link>
                            </li>
                        </ul>
                    </div>

                    <div>
                        <h3 className="font-mono font-semibold text-[#d97706] text-xs uppercase tracking-widest">
                            Operations
                        </h3>
                        <ul className="space-y-3 mt-4 text-sm">
                            <li>
                                <Link
                                    to="/admin"
                                    className="text-[#d6e2db] hover:text-white transition-colors"
                                >
                                    Host Command Console
                                </Link>
                            </li>
                            <li>
                                <Link
                                    to="/create-event"
                                    className="text-[#d6e2db] hover:text-white transition-colors"
                                >
                                    Publish New Event
                                </Link>
                            </li>
                        </ul>
                    </div>
                </div>

                <div className="flex sm:flex-row flex-col justify-between items-center mt-12 pt-8 border-[#234d3b] border-t text-[#9cb3a7] text-xs">
                    <p className="font-mono">
                        © {currentYear} EVERATO // PORTABLE SINGLE-BINARY EVENT
                        ENGINE
                    </p>
                    <div className="flex items-center space-x-6 mt-4 sm:mt-0">
                        <span className="inline-flex items-center gap-1.5">
                            <span className="bg-emerald-400 rounded-full w-2 h-2" />
                            PostgreSQL + Go + React
                        </span>
                    </div>
                </div>
            </div>
        </footer>
    );
}
