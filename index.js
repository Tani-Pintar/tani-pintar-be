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
}

connectToWhatsApp()