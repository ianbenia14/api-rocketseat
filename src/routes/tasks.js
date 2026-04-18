import { randomUUID } from 'node:crypto'
import { createReadStream, existsSync } from 'node:fs'
import { parse } from 'csv-parse'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadDB, saveDB } from '../utils/database.js'
import { parseBody } from '../utils/body.js'
import { sendJSON } from '../utils/response.js'
 
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const TASK_ID_REGEX = /^\/tasks\/([^/]+)(?:\/(complete))?$/
 
export async function handleTasks(req, res) {
  const { method, url } = req
  const { pathname, searchParams } = new URL(url, 'http://localhost')
 
  if (method === 'POST' && pathname === '/tasks/import') {
    return importCSV(req, res)
  }
 
  if (method === 'GET' && pathname === '/tasks') {
    return listTasks(req, res, searchParams)
  }
 
  if (method === 'POST' && pathname === '/tasks') {
    return createTask(req, res)
  }
 
  const match = pathname.match(TASK_ID_REGEX)
  if (match) {
    const [, id, action] = match
 
    if (method === 'PATCH' && action === 'complete') {
      return toggleComplete(req, res, id)
    }
    if (method === 'PUT' && !action) {
      return updateTask(req, res, id)
    }
    if (method === 'DELETE' && !action) {
      return deleteTask(req, res, id)
    }
  }
 
  return sendJSON(res, 404, { error: 'Rota não encontrada' })
}
 
function buildTask(title, description) {
  return {
    id: randomUUID(),
    title,
    description,
    completed_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
}
 
function listTasks(req, res, searchParams) {
  const title = searchParams.get('title')?.toLowerCase()
  const description = searchParams.get('description')?.toLowerCase()
 
  let tasks = loadDB()
 
  if (title) {
    tasks = tasks.filter(t => t.title.toLowerCase().includes(title))
  }
  if (description) {
    tasks = tasks.filter(t => t.description.toLowerCase().includes(description))
  }
 
  return sendJSON(res, 200, tasks)
}
 
async function createTask(req, res) {
  const body = await parseBody(req)
  const { title, description } = body
 
  if (!title || !description) {
    return sendJSON(res, 400, { error: 'Os campos title e description são obrigatórios' })
  }
 
  const task = buildTask(title, description)
  const tasks = loadDB()
  tasks.push(task)
  saveDB(tasks)
 
  return sendJSON(res, 201, task)
}
 
async function updateTask(req, res, id) {
  const tasks = loadDB()
  const index = tasks.findIndex(t => t.id === id)
 
  if (index === -1) {
    return sendJSON(res, 404, { error: 'Tarefa não encontrada' })
  }
 
  const body = await parseBody(req)
  const { title, description } = body
 
  if (!title && !description) {
    return sendJSON(res, 400, { error: 'Informe title ou description para atualizar' })
  }
 
  if (title) tasks[index].title = title
  if (description) tasks[index].description = description
  tasks[index].updated_at = new Date().toISOString()
 
  saveDB(tasks)
  return sendJSON(res, 200, tasks[index])
}
 
function deleteTask(req, res, id) {
  const tasks = loadDB()
  const index = tasks.findIndex(t => t.id === id)
 
  if (index === -1) {
    return sendJSON(res, 404, { error: 'Tarefa não encontrada' })
  }
 
  const [removed] = tasks.splice(index, 1)
  saveDB(tasks)
 
  res.writeHead(204)
  res.end()
}
 
function toggleComplete(req, res, id) {
  const tasks = loadDB()
  const index = tasks.findIndex(t => t.id === id)
 
  if (index === -1) {
    return sendJSON(res, 404, { error: 'Tarefa não encontrada' })
  }
 
  const task = tasks[index]
  task.completed_at = task.completed_at ? null : new Date().toISOString()
  task.updated_at = new Date().toISOString()
 
  saveDB(tasks)
  return sendJSON(res, 200, task)
}
 
function importCSV(req, res) {
  const csvPath = path.resolve(__dirname, '../../tasks.csv')
 
  if (!existsSync(csvPath)) {
    return sendJSON(res, 400, { error: 'Arquivo tasks.csv não encontrado na raiz do projeto' })
  }
 
  const tasks = loadDB()
  const newTasks = []
 
  const parser = createReadStream(csvPath).pipe(
    parse({ columns: true, skip_empty_lines: true, trim: true })
  )
 
  parser.on('data', (row) => {
    if (!row.title || !row.description) return
    newTasks.push(buildTask(row.title, row.description))
  })
 
  parser.on('end', () => {
    saveDB([...tasks, ...newTasks])
    return sendJSON(res, 201, {
      message: `${newTasks.length} tarefa(s) importada(s) com sucesso`,
      tasks: newTasks,
    })
  })
 
  parser.on('error', (err) => {
    return sendJSON(res, 500, { error: 'Erro ao processar o CSV: ' + err.message })
  })
}
 