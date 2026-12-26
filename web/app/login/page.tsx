import type { Metadata } from "next";

import { LoginForm } from "@/components/login-form";

export const metadata: Metadata = {
  title: "Entrar | North Finance",
};

export default function LoginPage() {
  return (
    <div className="flex flex-1 items-center justify-center bg-muted p-6 md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <span className="self-center text-lg font-semibold">North Finance</span>
        <LoginForm />
      </div>
    </div>
  );
}
