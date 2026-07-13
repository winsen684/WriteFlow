import { watch, type FSWatcher } from 'fs'
import { statSync } from 'fs'
import { BrowserWindow } from 'electron'

const watchers = new Map<string, FSWatcher>()
const saveCooldowns = new Map<string, number>()
const paused = new Set<string>()
// 每个被监听文件的最近 stat 快照（mtimeMs+size），用于过滤非内容变化的虚假事件
const baselines = new Map<string, { mtimeMs: number; size: number }>()
const COOLDOWN_MS = 500

interface FileStat {
  mtimeMs: number
  size: number
}

function readStat(filePath: string): FileStat | null {
  try {
    const s = statSync(filePath)
    return { mtimeMs: s.mtimeMs, size: s.size }
  } catch {
    return null
  }
}

export function startWatching(filePath: string): void {
  if (watchers.has(filePath)) return

  const initial = readStat(filePath)
  if (initial) baselines.set(filePath, initial)

  let debounceTimer: ReturnType<typeof setTimeout> | null = null

  try {
    const watcher = watch(filePath, { persistent: false }, (eventType) => {
      if (paused.has(filePath)) return
      if (eventType !== 'change') return

      const lastSave = saveCooldowns.get(filePath) || 0
      if (Date.now() - lastSave < COOLDOWN_MS) return

      // 仅当 mtime/size 确实变化才算外部修改，过滤 FSEvents 初始/无意义事件
      const current = readStat(filePath)
      const baseline = baselines.get(filePath)
      if (current && baseline && current.mtimeMs === baseline.mtimeMs && current.size === baseline.size) {
        return
      }
      if (current) baselines.set(filePath, current)

      if (debounceTimer) clearTimeout(debounceTimer)
      debounceTimer = setTimeout(() => {
        debounceTimer = null
        const win = BrowserWindow.getFocusedWindow()
        if (win && !win.isDestroyed()) {
          win.webContents.send('file:changed', { filePath })
        }
      }, 100)
    })

    watchers.set(filePath, watcher)
  } catch {
    // File may not exist yet
  }
}

export function pauseWatching(filePath: string): void {
  paused.add(filePath)
}

export function resumeWatching(filePath: string): void {
  paused.delete(filePath)
}

export function stopWatching(filePath: string): void {
  const watcher = watchers.get(filePath)
  if (watcher) {
    watcher.close()
    watchers.delete(filePath)
  }
  saveCooldowns.delete(filePath)
  paused.delete(filePath)
  baselines.delete(filePath)
}

export function notifySave(filePath: string): void {
  saveCooldowns.set(filePath, Date.now())
  // 保存后文件 stat 已变化，更新 baseline 避免把自己的写入误判为外部修改
  const post = readStat(filePath)
  if (post) baselines.set(filePath, post)
}

export function stopAllWatching(): void {
  for (const watcher of watchers.values()) {
    watcher.close()
  }
  watchers.clear()
  saveCooldowns.clear()
  paused.clear()
  baselines.clear()
}
