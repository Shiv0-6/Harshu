"""Conversation memory — stores chat history and enables context retrieval."""
import json
import os
import re
import sqlite3
import time
import uuid
from contextlib import contextmanager

DB_PATH = os.environ.get("MEMORY_DB_PATH", "/data/memory.db")


@contextmanager
def _db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    with _db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS conversations (
                id TEXT PRIMARY KEY,
                model TEXT NOT NULL,
                messages TEXT NOT NULL,
                summary TEXT,
                approved INTEGER DEFAULT 0,
                created_at REAL NOT NULL,
                updated_at REAL NOT NULL
            )
        """)
        conn.execute("""
            CREATE VIRTUAL TABLE IF NOT EXISTS conversations_fts
            USING fts5(id UNINDEXED, content, tokenize='porter ascii')
        """)


def _extract_text(messages: list) -> str:
    """Flatten message list to searchable text."""
    parts = []
    for m in messages:
        role = m.get("role", "")
        content = m.get("content", "")
        if role and content:
            parts.append(f"{role}: {content}")
    return " ".join(parts)


def _make_summary(messages: list) -> str:
    """Create a short summary from first user message."""
    for m in messages:
        if m.get("role") == "user":
            text = m.get("content", "")
            return text[:120] + ("..." if len(text) > 120 else "")
    return "Conversation"


def save_conversation(model: str, messages: list) -> dict:
    cid = str(uuid.uuid4())
    now = time.time()
    text = _extract_text(messages)
    summary = _make_summary(messages)
    with _db() as conn:
        conn.execute(
            "INSERT INTO conversations VALUES (?,?,?,?,?,?,?)",
            (cid, model, json.dumps(messages), summary, 0, now, now),
        )
        conn.execute(
            "INSERT INTO conversations_fts VALUES (?,?)",
            (cid, text),
        )
    return {"id": cid, "summary": summary, "created_at": now}


def list_conversations(limit: int = 50, approved_only: bool = False) -> list:
    with _db() as conn:
        query = "SELECT * FROM conversations"
        if approved_only:
            query += " WHERE approved = 1"
        query += " ORDER BY updated_at DESC LIMIT ?"
        rows = conn.execute(query, (limit,)).fetchall()
    result = []
    for r in rows:
        messages = json.loads(r["messages"])
        result.append({
            "id": r["id"],
            "model": r["model"],
            "summary": r["summary"],
            "approved": bool(r["approved"]),
            "message_count": len(messages),
            "created_at": r["created_at"],
            "updated_at": r["updated_at"],
        })
    return result


def get_conversation(cid: str) -> dict | None:
    with _db() as conn:
        row = conn.execute("SELECT * FROM conversations WHERE id = ?", (cid,)).fetchone()
    if not row:
        return None
    return {
        "id": row["id"],
        "model": row["model"],
        "messages": json.loads(row["messages"]),
        "summary": row["summary"],
        "approved": bool(row["approved"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def search_conversations(query: str, limit: int = 5) -> list:
    """Full-text search across all conversations."""
    # Sanitize query for FTS5
    clean = re.sub(r"[^\w\s]", " ", query).strip()
    if not clean:
        return []
    terms = " OR ".join(f'"{w}"' for w in clean.split()[:8])
    with _db() as conn:
        rows = conn.execute(
            """
            SELECT c.* FROM conversations c
            JOIN conversations_fts fts ON c.id = fts.id
            WHERE conversations_fts MATCH ?
            ORDER BY c.updated_at DESC
            LIMIT ?
            """,
            (terms, limit),
        ).fetchall()
    result = []
    for r in rows:
        messages = json.loads(r["messages"])
        result.append({
            "id": r["id"],
            "model": r["model"],
            "summary": r["summary"],
            "messages": messages,
            "approved": bool(r["approved"]),
            "created_at": r["created_at"],
        })
    return result


def set_approved(cid: str, approved: bool) -> bool:
    with _db() as conn:
        cur = conn.execute(
            "UPDATE conversations SET approved = ?, updated_at = ? WHERE id = ?",
            (1 if approved else 0, time.time(), cid),
        )
    return cur.rowcount > 0


def delete_conversation(cid: str) -> bool:
    with _db() as conn:
        cur = conn.execute("DELETE FROM conversations WHERE id = ?", (cid,))
        conn.execute("DELETE FROM conversations_fts WHERE id = ?", (cid,))
    return cur.rowcount > 0


def export_as_dataset(format: str = "alpaca") -> list:
    """Convert approved conversations to fine-tuning format."""
    with _db() as conn:
        rows = conn.execute(
            "SELECT * FROM conversations WHERE approved = 1 ORDER BY created_at",
        ).fetchall()

    entries = []
    for r in rows:
        messages = json.loads(r["messages"])
        if format == "chat":
            # Keep as chat format — filter system messages from actual turns
            turns = [m for m in messages if m.get("role") in ("user", "assistant")]
            if len(turns) >= 2:
                entries.append({"conversations": messages})
        else:
            # Alpaca: pair each user+assistant exchange
            i = 0
            while i < len(messages) - 1:
                if messages[i].get("role") == "user" and messages[i + 1].get("role") == "assistant":
                    entries.append({
                        "instruction": messages[i]["content"],
                        "input": "",
                        "output": messages[i + 1]["content"],
                    })
                    i += 2
                else:
                    i += 1
    return entries


def get_memory_context(query: str, max_turns: int = 3) -> str:
    """Build a context string from past relevant conversations to inject into prompt."""
    relevant = search_conversations(query, limit=max_turns)
    if not relevant:
        return ""

    parts = ["[Memory: Relevant past conversations]"]
    for conv in relevant:
        msgs = conv["messages"]
        # Take only last user+assistant pair from each conversation
        for i in range(len(msgs) - 1, 0, -1):
            if msgs[i].get("role") == "assistant" and msgs[i - 1].get("role") == "user":
                parts.append(
                    f'User previously asked: "{msgs[i-1]["content"][:200]}"\n'
                    f'You answered: "{msgs[i]["content"][:300]}"'
                )
                break
    return "\n\n".join(parts)
