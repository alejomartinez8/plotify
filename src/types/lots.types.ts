import { PayerFields } from "@/types/third-party-receipt.types";

/** Payer fields hold the lot's default third party for DIAN receipts. */
export interface Lot extends Partial<PayerFields> {
  id: string;
  lotNumber: string;
  owner: string;
  ownerEmail: string | null;
  whatsappPhone: string | null;
  initialWorksDebt: number;
  stage: number;
  maintenanceActiveFrom: string | null;
}
