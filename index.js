const { default: makeWASocket, useMultiFileAuthState } = require('baileys')
const qrcode = require('qrcode-terminal') ;
const express = require('express');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3111;
const BACKEND_URL = process.env.BACKEND_URL || 'http://10.7.99.xxx';

let sock

app.post('/api/send-message', async (req, res) => {
    const { id, to, text } = req.body;

    if (!sock) {
        return res.status(500).json({ status: false, message: 'Whatsapp bot not connected.' });
    }

    if (!to || !text) {
        return res.status(400).json({ status: false, message: 'Invalid parameter.' });
    }

    try {
        const formattedJid = to.endsWith('@s.whatsapp.net') ? to : `${to.replace(/[^0-9]/g, '')}@s.whatsapp.net`;

        const response = await sock.sendMessage(formattedJid, { text: text });

        res.status(200).json({ status: true, message: 'Message sent successfully!', data: response });
    } catch (error) {
        res.status(500).json({ status: false, message: 'Failed to send message', error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`[API] REST API Baileys running on http://localhost:${PORT}`);
});

async function connectToWhatsApp () {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info')

    sock = makeWASocket({
        auth: state,
        printQRInTerminal: true
    })

    sock.ev.on('creds.update', saveCreds)

    sock.ev.on('connection.update', (update) => {
        const { connection, qr } = update;
        if (qr) {
            qrcode.generate(qr, { small: true });
            console.log('Please scan the QR Code.');
        }
        if(connection === 'close') {
            console.log('Connection closed, attempting reconnect...')
            connectToWhatsApp()
        } else if(connection === 'open') {
            console.log('Successfully connected to WhatsApp!')
        }
    })

    sock.ev.on('messages.upsert', async (chatUpdate) => {
        try {
            if (chatUpdate.type !== 'notify') return;

            for (const msg of chatUpdate.messages) {
                if (msg.key.fromMe) continue;

                const jid = msg.key.remoteJidAlt;
                if (jid && jid.endsWith('@s.whatsapp.net')) {
                    const pushName = msg.pushName || 'No Nama';
                    const phoneNumber = jid.split('@')[0];
                    const messageType = Object.keys(msg.message || {})[0];
                    let textContent = '';

                    if (messageType === 'conversation') {
                        textContent = msg.message.conversation;
                    } else if (messageType === 'extendedTextMessage') {
                        textContent = msg.message.extendedTextMessage.text;
                    } else if (messageType === 'imageMessage') {
                        textContent = msg.message.imageMessage.caption || '[Sending an Image Without a Caption]';
                    } else if (messageType === 'videoMessage') {
                        textContent = msg.message.videoMessage.caption || '[Sending a video without a caption]';
                    } else {
                        textContent = `[Message type: ${messageType}]`;
                    }
                    data = {
                        "name": pushName,
                        "phone": phoneNumber,
                        "message": textContent,
                        "messageType": messageType,
                        "date": new Date(msg.messageTimestamp * 1000).toLocaleString()
                    }
                    console.log(data)
                    fetch(BACKEND_URL, {
                        method: 'POST',
                        headers: {'Content-Type': 'application/json'},
                        body: JSON.stringify(data)
                    })
                        .then(res => {
                        if (!res.ok) console.error(`[Backend Node] Respons status: ${res.status}`);
                    })
                        .catch(err => {
                            console.error('[Backend Node] Failed backend:', err.message);
                        });
                }
            }
        } catch (error) {
            console.error('Failed to processing message:', error);
        }
    })
}

connectToWhatsApp()