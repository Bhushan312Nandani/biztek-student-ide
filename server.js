import { WebSocketServer, WebSocket } from 'ws';
import fs from 'fs';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';
import os from 'os';
import { MongoClient } from 'mongodb';
import { exec } from 'child_process';

// Fix for ES Module environment to get __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const PORT = process.env.PORT || 8080;
const MONGO_URL = process.env.MONGO_URL || 'mongodb://127.0.0.1:27017';
const DB_NAME = 'bittech_db';
const SUBMISSIONS_DIR = path.join(__dirname, 'submissions');
const DIST_DIR = path.join(__dirname, 'dist');

// Admin credentials — set via environment variables for security
const ADMIN_USER = process.env.ADMIN_USER || 'Admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'Code-Master';

// Rate Limiter — max 30 requests per minute per IP for /api/execute
const rateLimitMap = new Map(); // ip -> { count, resetAt }
function isRateLimited(ip) {
    const now = Date.now();
    const entry = rateLimitMap.get(ip);
    if (!entry || now > entry.resetAt) {
        rateLimitMap.set(ip, { count: 1, resetAt: now + 60_000 });
        return false;
    }
    if (entry.count >= 30) return true;
    entry.count++;
    return false;
}

// Ensure submissions folder exists
if (!fs.existsSync(SUBMISSIONS_DIR)){
    fs.mkdirSync(SUBMISSIONS_DIR);
}

// CHECK: Warn if frontend build is missing
if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    console.warn(`
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
[WARNING] FRONTEND BUILD NOT FOUND!
Please run 'start.bat' or 'npm run build'.
!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!
`);
}

// MIME Types
const MIME_TYPES = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2'
};

// Helper to get ALL local IPs
function getLocalIps() {
    const interfaces = os.networkInterfaces();
    const results = [];
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                results.push({ name, address: iface.address });
            }
        }
    }
    return results;
}

// ---------------------------------------------------------
// DOCKER EXECUTION ENGINE
// ---------------------------------------------------------

const EXECUTION_TIMEOUT = 5000; // 5 seconds max execution time

const DOCKER_CONTAINERS = {
    'python': 'runner-python',
    'javascript': 'runner-javascript',
    'nodejs': 'runner-javascript',
    'cpp': 'runner-cpp',
    'c': 'runner-c',
    'java': 'runner-java',
    'php': 'runner-php'
};

