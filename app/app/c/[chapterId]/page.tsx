import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { requireChapterAccess } from "@/lib/chapter-access-server";

import RoomScreen from "./RoomScreen";

export default async function ChapterRoomPage({
  params,
}: {
  params: Promise<{ chapterId: string }>;
}) {
  const { chapterId } = await params;
  await requireChapterAccess();
  const { isAuthenticated } = await auth();
  if (!isAuthenticated) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(`/app/c/${chapterId}`)}`);
  }
  return <RoomScreen chapterId={chapterId} />;
}
