// Sólo los clientes que usa la app: el paquete "googleapis" carga cientos de
// APIs y añadía unos 2 s a cada arranque en frío.
import { auth as googleAuth } from "@googleapis/calendar";

export interface GoogleTokenCredentials {
  accessToken: string;
  refreshToken?: string;
  accessTokenExpires?: number;
}

export const getGoogleClient = (
  tokenOrAccessToken: string | GoogleTokenCredentials,
) => {
  const auth = new googleAuth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
  );

  if (typeof tokenOrAccessToken === "string") {
    auth.setCredentials({ access_token: tokenOrAccessToken });
  } else {
    auth.setCredentials({
      access_token: tokenOrAccessToken.accessToken,
      refresh_token: tokenOrAccessToken.refreshToken,
      expiry_date: tokenOrAccessToken.accessTokenExpires,
    });
  }

  return auth;
};
