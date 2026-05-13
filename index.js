const { Client, GatewayIntentBits } = require('discord.js')
const http = require('http')

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
})

const OFFICE_IP = process.env.OFFICE_IP || 'localhost'
const OFFICE_URL = `http://${OFFICE_IP}:7432`

function getStatus() {
  return new Promise((resolve) => {
    http.get(OFFICE_URL + '/status', res => {
      let d = ''
      res.on('data', c => d += c)
      res.on('end', () => {
        try { resolve(JSON.parse(d)) } catch { resolve(null) }
      })
    }).on('error', () => resolve(null))
  })
}

function sendCommand(cmd) {
  return new Promise((resolve) => {
    const body = JSON.stringify({ command: cmd })
    const req = http.request({
      hostname: OFFICE_IP,
      port: 7432,
      path: '/command',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, res => {
      let d = ''
      res.on('data', c => d += c)
      res.on('end', () => resolve(d))
    })
    req.on('error', () => resolve('error'))
    req.write(body)
    req.end()
  })
}

client.once('ready', () => {
  console.log(`Bot is online as ${client.user.tag}`)
})

client.on('messageCreate', async (msg) => {
  if (msg.author.bot) return

  const cmd = msg.content.toLowerCase().trim()

  if (cmd === '!status') {
    const s = await getStatus()
    if (!s) return msg.reply('⚠️ Cannot reach Trading Office. Make sure the app is running on your Mac.')
    const prices = Object.entries(s.prices || {})
      .map(([k, v]) => `${k}: $${Number(v).toFixed(2)}`)
      .join(' | ')
    msg.reply(
      `🚀 **Trading Office Status**\n` +
      `State: ${s.paused ? '⏸ PAUSED' : '🟢 ACTIVE'}\n` +
      `Prices: ${prices || 'Loading...'}\n` +
      `Daily P&L: $${Number(s.pnl?.realized || 0).toFixed(2)}\n` +
      `API calls today — Finnhub: ${s.apiCalls?.finnhub || 0} | Claude: ${s.apiCalls?.anthropic || 0}`
    )
  }

  else if (cmd === '!pause') {
    await sendCommand('pause')
    msg.reply('⏸ Trading paused. No more signals until you resume.')
  }

  else if (cmd === '!resume') {
    await sendCommand('resume')
    msg.reply('▶️ Trading resumed. Monitoring TSLA and AAPL.')
  }

  else if (cmd === '!pnl') {
    const s = await getStatus()
    if (!s) return msg.reply('⚠️ Cannot reach Trading Office.')
    const pnl = Number(s.pnl?.realized || 0)
    const emoji = pnl >= 0 ? '🟢' : '🔴'
    msg.reply(`${emoji} **Daily P&L: $${pnl.toFixed(2)}**`)
  }

  else if (cmd === '!prices') {
    const s = await getStatus()
    if (!s) return msg.reply('⚠️ Cannot reach Trading Office.')
    const prices = Object.entries(s.prices || {})
      .map(([k, v]) => `**${k}**: $${Number(v).toFixed(2)}`)
      .join('\n')
    msg.reply(`📈 Current Prices:\n${prices || 'No prices yet'}`)
  }

  else if (cmd === '!signals') {
    const s = await getStatus()
    if (!s) return msg.reply('⚠️ Cannot reach Trading Office.')
    msg.reply(`⚡ Check the Signal Log room in your Trading Office app for full signal history.`)
  }

  else if (cmd === '!help') {
    msg.reply(
      `**Trading Office Commands:**\n` +
      `\`!status\` — full status, prices, P&L\n` +
      `\`!pause\` — pause all trading signals\n` +
      `\`!resume\` — resume trading\n` +
      `\`!pnl\` — today's P&L\n` +
      `\`!prices\` — current TSLA & AAPL prices\n` +
      `\`!signals\` — signal info\n` +
      `\`!help\` — show this list`
    )
  }
})

client.login(process.env.BOT_TOKEN)
