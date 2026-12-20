import asyncio
import os

import asyncpg


async def seed():
    url = os.getenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/testdb")
    dsn = url.replace("postgresql+asyncpg://", "postgresql://")

    conn = await asyncpg.connect(dsn)
    try:
        await conn.execute("DROP TABLE IF EXISTS pedidos")
        await conn.execute("DROP TABLE IF EXISTS usuarios")

        await conn.execute("""
            CREATE TABLE usuarios (
                id         SERIAL PRIMARY KEY,
                username   VARCHAR(50)  UNIQUE NOT NULL,
                email      VARCHAR(150) UNIQUE NOT NULL,
                password   VARCHAR(100) NOT NULL,
                role       VARCHAR(10)  NOT NULL DEFAULT 'user',
                created_at TIMESTAMP    NOT NULL DEFAULT NOW()
            )
        """)

        await conn.execute("""
            CREATE TABLE pedidos (
                id         SERIAL PRIMARY KEY,
                user_id    INTEGER      NOT NULL REFERENCES usuarios(id),
                pizza      VARCHAR(100) NOT NULL,
                quantidade INTEGER      NOT NULL,
                total      FLOAT        NOT NULL,
                created_at TIMESTAMP    NOT NULL DEFAULT NOW()
            )
        """)

        # Senhas em plaintext — VULNERABILIDADE V4 intencional para a aula
        usuarios = [
            ("admin",       "admin@pizzaexpress.com",  "admin123", "admin"),
            ("joao.silva",  "joao@email.com",          "pizza123", "user"),
            ("maria.souza", "maria@email.com",         "beatriz42","user"),
            ("pedro.alves", "pedro@email.com",         "123456",   "user"),
            ("ana.costa",   "ana@email.com",           "senha123", "user"),
        ]
        await conn.executemany(
            "INSERT INTO usuarios (username, email, password, role) VALUES ($1, $2, $3, $4)",
            usuarios,
        )

        pizzas = ["Margherita", "Calabresa", "Frango com Catupiry", "Portuguesa", "Quatro Queijos"]
        pedidos = [
            (2, "Calabresa",             2, 79.80),
            (2, "Margherita",            1, 35.90),
            (3, "Quatro Queijos",        1, 42.50),
            (3, "Portuguesa",            2, 83.00),
            (4, "Frango com Catupiry",   1, 38.90),
            (4, "Calabresa",             3, 119.70),
            (5, "Margherita",            2, 71.80),
            (5, "Quatro Queijos",        1, 42.50),
            (2, "Portuguesa",            1, 41.50),
            (3, "Frango com Catupiry",   2, 77.80),
        ]
        await conn.executemany(
            "INSERT INTO pedidos (user_id, pizza, quantidade, total) VALUES ($1, $2, $3, $4)",
            pedidos,
        )

        u_count = await conn.fetchval("SELECT COUNT(*) FROM usuarios")
        p_count = await conn.fetchval("SELECT COUNT(*) FROM pedidos")
        print(f"[seed] Usuarios: {u_count} | Pedidos: {p_count}")
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(seed())
