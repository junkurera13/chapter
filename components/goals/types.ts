import type { FunctionReturnType } from "convex/server";

import type { api } from "@/convex/_generated/api";

export type ChapterCardData = FunctionReturnType<typeof api.goals.discover>[number];
export type MineRowData = FunctionReturnType<typeof api.goals.mine>[number];
export type RoomData = NonNullable<FunctionReturnType<typeof api.goals.room>>;
export type RoomMember = RoomData["members"][number];
export type RoomMessage = NonNullable<FunctionReturnType<typeof api.goals.messages>>[number];
