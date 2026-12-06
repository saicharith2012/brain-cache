import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "./generated/prisma/client.js";

const connectionString = `${process.env.DATABASE_URL}`;

const adapter = new PrismaPg({ connectionString });

const prismaClientSingleton = () => {
  return new PrismaClient({ adapter });
};
type PrismaClientSingleton = ReturnType<typeof prismaClientSingleton>;

// eslint-disable-next-line
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClientSingleton | undefined;
};

const prisma = globalForPrisma.prisma ?? prismaClientSingleton();

export default prisma;

// Indexing, retry and deletion all serialize on the authoritative content row.
export function withLockedContent<Result>(
  contentId: string,
  userId: string,
  operation: (tx: Prisma.TransactionClient) => Promise<Result>,
  timeout = 5000,
) {
  return prisma.$transaction(
    async (tx) => {
      const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Content"
      WHERE "id" = ${contentId} AND "userId" = ${userId}
      FOR UPDATE`;

      if (rows.length === 0) return;
      return operation(tx);
    },
    { timeout },
  );
}

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
