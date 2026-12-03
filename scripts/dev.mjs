import { spawn } from 'node:child_process'

const processes = [
  spawn(process.execPath, ['server-runner.js'], { stdio: 'inherit', env: { ...process.env, PORT: '3001' } }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'dev'], { stdio: 'inherit', shell: false }),
]

function stop() { processes.forEach(child => child.kill()) }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
processes.forEach(child => child.on('exit', code => { if (code && code !== 0) process.exitCode = code }))

