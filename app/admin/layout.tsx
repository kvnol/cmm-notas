import type { Metadata } from "next";
import { DocumentTitle } from "@/components/DocumentTitle";
import { pageTitle } from "@/lib/page-title";

const TITULO = pageTitle("Admin");

export const metadata: Metadata = {
  title: { absolute: TITULO },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <DocumentTitle title={TITULO} />
      {children}
    </>
  );
}
