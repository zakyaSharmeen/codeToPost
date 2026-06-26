const WORKER = "https://project3-backend.zakyasharmeen.workers.dev";

export async function onRequest(context) {
  const url = new URL(context.request.url);
  url.hostname = "project3-backend.zakyasharmeen.workers.dev";
  url.port = "";
  url.protocol = "https:";

  const req = new Request(url.toString(), {
    method: context.request.method,
    headers: context.request.headers,
    body: ["GET", "HEAD"].includes(context.request.method) ? undefined : context.request.body,
    redirect: "manual",
  });

  return fetch(req);
}
