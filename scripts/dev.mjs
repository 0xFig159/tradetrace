import { createServer } from "vite-plus";

const server = await createServer({ server: { port: 19876 } });
await server.listen();
