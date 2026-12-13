import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["playwright", "unpdf", "mammoth", "@libsql/client"],
};

export default nextConfig;
