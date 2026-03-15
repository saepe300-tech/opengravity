import { createClient } from '@libsql/client';
import { config } from '../config.js';

export const db = createClient({
  url: `file:${config.dbPath}`,
});

// Initialize database schema
export async function initDb() {
  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('system', 'user', 'assistant', 'tool')),
      content TEXT,
      tool_calls TEXT, -- JSON stored here if any
      tool_call_id TEXT, -- ID of the tool call if this message is a tool response
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(session_id) REFERENCES sessions(id)
    );

    CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id);
  `);
}

export interface ChatMessage {
  id?: number;
  session_id: string;
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: string | null;
  tool_call_id?: string | null;
  created_at?: string;
}

export async function createSession(sessionId: string) {
  await db.execute({
    sql: `INSERT OR IGNORE INTO sessions (id) VALUES (?)`,
    args: [sessionId]
  });
}

export async function saveMessage(msg: ChatMessage) {
  return await db.execute({
    sql: `INSERT INTO messages (session_id, role, content, tool_calls, tool_call_id) VALUES (?, ?, ?, ?, ?)`,
    args: [
      msg.session_id,
      msg.role,
      msg.content || null,
      msg.tool_calls || null,
      msg.tool_call_id || null
    ]
  });
}

export async function getSessionMessages(sessionId: string): Promise<ChatMessage[]> {
  const rs = await db.execute({
    sql: `SELECT * FROM messages WHERE session_id = ? ORDER BY id ASC`,
    args: [sessionId]
  });
  
  return rs.rows as unknown as ChatMessage[];
}
