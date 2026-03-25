import admin from 'firebase-admin';
import { config } from '../config.js';
import { resolve } from 'path';
import { existsSync } from 'fs';

// Initialize Firebase Admin
const serviceAccountPath = resolve(process.cwd(), config.googleCredentialsPath);
const envCredentials = process.env.GOOGLE_CREDENTIALS_JSON;

if (envCredentials) {
  try {
    const parsedCredentials = JSON.parse(envCredentials);
    admin.initializeApp({
      credential: admin.credential.cert(parsedCredentials)
    });
    console.log('Firebase initialized from GOOGLE_CREDENTIALS_JSON environment variable.');
  } catch (e: any) {
    console.error('CRITICAL: Failed to parse GOOGLE_CREDENTIALS_JSON:', e.message);
    admin.initializeApp();
  }
} else if (existsSync(serviceAccountPath)) {
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccountPath)
  });
  console.log('Firebase initialized from local service-account file.');
} else {
  console.error(`CRITICAL: Firebase service account file not found at ${serviceAccountPath}`);
  console.warn('The agent will attempt to use Application Default Credentials (ADC) if available.');
  admin.initializeApp();
}


export const db = admin.firestore();

export interface ChatMessage {
  id?: string;
  session_id: string;
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  tool_calls?: string | null;
  tool_call_id?: string | null;
  created_at?: admin.firestore.FieldValue | admin.firestore.Timestamp;
}

export async function createSession(sessionId: string) {
  const sessionRef = db.collection('sessions').doc(sessionId);
  const doc = await sessionRef.get();
  
  if (!doc.exists) {
    await sessionRef.set({
      created_at: admin.firestore.FieldValue.serverTimestamp(),
      updated_at: admin.firestore.FieldValue.serverTimestamp()
    });
  }
}

export async function saveMessage(msg: ChatMessage) {
  const sessionRef = db.collection('sessions').doc(msg.session_id);
  const messagesRef = sessionRef.collection('messages');
  
  const messageData = {
    role: msg.role,
    content: msg.content || null,
    tool_calls: msg.tool_calls || null,
    tool_call_id: msg.tool_call_id || null,
    created_at: admin.firestore.FieldValue.serverTimestamp()
  };

  await messagesRef.add(messageData);
  
  // Update session updated_at
  await sessionRef.update({
    updated_at: admin.firestore.FieldValue.serverTimestamp()
  });
}

export async function getSessionMessages(sessionId: string): Promise<ChatMessage[]> {
  const messagesRef = db.collection('sessions').doc(sessionId).collection('messages');
  const snapshot = await messagesRef.orderBy('created_at', 'asc').get();
  
  return snapshot.docs.map(doc => {
    const data = doc.data();
    return {
      session_id: sessionId,
      role: data.role,
      content: data.content,
      tool_calls: data.tool_calls,
      tool_call_id: data.tool_call_id,
      created_at: data.created_at
    } as ChatMessage;
  });
}

// Dummy init function for compatibility with index.ts
export async function initDb() {
  console.log('Connected to Firebase Firestore.');
}
