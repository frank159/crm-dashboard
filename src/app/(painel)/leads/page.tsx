import type { Metadata } from "next";
import { LeadsCRM } from "@/components/crm/LeadsCRM";

export const metadata: Metadata = { title: "Leads" };

export default function LeadsPage() {
  return <LeadsCRM />;
}
