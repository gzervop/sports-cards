import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { SellerView } from "./seller";

export const metadata = { title: "Seller" };

export default function SellerPage() {
  return (
    <Suspense fallback={<Loading />}>
      <SellerView />
    </Suspense>
  );
}
