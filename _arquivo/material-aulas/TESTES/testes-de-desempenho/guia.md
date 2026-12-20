# Testes de Desempenho na Prática
**Pré-requisito:** Aula 01 — Introdução a Testes Não Funcionais

---

## Objetivo da Aula
Executar os três tipos principais de teste de desempenho (Load, Stress e Spike) sobre uma API REST real conteinerizada, monitorar métricas de infraestrutura em tempo real e produzir um laudo técnico formal com os resultados e planos de ação.

---

## Ambiente

| Componente    | Função                                  | Endereço                      |
|---------------|-----------------------------------------|-------------------------------|
| FastAPI       | API REST com banco PostgreSQL           | http://localhost:8000/docs    |
| PostgreSQL    | Banco com `max_connections=20` (limite didático) | interno                |
| k6            | Ferramenta de execução dos testes       | CLI                           |
| InfluxDB      | Recebe métricas do k6                   | http://localhost:8086         |
| Prometheus    | Coleta métricas de contêiner (cAdvisor) | http://localhost:9090         |
| Grafana       | Visualização unificada                  | http://localhost:3001         |
| cAdvisor      | Exposição de CPU, RAM e disco por contêiner | http://localhost:8081    |

### Limites intencionais dos contêineres

| Serviço | CPU  | RAM   | Configuração extra                                          |
|---------|------|-------|-------------------------------------------------------------|
| API     | 0.5  | 256 MB | 2 workers, pool_size=5, max_overflow=0, pool_timeout=0.5s  |
| DB      | 0.5  | 512 MB | max_connections=20, seed de 100.000 usuários               |

> **Por que limitar?** Para que o breaking point ocorra em faixas previsíveis (~50–70 VUs), tornando os testes repetíveis e a análise didática.
> **pool_size=5, max_overflow=0:** limite duro de 5 conexões por worker (10 no total). Com `pool_timeout=0.5s`, qualquer requisição que esperar mais de 500 ms por uma conexão livre retorna erro 500 imediatamente.
> **100k usuários no seed:** volume suficiente para que o banco trabalhe de forma realista sem inflar o tempo de inicialização.

---

## Endpoints da API

| Método | Rota            | Comportamento                           |
|--------|-----------------|-----------------------------------------|
| GET    | `/health`       | Resposta instantânea — endpoint leve    |
| GET    | `/users`        | Query paginada no banco — carga média   |
| POST   | `/users`        | Escrita no banco — pressiona pool       |

---

## Roteiro

### Bloco 1 — Preparação

**Pré-requisitos de instalação — validar antes de começar**

Cada aluno deve ter os itens abaixo instalados e funcionando na sua máquina antes da aula:

| Ferramenta | Para que serve | Verificar com |
|---|---|---|
| Docker Desktop (ou Docker Engine + Compose) | Rodar toda a infraestrutura | `docker compose version` |
| k6 | Executar os scripts de teste | `k6 version` |
| Git | Clonar/obter os arquivos da aula | `git --version` |

> Instalação do Docker: https://docs.docker.com/get-docker/
> Instalação do k6: https://grafana.com/docs/k6/latest/set-up/install-k6/

Confirme que ambos respondem no terminal antes de prosseguir. Se o Docker não estiver rodando, nada do ambiente vai subir.

---

**Abertura e contexto**
- O que mede cada tipo de teste e por que os três juntos contam a história completa
- Apresentação do ambiente e dos limites configurados
- Revisão rápida: o que é VU, RPS, p95, p99, threshold

