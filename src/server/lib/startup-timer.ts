/**
 * 记录启动各阶段的墙钟耗时与 CPU 耗时，用于排查 Serverless 冷启动开销。
 * CPU 取自 process.cpuUsage()（user + system），与 Vercel 的 Active CPU 口径接近。
 * 仅限 Node.js runtime 使用（instrumentation 会被同时编译到 Edge，故独立成模块按需引入）。
 */
export function createStartupTimer() {
  const parts: string[] = []
  const startWall = performance.now()
  const startCpu = process.cpuUsage()
  let lastWall = startWall
  let lastCpu = startCpu

  const format = (wallMs: number, cpu: NodeJS.CpuUsage) =>
    `${Math.round(wallMs)}ms/cpu ${Math.round((cpu.user + cpu.system) / 1000)}ms`

  // register() 之前的进程启动与模块加载耗时
  parts.push(`boot=${format(process.uptime() * 1000, startCpu)}`)

  return {
    mark(label: string) {
      const wall = performance.now()
      parts.push(`${label}=${format(wall - lastWall, process.cpuUsage(lastCpu))}`)
      lastWall = performance.now()
      lastCpu = process.cpuUsage()
    },
    summary() {
      const total = format(performance.now() - startWall, process.cpuUsage(startCpu))
      return `[startup] ${parts.join(' ')} total=${total}`
    },
  }
}
