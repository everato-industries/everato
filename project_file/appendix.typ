= Appendix: Quick Start Guide <appendix>

== For Developers

*Clone the repository:*
```bash
git clone https://github.com/everato-industries/everato.git
cd everato
```

*Set up environment:*
```bash
cp .env.example .env
```

*Start development services (PostgreSQL, Kafka):*
```bash
make db
```

*Run migrations:*
```bash
make migrate-up
```

*Start backend server with hot reload:*
```bash
make dev
```

*Start frontend development server (in separate terminal):*
```bash
make frontend-dev
```

*Start Python AI Event Copilot service (in separate terminal):*
```bash
make ai-dev
```

== For Production Deployment

*Build the single binary:*
```bash
make build
```

*The binary includes everything:*
```bash
./bin/everato
```

*Or with custom config:*
```bash
./bin/everato -config /path/to/config.yaml
```

== For End Users

1. Download the Everato binary for your platform (Linux/Windows/macOS)

2. Download the configuration template

3. Set up your PostgreSQL database

4. Configure database connection in `config.yaml`

5. Run: `./everato`

6. Access the application at `http://localhost:8080`

== System Requirements

*Minimum Requirements:*
- CPU: 1 core
- RAM: 512 MB
- Disk: 100 MB
- OS: Linux, Windows, macOS

*Recommended Requirements:*
- CPU: 2+ cores
- RAM: 2 GB
- Disk: 1 GB
- OS: Linux (Ubuntu 20.04+ or similar)

*Database Requirements:*
- PostgreSQL 15+
- 1 GB storage minimum

== Environment Variables

Essential configuration variables:

```bash
# Database Configuration
DATABASE_URL=postgresql://user:pass@localhost:5432/everato

# JWT Secret (use a strong random string)
JWT_SECRET=your-super-secret-jwt-key-here

# Server Configuration
PORT=8080
HOST=0.0.0.0

# Email Configuration (optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password

# AI Event Copilot Configuration (optional)
GEMINI_API_KEY=your-gemini-api-key
AI_SERVICE_URL=http://localhost:8001

# Payment Configuration (optional)
STRIPE_API_KEY=your-stripe-api-key
STRIPE_WEBHOOK_SECRET=your-webhook-secret
```

== API Documentation

*Base URL:* `http://localhost:8080/api/v1`

*Authentication:* Bearer token in Authorization header

*Example Request:*
```bash
curl -X GET http://localhost:8080/api/v1/events/all \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

== Support and Resources

- *GitHub Repository:* #link("https://github.com/everato-industries/everato")
- *Issue Tracker:* #link("https://github.com/everato-industries/everato/issues")
- *Email:* support\@everato.dev
