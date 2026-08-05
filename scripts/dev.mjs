import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const env = { ...process.env }
delete env.HTTP_PROXY
delete env.HTTPS_PROXY
delete env.http_proxy
delete env.https_proxy

const vitePath = fileURLToPath(new URL('../node_modules/vite/bin/vite.js', import.meta.url))
const projectRoot = fileURLToPath(new URL('..', import.meta.url))
const child = spawn(process.execPath, [vitePath, ...process.argv.slice(2)], {
  cwd: projectRoot,
  env,
  stdio: 'inherit',
})

child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal)
  else process.exit(code ?? 1)
})