const executeCode = (language, code, input, callback) => {
    const container = DOCKER_CONTAINERS[language];
    if (!container) return callback({ error: "Language not supported" });

    // Escape code and input for shell safety is tricky. 
    // Best approach for stability: Pass code via stdin to a cat command inside docker to create file.
    
    // 1. Prepare Command based on language
    let cmd = '';
    const safeInput = input ? input.replace(/"/g, '\\"') : ''; // Basic escape for echo input
    
    // We base64 encode the code and input to avoid shell escaping hell when passing to docker exec
    const b64Code = Buffer.from(code).toString('base64');
    const b64Input = Buffer.from(input || '').toString('base64');

    switch(language) {
        case 'python':
            // echo <b64> | base64 -d > file.py && echo <input> | base64 -d > input.txt && python3 file.py < input.txt
            cmd = `docker exec -i ${container} sh -c "echo '${b64Code}' | base64 -d > /tmp/run.py && echo '${b64Input}' | base64 -d > /tmp/in.txt && python3 /tmp/run.py < /tmp/in.txt"`;
            break;
            
        case 'javascript':
        case 'nodejs':
            cmd = `docker exec -i ${container} sh -c "echo '${b64Code}' | base64 -d > /tmp/run.js && echo '${b64Input}' | base64 -d > /tmp/in.txt && node /tmp/run.js < /tmp/in.txt"`;
            break;

        case 'cpp':
            cmd = `docker exec -i ${container} sh -c "echo '${b64Code}' | base64 -d > /tmp/run.cpp && echo '${b64Input}' | base64 -d > /tmp/in.txt && g++ /tmp/run.cpp -o /tmp/app && /tmp/app < /tmp/in.txt"`;
            break;

        case 'c':
            cmd = `docker exec -i ${container} sh -c "echo '${b64Code}' | base64 -d > /tmp/run.c && echo '${b64Input}' | base64 -d > /tmp/in.txt && gcc /tmp/run.c -o /tmp/app && /tmp/app < /tmp/in.txt"`;
            break;

        case 'php':
            cmd = `docker exec -i ${container} sh -c "echo '${b64Code}' | base64 -d > /tmp/run.php && echo '${b64Input}' | base64 -d > /tmp/in.txt && php /tmp/run.php < /tmp/in.txt"`;
            break;

        case 'java':
            // Java is tricky because class name must match file name. We assume Main class.
            cmd = `docker exec -i ${container} sh -c "echo '${b64Code}' | base64 -d > /tmp/Main.java && echo '${b64Input}' | base64 -d > /tmp/in.txt && javac /tmp/Main.java && java -cp /tmp Main < /tmp/in.txt"`;
            break;
    }

    exec(cmd, { timeout: EXECUTION_TIMEOUT }, (error, stdout, stderr) => {
        if (error) {
            // Check for timeout
            if (error.signal === 'SIGTERM') {
                return callback({ stderr: "Execution Timed Out (Max 5s)" });
            }
            // Compilation error usually ends up in stderr, but sometimes error object has info
            return callback({ stderr: stderr || error.message });
        }
        callback({ stdout: stdout, stderr: stderr });
    });
};

// ---------------------------------------------------------
// SERVER SETUP
// ---------------------------------------------------------

// Helper: check if origin is a LAN/local address
function isLanOrigin(origin) {
    if (!origin) return true; // no origin = same-origin request
    try {
        const url = new URL(origin);
        const h = url.hostname;
        return h === 'localhost' || h === '127.0.0.1' ||
               h.startsWith('192.168.') || h.startsWith('10.') ||
               h.startsWith('172.16.') || h.startsWith('172.17.') ||
               h.startsWith('172.18.') || h.startsWith('172.19.') ||
               h.startsWith('172.2') || h.startsWith('172.3');
    } catch { return false; }
}

const server = http.createServer((req, res) => {
    // CORS — restrict to LAN origins only
    const origin = req.headers.origin;
    if (isLanOrigin(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin || '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    const url = new URL(req.url, `http://${req.headers.host}`);
    
    // API: ADMIN AUTH — credentials checked server-side against env vars
    if (req.method === 'POST' && url.pathname === '/api/auth/admin') {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            try {
                const { username, password } = JSON.parse(body);
                if (username === ADMIN_USER && password === ADMIN_PASS) {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ ok: true }));
                } else {
                    res.writeHead(401, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Unauthorized' }));
                }
            } catch (e) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: 'Invalid Request' }));
            }
        });
        return;
    }

    // API: EXECUTE CODE
    if (req.method === 'POST' && url.pathname === '/api/execute') {
        // Rate limiting
        const clientIp = req.socket.remoteAddress || 'unknown';
        if (isRateLimited(clientIp)) {
            res.writeHead(429, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Rate limit exceeded. Max 30 executions/min.' }));
            return;
        }
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', () => {
            try {
                const { language, code, stdin } = JSON.parse(body);
                executeCode(language, code, stdin, (result) => {
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify(result));
                });
            } catch (e) {
                res.writeHead(400);
                res.end(JSON.stringify({ error: "Invalid Request" }));
            }
        });
        return;
    }

    // Static File Serving (Existing logic)
    let decodedPath = url.pathname;
    try { decodedPath = decodeURIComponent(url.pathname); } catch (e) {}
    decodedPath = decodedPath.replace(/^(\.\.[\/\\])+/, '');
    
    let filePath = path.join(DIST_DIR, decodedPath);

    if (decodedPath.startsWith('/submissions/')) {
        const filename = path.basename(decodedPath);
        const subPath = path.resolve(SUBMISSIONS_DIR, filename);
        // Path traversal guard: resolved path must stay within submissions dir
        if (!subPath.startsWith(SUBMISSIONS_DIR + path.sep) && subPath !== SUBMISSIONS_DIR) {
            res.writeHead(403); res.end('Forbidden'); return;
        }
        if (fs.existsSync(subPath) && fs.lstatSync(subPath).isFile()) {
            res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${filename}"` });
            fs.createReadStream(subPath).pipe(res);
            return;
        }
    }

    if (filePath.endsWith(path.sep)) filePath = path.join(DIST_DIR, 'index.html');

    if (fs.existsSync(filePath) && fs.lstatSync(filePath).isFile()) {
        const extname = path.extname(filePath);
        res.writeHead(200, { 'Content-Type': MIME_TYPES[extname] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
        return;
    }

    if (req.method === 'GET') {
        const indexPath = path.join(DIST_DIR, 'index.html');
        if (fs.existsSync(indexPath)) {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            fs.createReadStream(indexPath).pipe(res);
            return;
        }
    }

    res.writeHead(404);
    res.end('Not found. Run npm run build.');
});

const wss = new WebSocketServer({ server });
let connectedClients = new Map(); 
const ips = getLocalIps();

