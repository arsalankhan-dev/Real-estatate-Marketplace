import { StatePanel } from "@/components/state-panel";

export default function PropertyNotFound() {
  return (
    <main
      className="mx-auto flex w-full max-w-6xl flex-1 items-start px-4 py-12 sm:px-6 sm:py-16 lg:px-8"
      id="main-content"
      tabIndex={-1}
    >
      <StatePanel headingLevel="h1" title="Property not found">
        This property is not available in the connected catalogue.
      </StatePanel>
    </main>
  );
}
