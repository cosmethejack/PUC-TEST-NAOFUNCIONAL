import os
import psycopg2
from psycopg2.extras import execute_values
from datetime import datetime, timedelta, timezone
from database import init_db

def seed():
    init_db()
    dsn = os.getenv("DATABASE_URL", "postgresql://user:pass@db:5432/ingressosdb")
    conn = psycopg2.connect(dsn)
    try:
        with conn.cursor() as cur:
            cur.execute("TRUNCATE TABLE ingressos, reservas, eventos RESTART IDENTITY CASCADE")
            now = datetime.now(timezone.utc).replace(tzinfo=None)

            eventos = [
                ("Rock in Cloud Festival 2026", "O maior festival de tecnologia e música ao vivo.", "Arena Parque Olímpico - RJ", now + timedelta(days=30), 350.00, 50000, 50000, "🎸"),
                ("DevSummit & AI Experience", "Palestras imersivas sobre arquitetura distribuída e IA.", "Transamérica Expo - SP", now + timedelta(days=45), 220.00, 30000, 30000, "🚀"),
                ("Symphony Night — Trilhas de Cinema", "Orquestra sinfônica executando clássicos do cinema.", "Teatro Municipal - SP", now + timedelta(days=15), 180.00, 20000, 20000, "🎻"),
                ("CyberSec & FinTech Live", "Hackathon ao vivo e painéis de segurança ofensiva.", "Centro de Convenções - BH", now + timedelta(days=60), 150.00, 40000, 40000, "🔐"),
            ]
            execute_values(
                cur,
                "INSERT INTO eventos (titulo, descricao, local, data_evento, preco_unitario, capacidade_total, ingressos_disponiveis, icone) VALUES %s",
                eventos
            )

            print("[seed] Inserindo 100.000 ingressos históricos para volume realista de banco...")
            batch_size = 10000
            for start in range(1, 100001, batch_size):
                batch = [
                    (
                        f"TKT-HIST-{i:07d}",
                        None,
                        (i % 4) + 1,
                        f"Comprador Historico {i}",
                        f"{i:011d}",
                        f"cliente{i}@exemplo.com.br",
                        f"(11) 9{(i % 89999999) + 10000000}",
                        f"Av. Paulista, {i % 2000} - Sao Paulo/SP",
                        (i % 3) + 1,
                        250.0,
                        "123456",
                        now - timedelta(minutes=i % 10000)
                    )
                    for i in range(start, start + batch_size)
                ]
                execute_values(
                    cur,
                    """INSERT INTO ingressos (
                        codigo_ingresso, reserva_id, evento_id, nome_comprador, cpf, email,
                        telefone, endereco, quantidade, valor_pago, senha_acesso, emitido_em
                    ) VALUES %s""",
                    batch
                )

            cur.execute("SELECT COUNT(*) FROM ingressos")
            total = cur.fetchone()[0]
            print(f"[seed] Concluido com sucesso! Total de ingressos no banco: {total}")
        conn.commit()
    finally:
        conn.close()

if __name__ == "__main__":
    seed()
