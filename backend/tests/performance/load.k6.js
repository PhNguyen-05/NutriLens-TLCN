import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 10 },
    { duration: '20s', target: 20 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<800'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5000';
const EMAIL = __ENV.TEST_EMAIL || 'user@example.com';
const PASSWORD = __ENV.TEST_PASSWORD || 'MatKhau@123';

export default function () {
  const loginRes = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  check(loginRes, { 'login 200': (r) => r.status === 200 });

  const token = loginRes.json('accessToken');
  if (token) {
    const today = new Date().toISOString().slice(0, 10);
    const mealRes = http.get(`${BASE_URL}/api/food/meal-logs?date=${today}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    check(mealRes, { 'meal-logs 200': (r) => r.status === 200 });
  }

  sleep(0.5);
}
