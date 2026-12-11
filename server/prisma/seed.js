require('dotenv').config();
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function utcDate(year, monthIndex, day) {
  return new Date(Date.UTC(year, monthIndex, day));
}

function buildSampleReadings() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const day = now.getUTCDate();

  const today = utcDate(year, month, day);
  const yesterday = utcDate(year, month, day - 1);
  const monthStart = utcDate(year, month, 1);

  const prevMonthDate1 = utcDate(year, month - 1, 5);
  const prevMonthDate2 = utcDate(year, month - 1, 18);

  const readings = [
    { readingDate: today, timeSlot: 'MORNING_FASTING', value: 98 },
    { readingDate: today, timeSlot: 'AFTER_BREAKFAST', value: 136 },
    { readingDate: today, timeSlot: 'AFTER_LUNCH', value: 128 },
    { readingDate: yesterday, timeSlot: 'MORNING_FASTING', value: 94 },
    { readingDate: yesterday, timeSlot: 'AFTER_BREAKFAST', value: 142 },
    { readingDate: yesterday, timeSlot: 'AFTER_LUNCH', value: 131 },
    { readingDate: yesterday, timeSlot: 'AFTER_DINNER', value: 148 },
    { readingDate: prevMonthDate1, timeSlot: 'MORNING_FASTING', value: 91 },
    { readingDate: prevMonthDate1, timeSlot: 'AFTER_LUNCH', value: 139 },
    { readingDate: prevMonthDate2, timeSlot: 'AFTER_BREAKFAST', value: 144 },
    { readingDate: prevMonthDate2, timeSlot: 'AFTER_DINNER', value: 152 },
  ];

  if (day > 2) {
    readings.push(
      { readingDate: monthStart, timeSlot: 'MORNING_FASTING', value: 102 },
      { readingDate: monthStart, timeSlot: 'AFTER_DINNER', value: 146 }
    );
  }

  return readings;
}

async function main() {
  const demoEmail = 'demo@sweety.app';
  const passwordHash = await bcrypt.hash('Demo@1234', 10);

  const user = await prisma.user.upsert({
    where: { email: demoEmail },
    update: {
      name: 'Demo Patient',
      passwordHash,
    },
    create: {
      name: 'Demo Patient',
      email: demoEmail,
      passwordHash,
    },
  });

  const sampleReadings = buildSampleReadings();

  for (const reading of sampleReadings) {
    await prisma.glucoseReading.upsert({
      where: {
        userId_readingDate_timeSlot: {
          userId: user.id,
          readingDate: reading.readingDate,
          timeSlot: reading.timeSlot,
        },
      },
      update: {
        value: reading.value,
      },
      create: {
        userId: user.id,
        readingDate: reading.readingDate,
        timeSlot: reading.timeSlot,
        value: reading.value,
      },
    });
  }

  console.log(
    `Seeded demo user (${user.email}) with ${sampleReadings.length} glucose readings.`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
