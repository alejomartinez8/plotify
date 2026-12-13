import { ApprovalFields } from "@/types/approvals.types";
import { ThirdPartyReceiptFields } from "@/types/third-party-receipt.types";

export type ContributionType = "maintenance" | "works" | "others";

export interface Contribution
  extends ApprovalFields, Partial<ThirdPartyReceiptFields> {
  id: number;
  lotId: string | number;
  type: ContributionType;
  amount: number;
  date: string;
  description: string;
  receiptNumber?: string | null;
  receiptFileId?: string | null;
  receiptFileUrl?: string | null;
  receiptFileName?: string | null;
}
