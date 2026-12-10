import { getDataConnect } from "firebase-admin/data-connect";
import { HttpsError } from "firebase-functions/v2/https";
import "./firebase";

export const dc = getDataConnect({
  serviceId: "resiliencesoft-briefly-ai-service",
  location: "us-central1",
  connector: "default",
});

export async function gqlRead<TData, TVars extends Record<string, unknown> = Record<string, unknown>>(
  query: string,
  variables?: TVars,
): Promise<TData> {
  try {
    const res = await dc.executeGraphqlRead<TData, TVars>(query, variables ? { variables } : undefined);
    return res.data;
  } catch (err) {
    throw new HttpsError("internal", err instanceof Error ? err.message : "SQL Connect read failed.");
  }
}

export async function gqlWrite<TData, TVars extends Record<string, unknown> = Record<string, unknown>>(
  mutation: string,
  variables?: TVars,
): Promise<TData> {
  try {
    const res = await dc.executeGraphql<TData, TVars>(mutation, variables ? { variables } : undefined);
    return res.data;
  } catch (err) {
    throw new HttpsError("internal", err instanceof Error ? err.message : "SQL Connect write failed.");
  }
}

export async function ensureUserProfile(uid: string, opts: { email?: string | null; name?: string } = {}): Promise<void> {
  const safeEmail = (opts.email ?? "").toLowerCase();
  const safeName = (opts.name || safeEmail.split("@")[0] || "User").slice(0, 100);
  await gqlWrite(
    `mutation EnsureUserProfile($uid: String!, $name: String!, $email: String!) {
      userProfile_upsert(data: { uid: $uid, name: $name, email: $email, status: "active" })
    }`,
    { uid, name: safeName, email: safeEmail },
  );
}
