import { createAdminSupabaseClient } from "@/infrastructure/supabase/admin";
import {
  isResourceRightsStatus,
  isResourceType
} from "@/knowledge/domain/resource";
import {
  isResourceId,
  toPrivatePdfDescriptor,
  type PrivatePdfDescriptor
} from "@/knowledge/domain/private-pdf";

type DbPrivatePdfRow = {
  id: string;
  type: string;
  rights_status: string;
  private_pdf_available: boolean;
  pdf_page_count: number | null;
};

export async function getReadablePrivatePdf(
  resourceId: string
): Promise<PrivatePdfDescriptor | null> {
  if (!isResourceId(resourceId)) return null;

  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("resources")
    .select(
      "id,type,rights_status,private_pdf_available,pdf_page_count"
    )
    .eq("id", resourceId)
    .eq("status", "published")
    .in("visibility", ["public", "members"])
    .is("deleted_at", null)
    .eq("private_pdf_available", true)
    .maybeSingle();

  if (error) {
    throw new Error(`PRIVATE_PDF_READ_FAILED:${error.message}`);
  }
  if (!data) return null;

  const row = data as unknown as DbPrivatePdfRow;
  if (!isResourceType(row.type) || !isResourceRightsStatus(row.rights_status)) {
    throw new Error("PRIVATE_PDF_INVALID_RESOURCE_METADATA");
  }

  return toPrivatePdfDescriptor({
    id: row.id,
    type: row.type,
    rightsStatus: row.rights_status,
    available: row.private_pdf_available,
    pageCount: row.pdf_page_count
  });
}
