import { getFirestore } from 'firebase-admin/firestore';
import { initializeApp, cert } from 'firebase-admin/app';
import { createRequire } from 'module';
import { readFileSync } from 'fs';

const sa = JSON.parse(readFileSync('/Volumes/ALMACEN MAC/OPEN GRAVITY SAEPE/OpenGravity/service-account.json', 'utf8'));
initializeApp({ credential: cert(sa) });
const db = getFirestore();

async function clear(sessionId: string) {
  const ref = db.collection('sessions').doc(sessionId).collection('messages');
  const snap = await ref.get();
  console.log(`Found ${snap.size} messages in session '${sessionId}'`);
  if (snap.size > 0) {
    const batch = db.batch();
    snap.docs.forEach(d => batch.delete(d.ref));
    await batch.commit();
    console.log(`✅ Cleared ${snap.size} messages`);
  }
  process.exit(0);
}
clear('local_cli_user').catch(e => { console.error(e.message); process.exit(1); });
