const { loadEnv } = require('./src/server/env')

loadEnv()

const http = require('node:http')
const path = require('node:path')
const { handle } = require('./src/server/handler')
const { createStatic } = require('./src/server/static')

const PORT = Number(process.env.PORT) || 3000
const HOST = process.env.HOST || '0.0.0.0'
const serveStatic = createStatic(path.join(__dirname, 'public'))

const server = http.createServer((req, res) => {
  const pathname = (req.url || '/').split('?')[0]
  if (pathname.startsWith('/api/') || pathname === '/api') return handle(req, res)
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.statusCode = 405
    return res.end('Method Not Allowed')
  }
  return serveStatic(req, res)
})

server.requestTimeout = 600000
server.headersTimeout = 30000
server.keepAliveTimeout = 65000
server.listen(PORT, HOST, () => {
  console.log(`PicHost listening on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`)
})

const shutdown = () => server.close(() => process.exit(0))
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)