**Subir o ambiente**
```bash
# Na pasta infra/
./setup.sh
```
- Acompanhar o build e os health checks no terminal
- Abrir Grafana (http://localhost:3001) e conferir datasources
- Acessar Swagger (http://localhost:8000/docs) e testar os endpoints manualmente
- Mostrar cAdvisor com contêineres em idle

**Walkthrough do código k6**
- Estrutura de um script: `options`, `export default function`, `check`, `sleep`
- `helpers.js`: BASE_URL, thresholds compartilhados, gerador de dados
- Como o `--out influxdb` conecta k6 ao Grafana

**Como o Grafana sabe qual teste é qual**

Cada script declara uma tag `test_type` no bloco `options`:

```js
export const options = {
  tags: { test_type: 'load' }, // 'stress' ou 'spike' nos outros scripts
  ...
};
```

O k6 cola essa tag em **todas** as métricas da execução (latência, erros, checks). Ao enviar com `--out influxdb`, cada ponto fica gravado com a tag:

```
http_req_duration,test_type=load  value=12ms
http_req_duration,test_type=stress value=842ms
```

O Grafana então usa `GROUP BY "test_type"` nas queries — o InfluxDB devolve uma série separada por valor, e cada linha do gráfico representa um tipo de teste. Rodar os três scripts em momentos diferentes dentro do mesmo intervalo de tempo faz os três aparecerem juntos no dashboard.

---

### Bloco 2 — Load Test

**Objetivo:** confirmar que a API opera de forma estável sob a carga esperada.

**Configuração:**
- 15 VUs simultâneos por 3 minutos (com 1 min de ramp-up e 1 min de ramp-down)
- Thresholds: `p(95) < 500ms`, `error_rate < 1%`
- Resultado esperado: **0% de erros**, p95 ≈ 30–40 ms — confirma o baseline saudável

**Executar:**
```bash
cd k6/
k6 run --out influxdb=http://localhost:8086/k6 load-test.js
```

**O que observar no Grafana enquanto o teste roda:**
- Tempo de resposta p(50), p(95), p(99)
- Taxa de requisições por segundo (RPS)
- CPU e RAM da API e do DB no painel do cAdvisor
- Taxa de erros (deve permanecer próxima de zero)

**Discussão em sala:**
- Os thresholds foram cumpridos? A API se comportou como esperado?
- Que métricas de infra mudam? Qual sobe primeiro, CPU ou RAM?
- Este resultado define o **baseline** — anotar os valores no laudo

---

### Bloco 3 — Stress Test

**Objetivo:** encontrar o ponto de ruptura — o teto real da API.

**Configuração:**
- Carga escala em degraus: 10 → 30 → 60 → 90 → 120 VUs (2 min cada)
- Inclui leituras e escritas simultâneas para pressionar o pool de conexões
- Thresholds mais permissivos: `p(95) < 3000ms`, `error_rate < 30%`
- Breaking point esperado: **~50–70 VUs** (pool de 10 conexões esgota; erros QueuePool 500)

**Executar:**
```bash
k6 run --out influxdb=http://localhost:8086/k6 stress-test.js
```

**O que observar:**
- Em qual faixa de VUs o p(95) começa a subir abruptamente?
- Quando os primeiros erros 500 aparecem? (pool de conexões esgotado)
- CPU da API: satura antes ou depois da memória?
- O DB chega a 100% de CPU? Conexões no limite de 20 aparecem nos logs?

**Checar logs do banco durante o teste:**
```bash
docker compose logs -f db
```

**Discussão em sala:**
- Onde está o teto? (anotar o VU count do primeiro erro)
- A recuperação após o ramp-down é limpa ou o sistema demora a estabilizar?
- O que mudaria na arquitetura para empurrar esse teto para cima?

---

### Bloco 4 — Spike Test

**Objetivo:** simular um pico repentino (Black Friday, viralização, campanha) e avaliar sobrevivência e recuperação.

**Configuração:**
- Linha de base: 5 VUs por 30s
- Pico instantâneo: 5 → 200 VUs em 10s
- Sustentação do pico: 1 minuto
- Queda: 200 → 5 VUs em 10s
- Observação da recuperação: 30s
- Resultado esperado: **~4–10% de erros** no pico, latência p95 > 800 ms, recuperação limpa após queda

**Executar:**
```bash
k6 run --out influxdb=http://localhost:8086/k6 spike-test.js
```

**O que observar:**
- Latência no momento exato do pico (o gráfico vai disparar)
- Quantas requisições são rejeitadas vs. atrasadas?
- A API retorna ao baseline depois do pico ou trava?
- RAM: o spike causa vazamento? (contêiner continua consumindo após o pico)

**Discussão em sala:**
- O sistema sobreviveu ao pico? Com que custo?
- Qual seria o plano para lidar com esse cenário em produção?
  - Escalonamento horizontal (mais réplicas)
  - Rate limiting / circuit breaker
  - Fila de requisições (ex: Kafka)
  - Connection pooling externo (ex: PgBouncer)

---

### Bloco 5 — Laudo e Encerramento

**Preenchimento do laudo**
- Abrir o template `relatorio/template-laudo.docx`
- Cada aluno (ou dupla) preenche:
  - Dados do ambiente e configuração
  - Resultados medidos nos três testes (copiar do Grafana/k6 output)
  - Análise: o que aconteceu e como foi identificado
  - Planos de ação priorizados
- Capturar prints do Grafana para inserir no documento

**Encerramento**
- Apresentação rápida dos laudos (2–3 grupos)
- Revisão das métricas-chave: p(95) é diferente de p(99), e os dois importam
- O que teria mudado se não tivéssemos os limites explícitos no Docker?
- Próximos passos: testes de disponibilidade e de resiliência

---

## Comandos de Referência

```bash
# Subir ambiente
cd infra/ && ./setup.sh

# Derrubar ambiente (remove contêineres e volumes)
cd infra/ && ./teardown.sh

# Logs em tempo real
docker compose logs -f api
docker compose logs -f db

# Executar testes k6
cd k6/
k6 run --out influxdb=http://localhost:8086/k6 load-test.js
k6 run --out influxdb=http://localhost:8086/k6 stress-test.js
k6 run --out influxdb=http://localhost:8086/k6 spike-test.js

# Ver métricas dos contêineres
docker stats
```

## Dashboards no Grafana

Os dois dashboards são provisionados automaticamente ao subir o ambiente:

- **k6 — Resultados dos Testes** — métricas de latência, RPS e erros por cenário
- **Containers — CPU, RAM e Disco** — métricas de infraestrutura via cAdvisor

Acesse Grafana → Dashboards → Browse para encontrá-los.

---

## Glossário rápido

| Termo          | Significado                                                              |
|----------------|--------------------------------------------------------------------------|
| VU             | Virtual User — usuário simulado simultâneo                               |
| RPS            | Requisições por segundo                                                  |
| p(95)          | 95% das requisições completaram abaixo desse tempo                       |
| Threshold      | Critério de aprovação/reprovação do teste                                |
| Ramp-up        | Período de aumento gradual de carga                                      |
| Breaking point | Ponto onde a degradação se torna inaceitável                             |
| Pool esgotado  | Todas as conexões disponíveis estão em uso — requisições enfileiram ou falham |
