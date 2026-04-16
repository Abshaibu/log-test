/**
 * log-test
 * Emits 50 structured log entries every 5 minutes to stdout.
 * Each entry carries the real-time timestamp of when it was created.
 * Logs are written to stdout so any hosting platform (PipeOps, Railway, Render, etc.)
 * picks them up automatically via its runtime/application log viewer.
 */

const ENTRIES_PER_BATCH = 50;
const BATCH_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

const LEVELS = ['INFO', 'INFO', 'INFO', 'WARN', 'ERROR']; // weighted towards INFO

const SERVICES = ['api', 'auth', 'db', 'cache', 'queue', 'mailer', 'scheduler'];

const LOG_TEMPLATES = [
  (svc) => `[${svc}] Request received — method=GET path=/health`,
  (svc) => `[${svc}] Request received — method=POST path=/api/v1/events`,
  (svc) => `[${svc}] Response sent — status=200 latency=${rand(10, 250)}ms`,
  (svc) => `[${svc}] Response sent — status=201 latency=${rand(5, 80)}ms`,
  (svc) => `[${svc}] Response sent — status=204 latency=${rand(2, 30)}ms`,
  (svc) => `[${svc}] Database query executed — table=users duration=${rand(1, 120)}ms rows=${rand(1, 500)}`,
  (svc) => `[${svc}] Database query executed — table=events duration=${rand(5, 300)}ms rows=${rand(0, 1000)}`,
  (svc) => `[${svc}] Cache hit — key=session:${randomHex(8)} ttl=${rand(60, 3600)}s`,
  (svc) => `[${svc}] Cache miss — key=user:${rand(1000, 9999)} fetching from db`,
  (svc) => `[${svc}] Job enqueued — type=email_notification jobId=${randomHex(12)}`,
  (svc) => `[${svc}] Job completed — type=report_generation duration=${rand(200, 5000)}ms`,
  (svc) => `[${svc}] Job failed — type=webhook_dispatch attempt=${rand(1, 3)} retrying in ${rand(5, 60)}s`,
  (svc) => `[${svc}] Connection pool — active=${rand(1, 20)} idle=${rand(0, 10)} waiting=${rand(0, 5)}`,
  (svc) => `[${svc}] Memory usage — heapUsed=${rand(40, 200)}MB heapTotal=${rand(200, 512)}MB rss=${rand(60, 300)}MB`,
  (svc) => `[${svc}] CPU usage — user=${rand(0, 80)}% system=${rand(0, 20)}%`,
  (svc) => `[${svc}] Rate limit applied — ip=${randomIP()} limit=100 remaining=${rand(0, 99)}`,
  (svc) => `[${svc}] Auth token validated — userId=${rand(1000, 99999)} scope=read:write`,
  (svc) => `[${svc}] Auth token rejected — reason=expired ip=${randomIP()}`,
  (svc) => `[${svc}] File upload started — size=${rand(10, 50000)}KB contentType=application/octet-stream`,
  (svc) => `[${svc}] File upload complete — fileId=${randomHex(16)} duration=${rand(100, 3000)}ms`,
  (svc) => `[${svc}] Outbound HTTP request — url=https://api.example.com/webhook status=${pick([200, 201, 400, 500])} latency=${rand(30, 800)}ms`,
  (svc) => `[${svc}] Config reloaded — source=env keys=${rand(10, 50)}`,
  (svc) => `[${svc}] Health check passed — db=ok cache=ok queue=ok`,
  (svc) => `[${svc}] Health check degraded — db=ok cache=timeout queue=ok`,
  (svc) => `[${svc}] Session created — sessionId=${randomHex(20)} userId=${rand(1000, 99999)}`,
  (svc) => `[${svc}] Session expired — sessionId=${randomHex(20)} age=${rand(10, 1440)}min`,
  (svc) => `[${svc}] Email dispatched — to=user${rand(1, 999)}@example.com template=welcome messageId=${randomHex(10)}`,
  (svc) => `[${svc}] Email bounced — to=invalid${rand(1, 99)}@gone.io reason=mailbox_full`,
  (svc) => `[${svc}] Feature flag evaluated — flag=dark_mode userId=${rand(1000, 99999)} result=${pick(['enabled', 'disabled'])}`,
  (svc) => `[${svc}] Audit log — action=user.login actorId=${rand(1000, 99999)} ip=${randomIP()} success=true`,
  (svc) => `[${svc}] Audit log — action=settings.update actorId=${rand(1000, 99999)} field=password`,
  (svc) => `[${svc}] Payment processed — orderId=${randomHex(14)} amount=${rand(5, 500)}.${rand(10, 99)} currency=USD`,
  (svc) => `[${svc}] Payment failed — orderId=${randomHex(14)} reason=card_declined retryable=false`,
  (svc) => `[${svc}] Webhook received — source=stripe event=payment_intent.succeeded`,
  (svc) => `[${svc}] Webhook received — source=github event=push ref=refs/heads/main commits=${rand(1, 10)}`,
  (svc) => `[${svc}] Unhandled exception — Error: ECONNREFUSED 127.0.0.1:5432 at TCPConnectWrap`,
  (svc) => `[${svc}] Graceful shutdown initiated — signal=SIGTERM`,
  (svc) => `[${svc}] Worker started — workerId=${rand(1, 8)} pid=${rand(1000, 65000)}`,
  (svc) => `[${svc}] Worker idle — workerId=${rand(1, 8)} waiting for jobs`,
  (svc) => `[${svc}] Cron trigger fired — job=cleanup_old_sessions next_run=+5m`,
  (svc) => `[${svc}] Migration applied — version=20260416_add_indexes duration=${rand(50, 2000)}ms`,
  (svc) => `[${svc}] Search index updated — collection=products documents=${rand(1, 500)} duration=${rand(20, 400)}ms`,
  (svc) => `[${svc}] Third-party API error — provider=sendgrid status=429 retryAfter=${rand(1, 60)}s`,
  (svc) => `[${svc}] Third-party API ok — provider=twilio messageId=SM${randomHex(16)}`,
  (svc) => `[${svc}] Batch job started — type=monthly_report records=${rand(1000, 100000)}`,
  (svc) => `[${svc}] Batch job finished — type=monthly_report duration=${rand(1, 60)}s errors=${rand(0, 5)}`,
  (svc) => `[${svc}] Disk usage — path=/data used=${rand(10, 90)}% free=${rand(10, 200)}GB`,
  (svc) => `[${svc}] TLS certificate check — domain=app.example.com expires_in=${rand(1, 365)}days`,
  (svc) => `[${svc}] Deployment detected — version=v${rand(1, 5)}.${rand(0, 20)}.${rand(0, 99)} environment=production`,
  (svc) => `[${svc}] Log batch complete — entries=${ENTRIES_PER_BATCH} next_batch_in=5min`,
];

