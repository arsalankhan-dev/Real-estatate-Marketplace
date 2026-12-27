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
    headingLevel === "h1"
      ? "display-heading text-4xl leading-tight sm:text-5xl"
      : "font-serif text-2xl font-medium";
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
      className={`w-full rounded-2xl border bg-surface p-6 sm:p-9 ${toneStyles[tone]}`}
      data-tone={tone}
      id={id}
      role={announcement}
    >
      <Heading
        className={`${headingSize} ${headingColor[tone]}`}
        id={headingId}
      >
        {title}
      </Heading>
      <div className="mt-2 max-w-prose text-secondary">{children}</div>
    </section>
  );
}
