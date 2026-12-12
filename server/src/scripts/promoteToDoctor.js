require('../config/env');
const readline = require('readline');
const prisma = require('../config/prisma');

function parseCliArgs(argv) {
  const args = { email: '', id: '', confirm: false };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--email' && argv[i + 1]) {
      args.email = argv[i + 1].trim().toLowerCase();
      i += 1;
    } else if (token === '--id' && argv[i + 1]) {
      args.id = argv[i + 1].trim();
      i += 1;
    } else if (token === '--confirm') {
      args.confirm = true;
    }
  }

  return args;
}

function askConfirmation(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      const normalized = answer.trim().toLowerCase();
      resolve(normalized === 'y' || normalized === 'yes');
    });
  });
}

async function findTargetUser({ email, id }) {
  const where = id ? { id } : { email };

  return prisma.user.findUnique({
    where,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });
}

async function promoteUserToDoctor(userId) {
  return prisma.user.update({
    where: { id: userId },
    data: { role: 'DOCTOR' },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });
}

async function main() {
  const { email, id, confirm } = parseCliArgs(process.argv.slice(2));

  if (!email && !id) {
    console.error(
      'Usage: node src/scripts/promoteToDoctor.js --email <user-email> [--confirm]\n' +
        '   or: node src/scripts/promoteToDoctor.js --id <user-uuid> [--confirm]'
    );
    process.exitCode = 1;
    return;
  }

  const user = await findTargetUser({ email, id });
  if (!user) {
    console.error('Error: No account found matching the provided identifier.');
    process.exitCode = 1;
    return;
  }

  console.log('Target account:');
  console.log(`  ID:    ${user.id}`);
  console.log(`  Name:  ${user.name}`);
  console.log(`  Email: ${user.email}`);
  console.log(`  Role:  ${user.role}`);

  if (user.role === 'DOCTOR') {
    console.log('Account is already a DOCTOR. No changes applied.');
    return;
  }

  let confirmed = confirm;
  if (!confirmed) {
    confirmed = await askConfirmation(
      `Confirm promoting "${user.email}" to DOCTOR? (y/N): `
    );
  }

  if (!confirmed) {
    console.log('Promotion cancelled.');
    process.exitCode = 1;
    return;
  }

  const updated = await promoteUserToDoctor(user.id);
  console.log(
    `Success: Account ${updated.email} (${updated.id}) is now ${updated.role}.`
  );
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('Failed to promote user:', err.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = {
  parseCliArgs,
  findTargetUser,
  promoteUserToDoctor,
};
