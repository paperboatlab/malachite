// A web page of the hub, or its exported site, in the user's browser (the kit's servePage). Its scripts run in an origin
// of their own, and read the hub's other files only in a hub the user trusts.
import type http from "node:http";

/** From here on `res` never says that another origin may read it, whatever is written to it. */
export function keptApart(res: http.ServerResponse) {
  const head = res.writeHead.bind(res) as (status: number, headers?: http.OutgoingHttpHeaders) => http.ServerResponse;
  res.writeHead = ((status: number, headers: http.OutgoingHttpHeaders = {}) =>
    head(
      status,
      Object.fromEntries(Object.entries(headers).filter(([name]) => !/^access-control-/i.test(name))),
    )) as typeof res.writeHead;
}
