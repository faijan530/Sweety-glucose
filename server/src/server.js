const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');
const { closeRedisClient } = require('./config/redis');
const { closeExportQueue } = require('./jobs/exportQueue');

const server = app.listen(env.port, () => {
  console.log(`Server running on http://localhost:${env.port}`);
});

async function shutdown() {
  server.close(async () => {
    await closeExportQueue();
    await closeRedisClient();
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
