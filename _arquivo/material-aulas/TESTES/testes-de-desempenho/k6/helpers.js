export const BASE_URL = __ENV.BASE_URL || 'http://localhost:8000';

export const DEFAULT_THRESHOLDS = {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<500', 'p(99)<1000'],
};

export function randomUser() {
  const suffix = Math.random().toString(36).substring(2, 9);
  return {
    name: `Usuario ${suffix}`,
    email: `test_${suffix}_${Date.now()}@demo.com`,
  };
}

export function randomPage(max = 50) {
  return Math.ceil(Math.random() * max);
}
