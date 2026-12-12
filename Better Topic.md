# Backend Task List

### 1. HTTP & API Foundations

- Create routes (GET, POST, PUT, PATCH, DELETE)
- Read params, query strings, headers, body
- Write middleware
- Validate requests
- Return a consistent response format
- Use the correct status codes
- Add a global error handler
- Version the API (`/v1`)
- Configure CORS
- Write API documentation (OpenAPI/Swagger)
- Organize code in layers (route → service → repository)

### 2. Data Modeling & Database

- Design tables from requirements
- Create one-to-one, one-to-many and many-to-many relations
- Add foreign keys, unique constraints and check constraints
- Write and run migrations
- Seed data
- Add indexes and read query plans (`EXPLAIN`)
- Fix N+1 queries
- Use transactions and rollbacks
- Use row locking (`SELECT … FOR UPDATE`)
- Use optimistic locking (version column)
- Set up connection pooling
- Choose UUID vs. auto-increment IDs
- Add timestamps (`created_at`, `updated_at`)
- Back up and restore the database

### 3. CRUD & Querying

- Create, read one, read many, update, delete
- Do partial updates (PATCH)
- Upsert
- Soft delete, restore, permanent delete
- Bulk create, update, delete
- Nested CRUD (post → comments)
- Filter (single, multiple, by date range, by status)
- Sort (any field, ascending/descending)
- Offset pagination
- Cursor pagination
- Search across multiple fields
- Full-text search
- Fuzzy search
- Autocomplete
- Faceted filters (counts per filter)

### 4. Authentication

- Register
- Hash passwords (bcrypt/argon2)
- Login / logout
- Session-based auth (stored in DB or Redis)
- JWT access token + refresh token
- Refresh token rotation
- Revoke tokens
- "Remember me"
- List active sessions/devices
- Log out from all devices
- Social login (OAuth with Google/GitHub)
- Two-factor auth (TOTP authenticator app)
- Passkeys (WebAuthn)
- API key authentication
- Service-to-service authentication

### 5. Verification & Single-Use Tokens

- Generate a secure random token/code
- Store the token hashed, with an expiry
- Verify once, then invalidate
- Email verification link
- OTP by email
- OTP by SMS
- Resend OTP with a cooldown
- Limit OTP attempts
- Password reset
- Magic link login
- Change email (verify the new address)
- Change phone (verify the new number)
- Invite link

### 6. Authorization & Multi-Tenancy

- Roles (admin, staff, user)
- Permissions (RBAC)
- Check resource ownership
- Protect routes with middleware
- Field-level access (hide fields per role)
- Create organizations/workspaces
- Invite and remove members
- Assign roles per organization
- Isolate tenant data (every query is scoped to the tenant)
- Switch organizations
- Set usage limits/quotas per tenant

### 7. User & Account Management

- View and edit profile
- Upload an avatar
- User settings and preferences
- Change password
- Deactivate / reactivate account
- Suspend / ban account
- Delete account (with a grace period)
- Track last login
- Show login history
- Export user data
- Anonymize deleted users

### 8. Security

- Validate and sanitize all input
- Prevent SQL injection
- Prevent XSS
- Add CSRF protection
- Use secure cookie flags (HttpOnly, Secure, SameSite)
- Add security headers / CSP
- Rate limit per IP, per user, per route
- Add brute-force protection and account lockout
- Add CAPTCHA
- Secure file uploads (type, size, content check)
- Keep secrets in environment variables
- Encrypt sensitive fields
- Verify webhook signatures
- Scan dependencies for vulnerabilities
- Log security events

### 9. Files & Media

- Upload a single file
- Upload multiple files
- Validate type, size, content
- Store files locally
- Store files in S3-compatible storage
- Presigned upload URL (upload direct to storage)
- Presigned download URL (private files)
- Public vs. private files
- Delete and replace files
- Generate thumbnails / resize images
- Compress images
- Chunked / resumable upload
- Track upload progress
- Storage quota per user
- Auto-delete expired files
- Serve files through a CDN
- Transcode video (via a job)

### 10. Background Jobs & Scheduling

- Set up a job queue (BullMQ / Celery / similar)
- Move slow work into a job
- Retry with backoff
- Handle failed jobs / dead-letter queue
- Prioritize jobs
- Track job status
- Cancel jobs
- Delay jobs (run later)
- Cron / recurring jobs
- Clean up expired sessions, tokens and files
- Run multiple workers safely

### 11. Email, SMS & Notifications

- Send email via a provider (SMTP / Resend / SendGrid)
- Email templates with dynamic data
- Send email through the queue
- Handle bounces and failures
- Unsubscribe link
- Send SMS via a provider
- Validate international phone numbers
- Create in-app notifications
- Unread count
- Mark one / all as read
- Notification preferences per channel
- Web push notifications
- Send bulk notifications through the queue
- Log delivery status

