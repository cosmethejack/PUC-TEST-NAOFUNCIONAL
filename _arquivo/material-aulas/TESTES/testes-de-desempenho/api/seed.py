import os
import psycopg2
from datetime import datetime, timezone


def seed():
    url = os.getenv("DATABASE_URL", "postgresql://user:pass@localhost:5432/testdb")
    dsn = url.replace("postgresql+asyncpg://", "postgresql://")

    conn = psycopg2.connect(dsn)
    try:
        with conn.cursor() as cur:
            cur.execute("TRUNCATE TABLE users RESTART IDENTITY")
            now = datetime.now(timezone.utc).replace(tzinfo=None)
            batch = [
                (f"Usuario {i}", f"user{i}@demo.com", now)
                for i in range(1, 100_001)
            ]
            cur.executemany(
                "INSERT INTO users (name, email, created_at) VALUES (%s, %s, %s)",
                batch,
            )
            cur.execute("SELECT COUNT(*) FROM users")
            count = cur.fetchone()[0]
            print(f"[seed] Usuarios no banco: {count}")
        conn.commit()
    finally:
        conn.close()


if __name__ == "__main__":
    seed()
