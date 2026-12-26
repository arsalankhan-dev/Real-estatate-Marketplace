import Link from "next/link";
import { StatePanel } from "@/components/state-panel";

export default function NotFound() {
  return (
    <main
      className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-4 py-12 sm:px-6"
      tabIndex={-1}
    >
      <div className="w-full">
        <StatePanel headingLevel="h1" title="Page not found">
          <p>The requested page does not exist in this application.</p>
          <Link
            className="mt-4 inline-flex min-h-6 items-center py-1 font-semibold text-accent"
            href="/"
          >
            Return to the home page
          </Link>
        </StatePanel>
      </div>
    </main>
  );
}
