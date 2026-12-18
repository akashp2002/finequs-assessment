import { istMinute } from "@/lib/clock";
import LeadLoader from "@/components/lead-loader";
export const dynamic = "force-dynamic";
export default function Home() {
  return <LeadLoader initialNow={istMinute(new Date())} />;
}
