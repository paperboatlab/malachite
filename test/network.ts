// A network that can be cut, for the tests of a page that loses its server: a proxy the page's browser context goes
// through, which passes every byte on, or holds, drops or refuses them.
import "./ownFolders.ts";
import net from "node:net";

/** The way from a browser (as its proxy, `url`) to a server here, and what it is like now: `up`; `held`, what is sent comes once it is up; `lost`, it never does; `refused`. */
export type State = "up" | "held" | "lost" | "refused";
export async function network(port: number, host = "127.0.0.1") {
  let state: State = "up";
  const all = new Set<net.Socket>();
  const server = net.createServer((near) => {
    if (state === "refused") return near.destroy();
    const far = net.connect(port, host);
    for (const [from, to] of [
      [near, far],
      [far, near],
    ]) {
      all.add(from);
      if (state === "held") from.pause();
      let first = from === near;
      from.on("data", (d) => {
        const tunnel = first && d.toString("latin1", 0, 8) === "CONNECT ";
        first = false;
        if (state === "lost") return;
        // before a socket the browser asks its proxy for a tunnel, which the proxy answers itself
        if (tunnel) near.write("HTTP/1.1 200 Connection Established\r\n\r\n");
        else to.write(d);
      });
      from.on("close", () => {
        all.delete(from);
        to.destroy();
      });
      from.on("error", () => {});
    }
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return {
    url: `http://127.0.0.1:${(server.address() as net.AddressInfo).port}`,
    set(to: State) {
      state = to;
      for (const s of all)
        if (to === "refused") s.destroy();
        else if (to === "held") s.pause();
        else s.resume();
    },
    close() {
      for (const s of all) s.destroy();
      server.close();
    },
  };
}
