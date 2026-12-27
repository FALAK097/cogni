export type RequestGeo = {
  country: string | null;
  city: string | null;
  timezone: string | null;
};

type RequestWithCf = Request & {
  cf?: {
    country?: string | null;
    city?: string | null;
    timezone?: string | null;
  };
};

export function getRequestGeo(headers: Headers, request?: Request): RequestGeo {
  const cf = (request as RequestWithCf | undefined)?.cf;

  return {
    country: cf?.country ?? headers.get("cf-ipcountry") ?? null,
    city: cf?.city ?? headers.get("cf-ipcity") ?? null,
    timezone: cf?.timezone ?? headers.get("cf-timezone") ?? null,
  };
}
