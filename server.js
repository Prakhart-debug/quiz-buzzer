const WebSocket = require('ws');
const http = require('http');
const fs = require('fs');

const server = http.createServer((req, res) => {
    let file = 'index.html';
    if (req.url === '/host') file = 'host.html';

    fs.readFile(file, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end('Not found');
            return;
        }
        res.writeHead(200);
        res.end(data);
    });
});

const wss = new WebSocket.Server({ server });

let quizState = 'IDLE';     // IDLE | RUNNING | ENDED
let questionOpen = false;
let locked = false;
let winner = null;
let scores = {};

function broadcastState() {
    const msg = JSON.stringify({
        type: 'STATE',
        quizState,
        questionOpen,
        locked,
        winner,
        scores
    });

    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(msg);
        }
    });
}

wss.on('connection', ws => {

    broadcastState();

    ws.on('message', message => {
        const data = JSON.parse(message);

        if (data.type === 'REGISTER') {
            if (!scores[data.player]) scores[data.player] = 0;
            broadcastState();
            return;
        }

        /* QUIZ LIFECYCLE */

        if (data.type === 'START_QUIZ') {
            quizState = 'RUNNING';
            questionOpen = false;
            locked = false;
            winner = null;
            broadcastState();
            return;
        }

        if (data.type === 'END_QUIZ') {
            quizState = 'ENDED';
            questionOpen = false;
            locked = false;
            winner = null;
            broadcastState();
            return;
        }

        /* QUESTION CONTROL */

        if (data.type === 'OPEN_QUESTION') {
            if (quizState !== 'RUNNING') return;

            questionOpen = true;
            locked = false;
            winner = null;
            broadcastState();
            return;
        }

        if (data.type === 'RESET') {
            questionOpen = false;
            locked = false;
            winner = null;
            broadcastState();
            return;
        }

        /* BUZZ */

        if (data.type === 'BUZZ') {
            if (quizState !== 'RUNNING') return;
            if (!questionOpen || locked) return;

            locked = true;
            questionOpen = false;
            winner = data.player;

            broadcastState();
            return;
        }
    });
});

server.listen(3000, () => {
    console.log('Server running on port 3000');
});