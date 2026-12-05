import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { OrdersView } from "./orders";

export const metadata = { title: "Orders" };

export default function OrdersPage() {
  return (
    <Suspense fallback={<Loading />}>
      <OrdersView />
    </Suspense>
  );
}
