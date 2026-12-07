export async function register() {
  // Edge Runtime 不需要数据库迁移
  if (process.env.NEXT_RUNTIME !== 'nodejs') return

  const { createStartupTimer } = await import('@/server/lib/startup-timer')
  const timer = createStartupTimer()

  const { runMigrations } = await import('@/server/db')
  timer.mark('loadDb')
  await runMigrations()
  timer.mark('migrate')

  // 升级现有库时为新增的 setting key 幂等补齐默认值；未初始化的库（首次启动）跳过，
  // 让 setup 流程的 seed() 用用户选择的初始语言写入 settings.language。
  const { isSystemInitialized } = await import('@/server/auth')
  const { ensureBuiltinThemes, ensureSettingsSeeded } = await import('@/server/db/seed')
  timer.mark('loadSeed')
  if (await isSystemInitialized()) {
    await ensureSettingsSeeded()
  }
  timer.mark('seedSettings')
  await ensureBuiltinThemes()
  timer.mark('seedThemes')

  // 初始化 JWT secret（环境变量 > 数据库 > 自动生成）
  const { initJwtSecret } = await import('@/server/auth/shared')
  await initJwtSecret()
  timer.mark('jwt')

  console.log(timer.summary())

  // Vercel 使用 vercel.json crons 触发 API 路由，不需要进程内调度
  if (!process.env.VERCEL) {
    const { startScheduler } = await import('@/cron')
    startScheduler()
  }
}
