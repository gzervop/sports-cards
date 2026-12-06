import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { DashboardView } from "./dashboard";

export const metadata = { title: "Seller dashboard" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<Loading />}>
      <DashboardView />
    </Suspense>
  );
}
