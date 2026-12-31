import fs from "node:fs";
import path from "node:path";
import { MetadataRoute } from "next";

const BASE_URL = "https://pomodoro.chibcha.club";

// Fecha del último cambio de contenido. Con `new Date()` cada despliegue decía
// que todo había cambiado, y Google ignora `lastmod` cuando no es fiable.
const ANDROID_UPDATED = "2026-12-31";
const PRIVACY_UPDATED = "2026-12-31";
const TERMS_UPDATED = "2026-11-04";

/** Fecha de la versión más reciente del changelog ("## [x.y.z] - AAAA-MM-DD"). */
function latestRelease(): string | undefined {
  const changelog = fs.readFileSync(
    path.join(process.cwd(), "CHANGELOG.md"),
    "utf8",
  );
  return changelog.match(/^## \[[^\]]+\] - (\d{4}-\d{2}-\d{2})/m)?.[1];
}

export default function sitemap(): MetadataRoute.Sitemap {
  const release = latestRelease();

  return [
    { url: `${BASE_URL}/`, lastModified: release },
    { url: `${BASE_URL}/android`, lastModified: ANDROID_UPDATED },
    { url: `${BASE_URL}/changelog`, lastModified: release },
    { url: `${BASE_URL}/privacy`, lastModified: PRIVACY_UPDATED },
    { url: `${BASE_URL}/terms`, lastModified: TERMS_UPDATED },
  ];
}
