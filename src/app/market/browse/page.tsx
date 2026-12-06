import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { BrowseView } from "./browse";

export const metadata = { title: "Browse cards" };

export default function BrowsePage() {
  return (
    <Suspense fallback={<Loading />}>
      <BrowseView />
    </Suspense>
  );
}
