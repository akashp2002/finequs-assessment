import { istMinute } from "@/lib/clock";
import Workspace from "@/components/workspace";
export const dynamic = "force-dynamic";
export default function Home() {
  return <Workspace initialNow={istMinute(new Date())} />;
}
