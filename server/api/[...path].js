import { fromNodeHandler } from 'nitro/h3'
import { server } from '../api-server.js'

export default fromNodeHandler(server)
