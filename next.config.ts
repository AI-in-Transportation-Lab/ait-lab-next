import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: false,
  // The social card renderer reads public/images at runtime, and that dynamic path makes the tracer copy all of
  // public/ into every server function. The downloads (theses, reports, 200+ MB) and 3D models are never read on
  // the server, so keep them out: otherwise each function is too large to share, Vercel deploys one per route,
  // and a Hobby deployment fails its 12-function limit. File sizes come from src/data/public-file-sizes.json.
  outputFileTracingExcludes: {
    "*": [
      "public/theses/**",
      "public/annual_report/**",
      "public/models/**",
      "public/brand/**",
      "public/**/*.{pdf,doc,docx,ppt,pptx,xls,xlsx,zip}",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // Sources in public/images are already WebP at 1600px or less (scripts/optimize-images.mjs).
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
  async redirects() {
    // Old links. Redirects are checked before the filesystem (pages and public files), in order, so explicit
    // rules for files that no longer exist come first and the generic image rule comes last. Every pattern below
    // only matches paths that do not exist in public/. scripts/check-legacy-urls.mjs checks all of it.
    const to = (source: string, destination: string) => ({ source, destination, permanent: true });
    const names = (list: string[]) => list.join("|");

    return [
      // The older React site: pages, with and without a trailing slash and index.html.
      ...[
        ["/projects-and-grants", "/projects"],
        ["/publication", "/publications"],
        ["/teams", "/team"],
        ["/talks", "/news"],
        ["/opening", "/about#work-with-the-lab"],
        ["/blank_page", "/"],
      ].flatMap(([from, dest]) => [to(from, dest), to(`${from}/`, dest), to(`${from}/index.html`, dest)]),
      to("/index.html", "/"),

      // Team portraits re-cropped so every face sits on the same line; the old names point at the new files.
      to("/images/team/portraits/:name(tausif|sawgat|sharif|nixon).webp", "/images/team/portraits/:name-v2.webp"),
      to("/images/team/portraits/gaurab-v2.webp", "/images/team/portraits/gaurab.webp"),

      // Old logos and favicons.
      to("/images/ait_blue_logo.png", "/brand/logo-full.svg"),
      to("/images/New_WHBG_AIT_Logo.png", "/brand/logo-full.svg"),
      to("/images/logo_nav_white.png", "/brand/logo-full-white.svg"),
      to("/images/ait_favicon.png", "/icon.svg"),
      to("/images/ait_favicon.svg", "/icon.svg"),
      to("/sitemap-0.xml", "/sitemap.xml"),
      to("/hero_vid.gif", "/images/hero/hero-night.webp"),
      to("/:file(file|globe|next|vercel|window).svg", "/"),

      // The older React site's root files and image folders.
      to("/favicon.ico", "/icon.svg"),
      to("/favicon-:size(16x16|32x32).png", "/icon.svg"),
      to("/android-chrome-:size(192x192|512x512).png", "/icon.svg"),
      to("/apple-touch-icon.png", "/apple-icon"),
      to("/:file(manifest.json|site.webmanifest)", "/manifest.webmanifest"),
      to("/:file(AIT_Favicon|New_WH_Circle_AIT_Logo).png", "/icon.svg"),
      to("/:file(hero.png|hero_vid.mp4|hero_vid_trim.mp4)", "/images/hero/hero-night.webp"),
      to("/:file(logo_big_black|New_AIT_Logo|New_Horizontal_AIT_Logo|2.1New_Horizontal_AIT_Logo|New__Cr_WHBG_AIT_Logo|New_WHBG_AIT_Logo).png", "/brand/logo-full.svg"),
      to("/:file(logo_big_white|Free_New_White_AIT_Logo|New_GC_White_AIT_Logo|New_White_AIT_Logo|New_White_Horizontal_AIT_Logo|2.1New_White_Horizontal_AIT_Logo).png", "/brand/logo-full-white.svg"),
      to("/img/team/:file*", "/team"),
      to("/img/lab_tools/:file*", "/tools"),
      to("/img/courses/:file*", "/courses"),
      to("/img/:folder(new_proj_grant|proj_grants|stock_projs|grants|projects)/:file*", "/projects"),
      to("/img/:file*", "/"),

      // Photos that were in public/images but are not on the new site: send them to the page they belonged to.
      to(
        "/images/team/:file(" +
          names([
            "Bellamkonda", "amir_hossein_oliaee", "anannya_ghosh_tusti", "anika", "bidisha-new", "bidisha",
            "biplov_pandey", "dipesh_pandit", "dipti_k", "diwas_pandit", "gaurab", "gaurab_chhetri",
            "khaled_aly_abousabaa", "laboni", "pavan", "pradicta_b", "rawand_almadi", "rohit_chakraborty",
            "soheil_sohrabi", "teale_robison", "wasim",
          ]) +
          ").:ext(png|jpg|jpeg|PNG|JPG|JPEG)",
        "/team",
      ),
      to(
        "/images/projects/:file(" +
          names([
            "Parking-bays-904652019", "cctv-2596537_640", "city-171444_640", "japan-2014616_640",
            "pexels-cottonbro-4543006", "pexels-davidjboozer-5759401", "pexels-jordan-besson-2051439001-29271763",
            "pexels-kelly-1179532-2524356", "pexels-robertkso-11003995", "traffic-lights-6908699_640",
          ]) +
          ").:ext(png|jpg|jpeg|PNG|JPG|JPEG)",
        "/projects",
      ),
      to("/images/news/trbam-old/:file(06|08|09|10|11|12).:ext(png|jpg|jpeg)", "/news"),
      to("/images/lab_tools/:file(older-bicycle|young-motorcycle).:ext(png|jpg|jpeg)", "/tools"),
      to("/images/courses/:file(DALL.*Artificial.*|ceHighwayEng.webp)", "/courses"),

      // Old image URLs: public/images/**.png|jpg|jpeg became .webp. Folders and file names are unchanged.
      ...["png", "PNG", "jpg", "JPG", "jpeg", "JPEG"].map((ext) => to(`/images/:path*.${ext}`, "/images/:path*.webp")),
    ];
  },
};

export default nextConfig;
