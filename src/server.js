import http from 'node:http'
import { handleTasks } from './routes/tasks.js'
 
const PORT = 3333
 
const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
 
  if (pathname.startsWith('/tasks')) {
    return handleTasks(req, res)
  }
 
  res.writeHead(404, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ error: 'Rota não encontrada' }))
})
 
server.listen(PORT, () => {
  console.log(`🚀 Servidor rodando em http://localhost:${PORT}`)
})
 