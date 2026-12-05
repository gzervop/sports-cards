import { Badge, Table, Td } from "@/components/ui";
import { printRunLabel } from "@/lib/catalog";

type Parallel = {
  id: number;
  name: string;
  printRun: number | null;
  hobbyOdds: string | null;
  notes: string | null;
  source: string;
  formats: string[];
};

export function ParallelsTable({ parallels, baseLabel }: { parallels: Parallel[]; baseLabel?: string }) {
  return (
    <Table head={["Parallel", "Print run", "Odds (hobby)", "Exclusive to", "Notes"]}>
      {baseLabel && (
        <tr>
          <Td className="font-medium">Base</Td>
          <Td>{baseLabel}</Td>
          <Td>–</Td>
          <Td>–</Td>
          <Td />
        </tr>
      )}
      {parallels.map((p) => (
        <tr key={p.id}>
          <Td className="font-medium">
            {p.name} {p.source === "research" && <Badge tone="amber">research</Badge>}
          </Td>
          <Td>{printRunLabel(p.printRun)}</Td>
          <Td>{p.hobbyOdds ?? "–"}</Td>
          <Td>{p.formats.length ? p.formats.join(", ") : "–"}</Td>
          <Td className="text-black/60 dark:text-white/60">{p.notes}</Td>
        </tr>
      ))}
    </Table>
  );
}
