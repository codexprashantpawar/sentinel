const apiTarget = process.env.API_PROXY_TARGET || "http://127.0.0.1:8001"

const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
    async rewrites() {
    return {
      beforeFiles: [
        { source: "/live/:path+", destination: `${apiTarget}/live/:path+` },
      ],
      afterFiles: [
        { source: "/api/:path*", destination: `${apiTarget}/api/:path*` },
      ],
    }
  },
}

export default nextConfig