import { randomUUID } from "node:crypto";
import { handler, HttpError, requireUser } from "@/lib/market/server/auth";
import { PHOTO_BUCKET, photoUrl, supabaseAdmin } from "@/lib/supabase/server";

/** Body: { data: "data:image/jpeg;base64,..." } (already downscaled in the browser). */
export const POST = handler(async (req: Request) => {
  const user = await requireUser();
  const { data } = (await req.json()) as { data?: string };
  const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(data ?? "");
  if (!m) throw new HttpError(400, "Send a JPEG, PNG or WebP image");
  const bytes = Buffer.from(m[2], "base64");
  if (bytes.length > 1_500_000) throw new HttpError(413, "Photo is too large");
  const path = `${user.id}/${randomUUID()}.${m[1] === "jpeg" ? "jpg" : m[1]}`;
  const { error } = await supabaseAdmin().storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType: `image/${m[1]}` });
  if (error) throw new HttpError(502, `Upload failed: ${error.message}`);
  return Response.json({ path, url: photoUrl(path) });
});
