import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate } from 'k6/metrics';
import { BASE_URL, executarJornadaCompra } from './helpers.js';

const responseTime = new Trend('response_time_by_endpoint', true);
const errorRate = new Rate('error_rate');

export const options = {
  stages: [
    { duration: '10s', target: 10 },  // tráfego normal antes da abertura de vendas
    { duration: '5s',  target: 300 }, // PICO SÚBITO — abertura de lote de ingressos
    { duration: '20s', target: 300 }, // sustentação do pico
    { duration: '5s',  target: 10 },  // queda abrupta
    { duration: '15s', target: 10 },  // recuperação
  ],
  thresholds: {
    error_rate: ['rate<0.35'],
    http_req_duration: ['p(95)<5000'],
  },
  tags: { test_type: 'spike' },
};

export default function () {
  // 70% dos usuários consultam a vitrine freneticamente; 30% concluem o funil de compra
  if (Math.random() < 0.7) {
    const res = http.get(`${BASE_URL}/api/eventos`, { tags: { endpoint: '1_vitrine_eventos' } });
    check(res, { 'vitrine ok': (r) => r.status === 200 });
    responseTime.add(res.timings.duration, { endpoint: '1_vitrine_eventos' });
    errorRate.add(res.status >= 500);
    sleep(0.1);
  } else {
    executarJornadaCompra(responseTime, errorRate);
    sleep(0.2);
  }
}
