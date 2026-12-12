const request = require('supertest');
const app = require('../../src/app');
const prisma = require('../../src/config/prisma');
const { closeRedisClient } = require('../../src/config/redis');
const { closeExportQueue } = require('../../src/jobs/exportQueue');

async function cleanupByEmailPrefix(prefix) {
  await prisma.user.deleteMany({
    where: {
      email: {
        startsWith: prefix,
      },
    },
  });
}

async function registerTestUser(email, { name = 'Test User', password = 'Password123' } = {}) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email, password });

  if (res.status !== 201) {
    throw new Error(`Failed to register test user (${res.status}): ${JSON.stringify(res.body)}`);
  }

  return res.body.data;
}

async function disconnectDb() {
  await closeExportQueue();
  await closeRedisClient();
  await prisma.$disconnect();
}

module.exports = {
  cleanupByEmailPrefix,
  registerTestUser,
  disconnectDb,
};
