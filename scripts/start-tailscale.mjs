import os from "node:os";
import { spawn } from "node:child_process";

const mode = process.argv[2] === "start" ? "start" : "dev";

function findTailscaleIp() {
  const ifaces = os.networkInterfaces();
  for (const [name, addrs] of Object.entries(ifaces)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.family === "IPv4" && !addr.internal) {
        // Tailscale CGNAT range is 100.64.0.0/10
        const [a, b] = addr.address.split(".").map(Number);
        if (name.toLowerCase().includes("tailscale") || (a === 100 && b >= 64 && b <= 127)) {
          return addr.address;
        }
      }
    }
  }
  return null;
}

const ip = process.env.TAILSCALE_IP || findTailscaleIp();
if (!ip) {
  console.error(
    "No Tailscale IP (100.64.x.x - 100.127.x.x) found.\n" +
      "Install & connect Tailscale on your PC and phone (https://tailscale.com), or pass TAILSCALE_IP=<ip>."
  );
  process.exit(1);
}

const port = process.env.PORT || "3000";
console.log(`Starting RBS Studio (${mode}) privately on Tailscale: http://${ip}:${port}`);

const child = spawn("npx", ["next", mode, "--hostname", ip, "--port", port], {
  stdio: "inherit",
  shell: true,
});

child.on("exit", (code) => process.exit(code ?? 0));
