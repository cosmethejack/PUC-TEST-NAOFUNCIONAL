import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { BASE_URL, DEFAULT_THRESHOLDS, randomUser, randomPage } from './helpers.js';

// Teste de Resistência (Soak / Endurance):
// a carga NORMAL (a mesma do teste de carga) mantida por muito tempo.
// A pergunta não é "aguenta o volume?", e sim "continua igual depois de horas no ar?".
// Em produção um soak roda de 4 a 24 horas. Para a aula, o padrão é 10 minutos;
// para um soak de verdade:  k6 run -e DURACAO=2h soak-test.js
const DURACAO = __ENV.DURACAO || '10m';

const errorRate = new Rate('error_rate');
const responseTime = new Trend('response_time_by_endpoint', true);

export const options = {
  stages: [
    { duration: '30s', target: 15 },  // sobe até a carga normal
    { duration: DURACAO, target: 15 }, // e fica nela por muito tempo
    { duration: '30s', target: 0 },    // desce
  ],
  // Mesmos critérios do teste de carga: se a carga é normal, a exigência também é.
  thresholds: DEFAULT_THRESHOLDS,
  tags: { test_type: 'soak' },
};

export default function () {
  // Leitura (como no teste de carga)
  const listRes = http.get(
    `${BASE_URL}/users?page=${randomPage()}&size=20`,
    { tags: { endpoint: 'users_list' } }
  );
  check(listRes, { 'list ok': (r) => r.status === 200 });
  responseTime.add(listRes.timings.duration, { endpoint: 'users_list' });
  errorRate.add(listRes.status >= 500);

  // Escrita: ao longo do tempo a tabela cresce. É isso que um soak quer revelar:
  // o que piora sozinho com o tempo (tabela maior, memória que não volta, conexões presas).
  const createRes = http.post(
    `${BASE_URL}/users`,
    JSON.stringify(randomUser()),
    { headers: { 'Content-Type': 'application/json' }, tags: { endpoint: 'users_create' } }
  );
  check(createRes, { 'create aceito': (r) => [201, 409, 422].includes(r.status) });
  responseTime.add(createRes.timings.duration, { endpoint: 'users_create' });
  errorRate.add(createRes.status >= 500);

  sleep(1);
}
