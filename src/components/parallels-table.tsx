import Link from "next/link";
import { MockCard } from "@/components/mock-card";
import { Badge, Table, Td } from "@/components/ui";
import { printRunLabel } from "@/lib/catalog";
import { baseLook, isChromeSet, parallelLook } from "@/lib/parallel-look";

type Parallel = {
  id: number;
  name: string;
  printRun: number | null;
  hobbyOdds: string | null;
  notes: string | null;
  source: string;
  formats: string[];
};

export function ParallelsTable({
  parallels,
  baseLabel,
  setName,
}: {
  parallels: Parallel[];
  baseLabel?: string;
  /** Tells chrome sets (every color is a refractor) from paper sets, for the swatches. */
  setName: string;
}) {
  const chrome = isChromeSet(setName);
  return (
    <>
      <p className="mb-2 text-sm text-black/60 dark:text-white/60">
        Swatches are illustrations of each finish.{" "}
        <Link href="/rarities" className="link">
          What do these parallels look like, and how rare are they?
        </Link>
      </p>
      <Table head={["Parallel", "Print run", "Odds (hobby)", "Exclusive to", "Notes"]}>
        {baseLabel && (
          <tr>
            <Td className="font-medium">
              <Name look={baseLook(setName)} finishLabel="base">
                Base
              </Name>
            </Td>
            <Td>{baseLabel}</Td>
            <Td>–</Td>
            <Td>–</Td>
            <Td />
          </tr>
        )}
        {parallels.map((p) => {
          const look = parallelLook(p.name, { chrome });
          return (
            <tr key={p.id}>
              <Td className="font-medium">
                <Name look={look}>
                  {p.name} {p.source === "research" && <Badge tone="amber">research</Badge>}
                </Name>
              </Td>
              <Td>{printRunLabel(p.printRun)}</Td>
              <Td>{p.hobbyOdds ?? "–"}</Td>
              <Td>{p.formats.length ? p.formats.join(", ") : "–"}</Td>
              <Td className="text-black/60 dark:text-white/60">{p.notes}</Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}

function Name({
  look,
  finishLabel,
  children,
}: {
  look: ReturnType<typeof parallelLook>;
  finishLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <span className="flex items-center gap-2">
      <Link href={`/rarities#${finishLabel ?? `finish-${look.finish}`}`} aria-label="See this finish in the guide">
        <MockCard look={look} mini className="w-4" />
      </Link>
      <span>{children}</span>
    </span>
  );
}
