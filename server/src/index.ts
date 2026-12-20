import 'dotenv/config';
import { createServer } from 'node:http';
import { createApp } from './app.js';
import { attachSockets } from './sockets.js';

const port = Number(process.env.PORT ?? 5000);
const httpServer = createServer(createApp());
attachSockets(httpServer);
httpServer.listen(port, () => console.log(`TaskFlow API listening on port ${port}`));
