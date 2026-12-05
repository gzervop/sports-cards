import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { ProductPage } from "./product";

export const metadata = { title: "Card offers" };

export default function MarketCardPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ProductPage />
    </Suspense>
  );
}
