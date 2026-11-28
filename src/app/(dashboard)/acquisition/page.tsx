import type { Metadata } from "next";
import { AcquisitionBoard } from "@/modules/acquisition/client/board/acquisition-board";

export const metadata: Metadata = { title: "Akquise · Foresight" };

export default function Page() {
  return <AcquisitionBoard />;
}
