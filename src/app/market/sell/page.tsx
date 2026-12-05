import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { SellView } from "./sell";

export const metadata = { title: "Sell cards" };

export default function SellPage() {
  return (
    <Suspense fallback={<Loading />}>
      <SellView />
    </Suspense>
  );
}
