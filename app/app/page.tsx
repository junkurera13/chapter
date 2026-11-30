import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { requireChapterAccess } from "@/lib/chapter-access-server";

import AuthenticatedApp from "./AuthenticatedApp";
import type { ChapterTabIndex } from "./BottomNavigation";

const VIEWS: Record<string, ChapterTabIndex> = { discover: 0, make: 1, mine: 2 };

export default async function ChapterAppPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; remix?: string }>;
}) {
  await requireChapterAccess();
  const { isAuthenticated } = await auth();
  if (!isAuthenticated) {
    redirect("/sign-in?redirect_url=%2Fapp");
  }
  const { view, remix } = await searchParams;
  const initialTab = VIEWS[view ?? ""] ?? 0;

  return <AuthenticatedApp initialTab={initialTab} remixId={remix ?? null} />;
}
