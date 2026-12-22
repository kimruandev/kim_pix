import type { Metadata } from "next";
import { Suspense } from "react";
import { MfaForm } from "./mfa-form";
import { getT } from "@/lib/texts/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("entrar.verificacao.verificacao-em-duas-etapas") };
}

export default function MfaPage() {
  return (
    <Suspense>
      <MfaForm />
    </Suspense>
  );
}
