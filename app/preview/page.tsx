import { notFound } from "next/navigation";

import Preview from "./Preview";

/**
 * Design review surface: every goal screen rendered from fixtures, with no
 * account or backend. Only served in development.
 */
export default async function PreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ screen?: string }>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const { screen } = await searchParams;
  return <Preview screen={screen ?? "discover"} />;
}
