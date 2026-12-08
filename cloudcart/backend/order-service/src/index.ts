import "dotenv/config";
import { createApp } from "./app";

const { app, prisma } = createApp();
const port = Number(process.env.PORT || 3002);
const server = app.listen(port, () => console.log(`order-service listening on ${port}`));

async function shutdown(signal: string) {
  console.log(`${signal} received; shutting down order-service`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
