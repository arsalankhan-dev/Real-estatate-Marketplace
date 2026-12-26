import { useId } from "react";

type StatePanelProps = Readonly<{
  title: string;
  children: React.ReactNode;
  tone?: "neutral" | "error" | "forbidden";
  headingLevel?: "h1" | "h2";
  announcement?: "status" | "alert";
  id?: string;
}>;

export function StatePanel({
  title,
  children,
  tone = "neutral",
  headingLevel = "h2",
  announcement,
  id,
}: StatePanelProps) {
  const headingId = useId();
  const Heading = headingLevel;
  const headingSize =
    headingLevel === "h1" ? "text-3xl sm:text-4xl" : "text-xl";
  const toneStyles = {
    neutral: "border-border",
    error: "border-danger",
    forbidden: "border-warning",
  } satisfies Record<NonNullable<StatePanelProps["tone"]>, string>;
  const headingColor = {
    neutral: "text-foreground",
    error: "text-danger",
    forbidden: "text-warning",
  } satisfies Record<NonNullable<StatePanelProps["tone"]>, string>;

  return (
    <section
      aria-labelledby={headingId}
      className={`w-full rounded-2xl border bg-surface p-6 shadow-sm sm:p-8 ${toneStyles[tone]}`}
      data-tone={tone}
      id={id}
      role={announcement}
    >
      <Heading
        className={`${headingSize} font-semibold tracking-tight ${headingColor[tone]}`}
        id={headingId}
      >
        {title}
      </Heading>
      <div className="mt-2 max-w-prose text-secondary">{children}</div>
    </section>
  );
}
