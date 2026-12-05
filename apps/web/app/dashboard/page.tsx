import { redirect } from "next/navigation";
import { getUserId } from "lib/auth/session";
import DashboardClient from "components/DashboardClient";

export default async function Dashboard() {
  const userId = await getUserId();

  if (!userId) {
    redirect("/signin");
  }

  return <DashboardClient key={userId} userId={userId} />;
}
