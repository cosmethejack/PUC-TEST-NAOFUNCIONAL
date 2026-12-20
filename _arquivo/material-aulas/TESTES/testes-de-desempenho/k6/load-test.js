import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
import { BASE_URL, DEFAULT_THRESHOLDS, randomPage } from './helpers.js';

const responseTime = new Trend('response_time_by_endpoint', true);
const errorRate = new Rate('error_rate');

export const options = {
  stages: [
    { duration: '20s', target: 100 }, // ramp-up
    { duration: '20s', target: 100 }, // sustentação
    { duration: '20s', target: 0 },  // ramp-down
  ],
  thresholds: DEFAULT_THRESHOLDS,
  tags: { test_type: 'load' },
};

export default function () {
  // Endpoint leve — health
  const healthRes = http.get(`${BASE_URL}/health`, { tags: { endpoint: 'health' } });
  check(healthRes, { 'health 200': (r) => r.status === 200 });
  responseTime.add(healthRes.timings.duration, { endpoint: 'health' });
  errorRate.add(healthRes.status !== 200);

  // Endpoint médio — listagem de usuários com paginação aleatória
  const usersRes = http.get(
    `${BASE_URL}/users?page=${randomPage()}&size=20`,
    { tags: { endpoint: 'users' } }
  );
  check(usersRes, { 'users 200': (r) => r.status === 200 });
  responseTime.add(usersRes.timings.duration, { endpoint: 'users' });
  errorRate.add(usersRes.status !== 200);

  sleep(1);
}
