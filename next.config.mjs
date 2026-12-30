const basePath = process.env.BASE_PATH ?? "/first-principles-solver";
/** @type {import('next').NextConfig} */
const config = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};
export default config;
