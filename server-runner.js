import { createServer } from 'node:http'
import { server } from './server/api-server.js'

const port = Number(process.env.PORT || 3001)
createServer(server).listen(port, () => console.log(`GIWA WEARS API running at http://localhost:${port}`))
