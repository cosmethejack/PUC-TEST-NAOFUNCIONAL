// Teste de Confiabilidade — o banco cai no meio do uso normal.
//
// A carga é a NORMAL (15 usuários, como no Load Test do Encontro 2).
// Enquanto este teste roda, o script demo-falha-banco.sh derruba o Postgres por 15 segundos
// e depois liga de novo. O k6 só mede; quem provoca a falha é o script.
//
// Requisitos verificados (exercicios/requisitos-pizzaexpress.md):
//   REQ-01  disponibilidade mínima de 99,5%
//   REQ-02  /health deve dizer a verdade sobre o estado do sistema
//   REQ-06  com o banco fora: responder 503 e se recuperar sozinho quando ele voltar
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8000';

const disponibilidade = new Rate('disponibilidade_users');   // % de /users que respondeu 200
const respostas500 = new Counter('respostas_500');           // falha "feia" (erro interno)
const respostas503 = new Counter('respostas_503');           // falha "educada" (o que o REQ-06 pede)
const healthMentiu = new Counter('health_ok_com_banco_fora'); // /health 200 enquanto /users falha

export const options = {
  stages: [
    { duration: '15s', target: 15 },   // sobe para a carga normal
    { duration: '2m', target: 15 },    // mantém (a falha acontece aqui dentro)
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    // REQ-01: 99,5% de disponibilidade. Com 15 s de banco fora numa janela de 2,5 min,
    // espera-se reprovar: é o ponto da aula (15 s fora = ~90% nessa janela).
    disponibilidade_users: ['rate>=0.995'],
  },
  tags: { test_type: 'confiabilidade' },
};

export default function () {
  // 1) A rota que depende do banco
  const users = http.get(`${BASE_URL}/users?page=1&size=10`, {
    tags: { endpoint: 'users' },
    timeout: '5s',
  });
  const ok = users.status === 200;
  disponibilidade.add(ok);
  if (users.status === 500) respostas500.add(1);
  if (users.status === 503) respostas503.add(1);
  check(users, { 'users 200': (r) => r.status === 200 });

  // 2) O health check que um balanceador de carga usaria
  const health = http.get(`${BASE_URL}/health`, { tags: { endpoint: 'health' }, timeout: '5s' });
  check(health, { 'health 200': (r) => r.status === 200 });
  if (!ok && health.status === 200) healthMentiu.add(1);

  sleep(0.5);
}
