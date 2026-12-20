import { sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
import { executarJornadaCompra } from './helpers.js';

const responseTime = new Trend('response_time_by_endpoint', true);
const errorRate = new Rate('error_rate');

export const options = {
  scenarios: {
    mil_compras: {
      executor: 'shared-iterations',
      vus: 75,
      iterations: 1000,
      maxDuration: '5m',
    },
  },
  thresholds: {
    error_rate: ['rate<0.05'],
    http_req_duration: ['p(95)<1500'],
  },
  tags: { test_type: 'volume_1000' },
};

export default function () {
  executarJornadaCompra(responseTime, errorRate);
  sleep(0.1);
}