// ─── Helpers ───────────────────────────────────────────────────────────────────

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomHex(len) {
  return [...Array(len)].map(() => Math.floor(Math.random() * 16).toString(16)).join('');
}

function randomIP() {
  return `${rand(1, 254)}.${rand(0, 255)}.${rand(0, 255)}.${rand(1, 254)}`;
}

function timestamp() {
  return new Date().toISOString();
}

function levelFor(template, service) {
  const msg = template(service);
  if (msg.includes('failed') || msg.includes('exception') || msg.includes('error') || msg.includes('Error') || msg.includes('bounced') || msg.includes('rejected')) return 'ERROR';
  if (msg.includes('degraded') || msg.includes('timeout') || msg.includes('retry') || msg.includes('Rate limit') || msg.includes('warn')) return 'WARN';
  return 'INFO';
}

// ─── Core ──────────────────────────────────────────────────────────────────────

function emitBatch() {
  // Shuffle templates so each batch feels distinct
  const shuffled = [...LOG_TEMPLATES].sort(() => Math.random() - 0.5);

  for (let i = 0; i < ENTRIES_PER_BATCH; i++) {
    const template = shuffled[i % shuffled.length];
    const service = pick(SERVICES);
    const message = template(service);
    const level = levelFor(template, service);
    const ts = timestamp(); // real-time timestamp at the moment this line executes

    // Standard structured log line — picked up verbatim by platform log viewers
    const line = `${ts} [${level}] ${message}`;

    if (level === 'ERROR') {
      console.error(line);
    } else {
      console.log(line);
    }
  }
}

// ─── Entry point ───────────────────────────────────────────────────────────────

console.log(`${timestamp()} [INFO] [scheduler] Log generator started — emitting ${ENTRIES_PER_BATCH} entries every ${BATCH_INTERVAL_MS / 60000} minutes`);

// Emit the first batch immediately so there's output right on startup
emitBatch();

// Then repeat on the interval
setInterval(emitBatch, BATCH_INTERVAL_MS);
