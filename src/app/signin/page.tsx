import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { SignIn } from "./sign-in";

export const metadata = { title: "Sign in" };

export default function SignInPage() {
  return (
    <Suspense fallback={<Loading />}>
      <SignIn />
    </Suspense>
  );
}
