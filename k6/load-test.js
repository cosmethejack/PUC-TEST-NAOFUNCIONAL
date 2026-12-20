import { sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
import { DEFAULT_THRESHOLDS, executarJornadaCompra } from './helpers.js';

const responseTime = new Trend('response_time_by_endpoint', true);
const errorRate = new Rate('error_rate');

export const options = {
  stages: [
    { duration: '10s', target: 25 }, // ramp-up suave
    { duration: '30s', target: 25 }, // carga nominal sustentada (25 VUs comprando simultaneamente)
    { duration: '10s', target: 0 },  // ramp-down
  ],
  thresholds: DEFAULT_THRESHOLDS,
  tags: { test_type: 'load' },
};

export default function () {
  executarJornadaCompra(responseTime, errorRate);
  sleep(1);
}
