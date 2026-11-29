import { getServerSession } from "next-auth";
import { authOptions } from "./options";

export async function getUserId() {
  const session = await getServerSession(authOptions);
  return session?.user?.id || null;
}

export async function requireUserId() {
  const userId = await getUserId();

  if (!userId) {
    throw new Error("Unauthorized");
  }

  return userId;
}
