
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
 
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DB_PATH = path.resolve(__dirname, '../../db.json')
 
export function loadDB() {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8')
    return JSON.parse(raw)
  } catch {
    return []
  }
}
 
export function saveDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2))
}
 