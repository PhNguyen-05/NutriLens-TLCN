/**
 * Script kiểm thử hiệu năng / tải (Non-functional Performance & Load Benchmark)
 * Đo latency (p50, p95, p99) và throughput (req/s) cho 3 API chính:
 *   1. POST /api/auth/login
 *   2. POST /api/food/scan
 *   3. GET  /api/food/meal-logs
 *
 * Chạy: npm run test:perf (trong thư mục backend/)
 */
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'perf-test-access-secret-key';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'perf-test-jwt-secret-key';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'perf-test-refresh-secret-key';

const http = require('http');
const { performance } = require('perf_hooks');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Mock AI service trước khi nạp app để đo hiệu năng tầng Express backend độc lập
const aiService = require('../../src/utils/aiService');
aiService.predictFood = async () => ({
  recognized: true,
  predictions: [{ slug: 'pho-bo', name: 'Phở bò', confidence: 95 }],
});

const app = require('../../src/app');
const User = require('../../src/models/User');
const Food = require('../../src/models/Food');
const MealLog = require('../../src/models/MealLog');
const { hashValue } = require('../../src/utils/hash');
const { signAccessToken } = require('../../src/utils/jwt');

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64'
);

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

function sendHttpRequest({ port, method, path, headers = {}, body = null }) {
  return new Promise((resolve) => {
    const start = performance.now();
    const req = http.request({ hostname: '127.0.0.1', port, path, method, headers }, (res) => {
      res.on('data', () => {});
      res.on('end', () => {
        resolve({ status: res.statusCode, durationMs: performance.now() - start });
      });
    });
    req.on('error', () => {
      resolve({ status: 0, durationMs: performance.now() - start });
    });
    if (body) req.write(body);
    req.end();
  });
}

async function runLoadScenario({ name, port, totalRequests, concurrency, buildRequest }) {
  const latencies = [];
  let errors = 0;
  let nextIndex = 0;
  const suiteStart = performance.now();

  async function worker(workerIndex) {
    while (true) {
      const i = nextIndex++;
      if (i >= totalRequests) break;
      const reqSpec = buildRequest(workerIndex);
      const res = await sendHttpRequest({ port, ...reqSpec });
      latencies.push(res.durationMs);
      if (res.status < 200 || res.status >= 400) errors += 1;
    }
  }

  await Promise.all(Array.from({ length: concurrency }, (_, workerIndex) => worker(workerIndex)));
  const totalTimeSec = (performance.now() - suiteStart) / 1000;
  latencies.sort((a, b) => a - b);

  const avgMs = latencies.reduce((acc, v) => acc + v, 0) / latencies.length;
  return {
    name,
    requests: totalRequests,
    concurrency,
    errors,
    errorRatePct: Number(((errors / totalRequests) * 100).toFixed(2)),
    throughputRps: Number((totalRequests / totalTimeSec).toFixed(2)),
    avgMs: Number(avgMs.toFixed(2)),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
  };
}

function buildMultipartImageBody(boundary) {
  const header = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="meal.png"\r\nContent-Type: image/png\r\n\r\n`
  );
  const footer = Buffer.from(`\r\n--${boundary}--\r\n`);
  return Buffer.concat([header, TINY_PNG, footer]);
}

async function main() {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  const passwordHash = await hashValue('MatKhau@123');
  const users = await Promise.all(
    Array.from({ length: 5 }, (_, idx) =>
      User.create({
        fullName: `Perf User ${idx}`,
        email: `perf.user.${idx}@nutrilens.test`,
        password: passwordHash,
        role: 'user',
        status: 'active',
        authProvider: 'local',
      })
    )
  );
  const user = users[0];
  const token = signAccessToken({ id: user._id.toString(), role: user.role });

  const food = await Food.create({
    name: 'Phở bò',
    slug: 'pho-bo',
    calories: 420,
    protein: 24,
    carbs: 52,
    fat: 12,
    status: 'active',
  });
  await MealLog.create({
    userId: user._id,
    foodId: food._id,
    foodSlug: food.slug,
    foodName: food.name,
    mealType: 'lunch',
    date: new Date().toISOString().slice(0, 10),
    servings: 1,
    calories: 420,
    protein: 24,
    carbs: 52,
    fat: 12,
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const loginPayloads = users.map((u) => JSON.stringify({ email: u.email, password: 'MatKhau@123' }));
  const boundary = '----NutriLensPerfBoundary';
  const scanBody = buildMultipartImageBody(boundary);
  const today = new Date().toISOString().slice(0, 10);

  const results = [
    await runLoadScenario({
      name: 'POST /api/auth/login',
      port,
      totalRequests: 20,
      concurrency: 5,
      buildRequest: (workerIndex) => {
        const payload = loginPayloads[workerIndex % loginPayloads.length];
        return {
          method: 'POST',
          path: '/api/auth/login',
          headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
          body: payload,
        };
      },
    }),
    await runLoadScenario({
      name: 'POST /api/food/scan',
      port,
      totalRequests: 60,
      concurrency: 10,
      buildRequest: () => ({
        method: 'POST',
        path: '/api/food/scan',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': scanBody.length,
        },
        body: scanBody,
      }),
    }),
    await runLoadScenario({
      name: 'GET /api/food/meal-logs',
      port,
      totalRequests: 100,
      concurrency: 10,
      buildRequest: () => ({
        method: 'GET',
        path: `/api/food/meal-logs?date=${today}`,
        headers: { Authorization: `Bearer ${token}` },
      }),
    }),
  ];

  console.table(results);

  const failed = results.filter((r) => r.errors > 0 || r.p95Ms > 1500);
  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  await mongod.stop();

  if (failed.length > 0) {
    console.error('Performance threshold failed for:', failed.map((f) => f.name).join(', '));
    process.exit(1);
  }
  console.log('Performance & load benchmark PASSED (0% errors, p95 within threshold).');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
