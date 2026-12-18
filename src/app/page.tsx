import { currentSession } from "@/server/session";
import Login from "@/components/login";
import { istMinute } from "@/lib/clock";
import LeadLoader from "@/components/lead-loader";
export const dynamic = "force-dynamic";
export default async function Home() {
  const expires = await currentSession();
  if (!expires) return <Login />;
  return <LeadLoader expires={expires} initialNow={istMinute(new Date())} />;
}
