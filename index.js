const { default: makeWASocket, useMultiFileAuthState } = require('baileys')
const qrcode = require('qrcode-terminal') ;

async function connectToWhatsApp () {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info')

    const sock = makeWASocket({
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
                    const pushName = msg.pushName || 'Tanpa Nama';
                    const phoneNumber = jid.split('@')[0];
                    const messageType = Object.keys(msg.message || {})[0];
                    let textContent = '';

                    if (messageType === 'conversation') {
                        textContent = msg.message.conversation;
                    } else if (messageType === 'extendedTextMessage') {
                        textContent = msg.message.extendedTextMessage.text;
                    } else if (messageType === 'imageMessage') {
                        textContent = msg.message.imageMessage.caption || '[Mengirim Gambar Tanpa Keterangan]';
                    } else if (messageType === 'videoMessage') {
                        textContent = msg.message.videoMessage.caption || '[Mengirim Video Tanpa Keterangan]';
                    } else {
                        textContent = `[Tipe Pesan: ${messageType}]`;
                    }
                    data = {
                        "name": pushName,
                        "phone": phoneNumber,
                        "message": textContent,
                        "messageType": messageType,
                        "date": new Date(msg.messageTimestamp * 1000).toLocaleString()
                    }
                    print(data)
                }
            }
        } catch (error) {
            console.error('Gagal memproses pesan masuk:', error);
        }
    })
}

connectToWhatsApp()