import type { Metadata } from "next";
import { ExamplesPage } from "@/components/examples/examples-page";
import { APP_NAME } from "@/lib/app-info";

export const metadata: Metadata = { title: `รายการของฉัน - ${APP_NAME}` };

export default function Page() {
  return <ExamplesPage scope="mine" />;
}
