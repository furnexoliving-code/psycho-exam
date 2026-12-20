import { requireEditor } from "@/lib/auth";
import { listTestsForAdmin, type CbtAdminListItem } from "@/lib/cbt/admin-store";
import { CbtAdminList } from "@/components/cbt/admin/CbtAdminList";

export default async function CbtAdminPage() {
  // On the page itself, not only in the layout, which a request can skip.
  await requireEditor("/admin/cbt");

  // A database the SQL file has not been run on yet is said so on the
  // page, in words: an error thrown here would show as a blank fault.
  let items: CbtAdminListItem[] = [];
  let error: string | undefined;
  try {
    items = await listTestsForAdmin();
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }
  return <CbtAdminList items={items} error={error} />;
}