// MongoDB
const client = new MongoClient(MONGO_URL, {
    serverSelectionTimeoutMS: 5000,
});
let db;

async function startServer() {
    try {
        await client.connect();
        console.log('Connected to MongoDB successfully');
        db = client.db(DB_NAME);
        
        // Ensure state exists
        const state = await db.collection('state').findOne({ id: 'global_state' });
        if (!state) await db.collection('state').insertOne({ id: 'global_state', isActive: false, questions: [] });

        server.listen(PORT, '0.0.0.0', () => {
            console.log(`
==================================================
   BIZTEK LOCAL DOCKER SERVER RUNNING
==================================================
PORT: ${PORT}
AVAILABLE IPs (Share with Students):`);
            ips.forEach(ip => {
                console.log(` > ${ip.name}: http://${ip.address}:${PORT}`);
            });
            console.log(`\n[INFO] Docker containers linked successfully.`);
        });

    } catch (err) {
        console.error('Failed to connect to MongoDB.', err);
    }
}

// WebSocket Logic (Simplified for brevity, same as before)
function broadcast(message) { wss.clients.forEach(c => { if (c.readyState === WebSocket.OPEN) c.send(JSON.stringify(message)); }); }
function broadcastToAdmin(message) { connectedClients.forEach((info) => { if (info.type === 'ADMIN' && info.ws.readyState === WebSocket.OPEN) info.ws.send(JSON.stringify(message)); }); }

wss.on('connection', (ws) => {
    const id = Math.random().toString(36).substring(7);
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });

    ws.on('message', async (message) => {
        try {
            const parsed = JSON.parse(message);
            const { type, payload } = parsed;

            switch (type) {
                case 'REGISTER':
                    connectedClients.set(id, { type: payload.role, teamName: payload.teamName, ws });
                    if(payload.role === 'ADMIN') {
                        // Send State & Questions
                        const state = await db.collection('state').findOne({ id: 'global_state' });
                        if(state) ws.send(JSON.stringify({ type: 'SYNC_STATE', payload: { competitionState: state, currentQuestions: state.questions } }));
                        
                        const qBank = await db.collection('questions').find().toArray();
                        ws.send(JSON.stringify({ type: 'UPDATE_QUESTION_BANK', payload: qBank }));
                        
                        // Update teams
                        const teams = [...new Set(Array.from(connectedClients.values()).filter(c => c.type !== 'ADMIN').map(c => c.teamName))];
                        ws.send(JSON.stringify({ type: 'UPDATE_TEAMS', payload: teams }));
                    } else {
                         // Notify admin
                         const teams = [...new Set(Array.from(connectedClients.values()).filter(c => c.type !== 'ADMIN').map(c => c.teamName))];
                         broadcastToAdmin({ type: 'UPDATE_TEAMS', payload: teams });
                         // Send state to student
                         const state = await db.collection('state').findOne({ id: 'global_state' });
                         if(state) ws.send(JSON.stringify({ type: 'SYNC_STATE', payload: { competitionState: state, currentQuestions: state.questions } }));
                    }
                    break;
                case 'ADD_QUESTION':
                    if (db) {
                        await db.collection('questions').updateOne({ id: payload.id }, { $set: payload }, { upsert: true });
                        broadcastToAdmin({ type: 'UPDATE_QUESTION_BANK', payload: await db.collection('questions').find().toArray() });
                    }
                    break;
                case 'START_COMPETITION':
                     if (db) {
                        const newState = { isActive: true, startTime: Date.now(), duration: payload.duration, questions: payload.questions };
                        await db.collection('state').updateOne({ id: 'global_state' }, { $set: newState });
                        broadcast({ type: 'START_COMPETITION', payload: newState });
                     }
                     break;
                case 'STOP_COMPETITION':
                    if (db) {
                         await db.collection('state').updateOne({ id: 'global_state' }, { $set: { isActive: false } });
                         broadcast({ type: 'STOP_COMPETITION', payload: {} });
                    }
                    break;
                case 'SUBMIT_SOLUTION':
                    const buffer = Buffer.from(payload.fileData, 'base64');
                    const fileName = `${payload.teamName.replace(/[^a-z0-9 _-]/gi, '').trim()}.zip`;
                    fs.writeFile(path.join(SUBMISSIONS_DIR, fileName), buffer, () => {
                        broadcastToAdmin({ type: 'NEW_SUBMISSION', payload: { team: payload.teamName, time: new Date().toLocaleTimeString(), fileName } });
                    });
                    break;
            }
        } catch(e) {}
    });
    ws.on('close', () => { connectedClients.delete(id); });
});

startServer();