### 12. Real-Time & Chat

- WebSocket connection with authentication
- Server-Sent Events
- Rooms / channels
- Broadcast events
- Redis pub/sub across multiple servers
- Handle reconnects
- Online / offline presence
- Typing indicator
- One-to-one chat
- Group chat
- Message history with cursor pagination
- Delivery and read receipts
- Edit / delete messages
- Send attachments
- Block / mute / report users
- Real-time notifications
- Live dashboard updates

### 13. Payments, Wallets & Subscriptions

- Integrate a payment gateway (Chapa / Telebirr / Stripe)
- Start a payment
- Verify payment on the server
- Handle payment webhooks
- Prevent duplicate payments (idempotency key)
- Handle failed / cancelled payments
- Full and partial refunds
- Transaction history
- Generate invoices and receipts
- Create a wallet
- Wallet deposit / withdraw / transfer (as a transaction)
- Double-entry ledger
- Reconcile payments with the provider
- Subscription plans
- Free trial
- Recurring billing
- Upgrade / downgrade
- Cancel / expire / grace period
- Restrict access by plan
- Coupons and discounts
- Tax calculation

### 14. Business Logic: Orders, Inventory, Booking

- Model statuses as a state machine (order, booking, approval)
- Allow only valid status transitions
- Cart (add, remove, update quantity)
- Checkout
- Create an order inside a transaction
- Reserve stock without overselling
- Release reservations on expiry
- Cancel an order
- Process returns and refunds
- Product variants
- Generate available time slots
- Prevent double booking
- Reschedule / cancel a booking
- Handle time zones
- Waiting list
- Approval workflow (approve / reject)
- Calculate prices, fees, commissions
- Enforce limits and quotas

### 15. Webhooks & External APIs

- Receive webhooks
- Verify the webhook signature
- Deduplicate webhook events
- Process webhooks in a job
- Send webhooks to others
- Retry outgoing webhooks
- Log webhook events
- Call external APIs with a timeout
- Retry external calls
- Circuit breaker / fallback
- Handle third-party rate limits
- Maps API (geocoding, distance)
- Calendar API
- Telegram bot

### 16. Import, Export & Documents

- Import CSV / Excel with validation
- Detect duplicates on import
- Report import errors per row
- Import large files through a job
- Export CSV / Excel
- Generate a PDF (invoice, certificate, report)
- Stream large exports
- Scheduled reports

### 17. Admin, Audit & Moderation

- Admin dashboard stats
- Manage users (search, suspend, change role)
- Manage content (approve, hide, delete)
- Report system (users report content)
- Moderation queue
- Audit log (who did what, when)
- Admin action history
- Feature flags
- System settings stored in the database
- Maintenance mode
- Support tickets

### 18. Caching & Performance

- Cache with Redis
- Cache-aside pattern
- Cache expiration
- Cache invalidation on update
- HTTP caching headers (ETag, Cache-Control)
- Response compression
- Cache counters (likes, views)
- Paginate everything
- Optimize slow queries
- Load test

### 19. Testing

- Unit test business logic
- Integration test API endpoints
- Set up a test database
- Generate test data (factories)
- Mock external APIs
- Test authentication and permissions
- Test concurrent requests (race conditions)
- Test webhooks
- Run tests in CI

### 20. Logging & Monitoring

- Structured logging
- Request ID / trace ID
- Error tracking (Sentry)
- Health check endpoint
- Uptime monitoring
- Metrics (requests, errors, latency)
- Alerts
- Log retention

### 21. Deployment & Operations

- Separate environments (dev, staging, prod)
- Environment variables
- Dockerfile
- Docker Compose (app + DB + Redis)
- Deploy to a VPS / cloud
- Nginx reverse proxy
- Domain, DNS, SSL
- CI/CD pipeline (GitHub Actions)
- Run migrations in production
- Automated backups
- Rollback a bad deploy
- Graceful shutdown
- Zero-downtime deploy

### 22. AI Integration

- Call an AI API
- Stream AI responses
- Structured (JSON) output
- Store conversation history
- Track token usage and cost
- Rate limit AI usage per user
- Embeddings and vector search
- RAG (question answering over documents)
- Tool calling
- Fallback provider

### 23. Scaling & Architecture (later)

- Run multiple app instances behind a load balancer
- Stateless servers (sessions in Redis)
- Database read replicas
- Message broker (RabbitMQ / Kafka)
- Event-driven communication
- Modular monolith
- Split into services
- Distributed locks
- Eventual consistency
- Database sharding

### 24. System Design Exercises

- Design a URL shortener
- Design an OTP / auth service
- Design a file storage service (like Google Drive)
- Design an e-commerce checkout
- Design a ticket / seat booking system
- Design a chat app
- Design a notification service
- Design a news feed
- Design a ride-hailing app
- Design a payment wallet
- Design a rate limiter
- Design a job queue

---

