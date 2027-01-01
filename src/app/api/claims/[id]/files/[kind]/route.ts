import { getCurrentUser } from "@/lib/auth/session";
import { getClaim } from "@/lib/data/claims";
import { readUpload } from "@/lib/data/uploads";

const notFound = () => new Response("Not found", { status: 404 });

/** Signatures and consent scans, only for the patient and the facility's clerks. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/claims/[id]/files/[kind]">,
): Promise<Response> {
  const user = await getCurrentUser();
  if (!user) return new Response("Sign in first", { status: 401 });
  if (user.role === "ADMIN") return notFound();
  const { id, kind } = await params;
  const signed = getClaim(user, Number(id))?.partIIIB;
  const name = kind === "signature" ? signed?.signatureFile : kind === "consent" ? signed?.consentScan : null;
  const file = name ? readUpload(name) : null;
  if (!file) return notFound();
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": file.contentType,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Disposition": "inline",
    },
  });
}
