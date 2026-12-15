= Technologies Used <technologies>

Everato leverages a carefully selected technology stack that balances performance, developer experience, and maintainability.

== Backend Technologies

=== Go (Golang) 1.24+
The core backend is written in Go, chosen for:
- *Exceptional Performance:* Native compilation, efficient memory usage (~20–50 MB RAM), fast execution
- *Built-in Concurrency:* Goroutines and channels for handling concurrent requests and SSE streams
- *Strong Type System:* Compile-time error detection reduces runtime bugs
- *Rich Standard Library:* `crypto/hmac`, `crypto/sha256`, `embed.FS`, and HTTP server primitives
- *Single Binary Deployment:* Cross-compile to any platform with no runtime dependencies

=== PostgreSQL 15+ & pgxpool
The primary database system providing:
- *ACID Compliance:* Strong data consistency guarantees for bookings and check-ins
- *Connection Pooling:* Concurrent query execution via `pgx/v5/pgxpool`
- *Advanced Features:* JSONB support, UUID primary keys, and relational integrity
- *Open Source:* Free, well-documented, and widely supported

=== SQLC
Type-safe SQL query generation:
- *Compile-Time Safety:* SQL errors caught before runtime
- *Zero Overhead:* No ORM abstraction layer
- *Full Type Safety:* Strongly typed query parameters and results
- *Developer Experience:* IDE autocomplete for all database operations
- *SQL Performance:* Direct SQL execution without ORM overhead

=== Gorilla Mux & Middlewares
Lightweight HTTP router and middleware chain:
- *Composable Routing:* Modular subrouters for public, attendee, and admin RBAC endpoints
- *Middleware Chain:* CORS, Request ID, structured logging, JWT auth guards, and timeouts
- *SSE Streaming:* Persistent HTTP event streams for Live Pulse Q&A and booth updates

=== JWT & HMAC-SHA256 Signing
Stateless authentication and cryptographic pass verification:
- *JWT Authentication:* Separate attendee and organizer sessions with role-based claims
- *HMAC-SHA256 QR Payloads:* Tamper-proof ticket QR codes and verifiable certificates
- *Zero Session Overhead:* Fast, stateless verification at the gate scanner

== AI & Real-Time Stack

=== Python FastAPI & LangChain
Dedicated AI Copilot microservice (`ai-service` on port `:8001`):
- *LangChain Tool Agent:* Custom tools (`create_event_in_everato`, `list_events_in_everato`, `get_event_analytics`) calling the Go REST API
- *Google Gemini Flash:* Natural-language understanding to extract schedules, venues, and ticket tiers from a single prompt
- *SSE Token & Tool Streaming:* `StreamingResponse` streams reasoning tokens and live tool execution results directly to the Host Console

== Frontend Technologies

=== React 19+
Modern UI library:
- *Component-Based:* Reusable, maintainable UI components with `lucide-react` iconography
- *QR & Camera Integration:* `react-qr-code` pass rendering and `jsQR` live browser camera barcode scanning
- *Real-Time UI:* Native `EventSource` and `fetch` stream readers for Live Pulse and AI Copilot

=== TypeScript 5+
Type-safe JavaScript:
- *Static Typing:* Catch errors during development
- *Better IDE Support:* Enhanced autocomplete and refactoring
- *Self-Documenting:* Types serve as inline documentation
- *Scalability:* Easier to maintain large codebases

=== Vite
Next-generation build tool:
- *Lightning Fast:* Instant server start and hot module replacement
- *Modern Architecture:* Native ES modules support
- *Optimized Builds:* Efficient production bundling
- *Plugin Ecosystem:* Extensible with plugins

=== TailwindCSS
Utility-first CSS framework:
- *Rapid Development:* Build interfaces quickly
- *Consistency:* Design system built-in
- *Performance:* Minimal CSS in production
- *Customization:* Fully configurable design tokens

=== React Router
Client-side routing:
- *Single Page Application:* Smooth navigation without page reloads
- *Nested Routes:* Complex route hierarchies
- *Code Splitting:* Load routes on demand
- *Browser History:* Clean URLs with HTML5 history API

== DevOps and Tools

=== Docker (Optional)
Containerization for development:
- *Consistent Environments:* Same setup across all machines
- *Isolated Dependencies:* PostgreSQL, Kafka in containers
- *Easy Setup:* One command to start all services

=== Make
Build automation:
- *Simple Commands:* `make dev`, `make build`, `make test`
- *Cross-Platform:* Works on Linux, macOS, Windows (with WSL)
- *Documented Targets:* Self-documenting build system

=== Git
Version control:
- *Collaboration:* Work together with team members
- *History:* Track all changes over time
- *Branching:* Parallel development workflows

=== GitHub Actions (Planned)
Continuous integration:
- *Automated Testing:* Run tests on every commit
- *Automated Builds:* Create release binaries automatically
- *Code Quality:* Linting and formatting checks

== Monitoring and Observability

=== Prometheus (Planned)
Metrics collection:
- *Time Series Database:* Track metrics over time
- *Powerful Queries:* PromQL for complex analysis
- *Alerting:* Set up alerts for critical conditions

=== Grafana (Planned)
Visualization platform:
- *Beautiful Dashboards:* Visualize system metrics
- *Real-Time Monitoring:* Live data updates
- *Alerting Integration:* Visual alerts and notifications

=== Structured Logging
Application logging:
- *JSON Format:* Machine-readable log entries
- *Context Propagation:* Trace requests across services
- *Log Levels:* Debug, info, warning, error, fatal
- *Log Aggregation:* Easy to collect and analyze logs
