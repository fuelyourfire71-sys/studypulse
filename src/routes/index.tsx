import { createFileRoute } from "@tanstack/react-router";
import { StudyDeck } from "@/components/study-deck";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <main className="mx-auto grid w-full max-w-6xl items-start gap-4 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.86fr)] lg:gap-6 lg:py-10">
      <StudyDeck />
    </main>
  );
}