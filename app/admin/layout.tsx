import { AdminNavigation } from "@/components/AdminNavigation";

export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="admin-desktop-shell"><AdminNavigation/><div className="admin-desktop-content">{children}</div></div>;
}
