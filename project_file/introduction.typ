= INTRODUCTION <introduction>

#set page(numbering: "1")
#counter(page).update(1)

In recent years, the process of organizing and managing events has increasingly shifted to digital platforms. However, most existing event management solutions are either tightly coupled to proprietary cloud services, impose recurring subscription or per-ticket fees, or lack flexibility for customization and self-hosting. This creates significant challenges for educational institutions, non-profit organizations, community groups, and developers who require full control over their data, infrastructure, and deployment environments.

The Everato project aims to address these challenges by providing a modern, open-source event management platform that emphasizes simplicity, portability, and user ownership. The primary objective of this project is to design and implement a full-stack system that allows users to create, manage, and participate in events while maintaining high performance, strong security, and ease of deployment. Unlike conventional platforms that rely on complex multi-service architectures, Everato is built with a unique single-binary deployment model, ensuring that the entire application can be run with minimal setup and operational overhead.

This project explores the practical application of modern software engineering principles, including modular architecture, separation of concerns, type-safe database access, and secure authentication mechanisms. The system integrates a high-performance backend developed in Go with a modern, responsive frontend built using React and TypeScript, demonstrating how contemporary web technologies can be combined to create scalable and maintainable real-world applications.

Through Everato, the project also aims to provide educational value by serving as a reference implementation for full-stack development, backend system design, and DevOps-friendly deployment strategies. The platform is designed not only as a functional event management solution but also as a learning-oriented project that showcases best practices in API design, database management, security, and system observability.

Overall, Everato represents an effort to rethink event management software from the perspectives of developer experience, deployment simplicity, and user freedom, offering a flexible and transparent alternative to existing commercial platforms.

#pagebreak()

== Everato - Modern Event Management Platform

Everato is a comprehensive, open-source event management platform designed to revolutionize how organizations and individuals create, manage, and host events. Built with modern technologies and a focus on simplicity and portability, Everato provides a complete solution for event creation, ticketing, user management, and analytics - all packaged into a single, self-contained binary file.

=== What is Everato?

Everato is a full-stack event management system that combines the speed of a Go-based backend, the interactivity of a React 19 + TypeScript frontend, and the intelligence of a Python FastAPI + LangChain AI Copilot sidecar. The platform handles everything from multi-step event creation and ticketing to Pay-at-Venue / instant checkout, HMAC-SHA256 signed QR code passes, browser-based gate check-in, real-time Live Pulse attendee engagement (SSE), and cryptographic certificate verification.

=== Key Capabilities

- *Multi-Step Event Management:* 4-step guided event builder with customizable schedules, ticket tiers, fallback cover banners, and full CRUD lifecycle management.

- *Ticketing & Flexible Checkout:* Tiered ticketing with Pay-at-Venue / Manual Reference and Instant Test Mode checkout, plus admin booking confirmation.

- *HMAC-SHA256 QR Passes & Gate Check-In:* Tamper-proof QR codes signed with HMAC-SHA256, verified via live browser camera scanning (`jsQR`) or manual Ticket ID + attendee name fallback with duplicate-entry prevention.

- *AI Event Copilot (LangChain + Gemini Flash):* Dedicated Python microservice with Server-Sent Events (SSE) token and tool-call streaming, enabling organizers to create full events and inspect analytics from a single natural-language prompt.

- *Live Pulse Hub (Real-Time SSE):* Real-time attendee Q&A with speaker/host moderation (`Mark Answered`), dynamic surge pricing (`1x`–`1.5x`), gamified Sponsor & Activity Booth Passports, and smart attendee matchmaking.

- *Multi-Role RBAC & Host Console:* Separate attendee and organizer JWT sessions with Super Admin, Admin, Organizer, and Staff roles for box office, team, and gate operations.

- *Cryptographic Certificate Verifier:* Public `/verify` endpoint for validating attendee participation certificates.

- *RESTful API & Single-Binary Core:* Clean API architecture with the compiled React UI, SQL migrations, and templates embedded directly into the Go binary.

=== Vision and Mission

The mission of Everato is to democratize event management by providing a powerful, enterprise-grade platform that anyone can deploy and use without vendor lock-in or expensive subscriptions. Whether you're organizing a small community meetup, a professional conference, or a large-scale festival, Everato provides all the tools you need in a single, portable package.
