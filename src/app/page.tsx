import Workspace from "@/components/workspace";
export const dynamic = "force-dynamic";
export default function Home() {
  const day = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
  }).format(new Date());
  return <Workspace day={day} />;
}
