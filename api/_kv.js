// Render Key Value (Redis) store for the site's small JSON documents.
// Set REDIS_URL on the service to the Key Value instance's internal connection string.
const { createClient } = require('redis');

const URL = process.env.REDIS_URL || process.env.KEY_VALUE_URL || '';
let client = null, connP = null;

function getClient() {
  if (!URL) throw new Error('REDIS_URL is not set');
  if (!client) {
    client = createClient({
      url: URL,
      socket: { connectTimeout: 5000, reconnectStrategy: r => Math.min(200 * (r + 1), 3000) },
    });
    client.on('error', () => {}); // keep a dropped socket from crashing the server
  }
  return client;
}

async function ready() {
  const c = getClient();
  if (c.isReady) return c;
  if (!connP) {
    connP = (async () => { if (!c.isOpen) await c.connect(); return c; })()
      .catch(e => { connP = null; throw e; });
  }
  return await connP;
}

async function kvGetRaw(name) { const c = await ready(); return c.get(String(name)); }
async function kvSetRaw(name, str) { const c = await ready(); await c.set(String(name), String(str)); }
async function kvDelRaw(name) { const c = await ready(); return c.del(String(name)); }

module.exports = { kvGetRaw, kvSetRaw, kvDelRaw };
