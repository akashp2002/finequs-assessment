import { PhoneCall } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function Home() {
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <section className="w-full max-w-lg rounded-2xl border bg-card p-8 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <PhoneCall aria-hidden="true" className="size-5 text-primary" />
            Finequs
          </div>
          <Badge>Preview</Badge>
        </div>
        <h1 className="mt-10 text-3xl font-semibold tracking-tight">
          Call workspace
        </h1>
        <p className="mt-2 text-muted-foreground">
          Your call queue will appear here once sample leads are added.
        </p>
      </section>
    </main>
  );
}
