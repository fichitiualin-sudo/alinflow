import { authorizeFacebookWorkspace } from "@/lib/alinflow/facebook-leads-auth";
import { facebookApiError, facebookLeadEvidence, inspectFacebookForms, parseFacebookBody, readFacebookBody } from "@/lib/alinflow/facebook-leads-server";

export const runtime = "nodejs";

async function status(request: Request, workspaceId: unknown, inspect = false) {
  const scope = await authorizeFacebookWorkspace(request, workspaceId);
  const result = inspect ? await inspectFacebookForms(scope.workspaceId) : await facebookLeadEvidence(scope.client, scope.workspaceId);
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

export async function GET(request: Request) {
  try { return await status(request, new URL(request.url).searchParams.get("workspaceId")); }
  catch (error) { return facebookApiError(error); }
}

export async function POST(request: Request) {
  try {
    const body = parseFacebookBody(await readFacebookBody(request, 4096));
    return await status(request, body.workspaceId, body.inspectForms === true);
  }
  catch (error) { return facebookApiError(error); }
}
