export const CREATE_POST_URL = "https://api.locketcamera.com/postMomentV2";

export const getLoginUrl = (apiKey) =>
  `https://www.googleapis.com/identitytoolkit/v3/relyingparty/verifyPassword?key=${encodeURIComponent(apiKey)}`;

export const getRefreshUrl = (apiKey) =>
  `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(apiKey)}`;

export const buildLoginHeaders = (appCheckToken = process.env.LOCKET_APP_CHECK_TOKEN) => {
  const headers = {
    Accept: "*/*",
    "Accept-Language": "en",
    "Content-Type": "application/json",
    "User-Agent": "FirebaseAuth.iOS/10.23.1 com.locket.Locket/1.82.0 iPhone/18.0 hw/iPhone12_1",
    "X-Client-Version": "iOS/FirebaseSDK/10.23.1/FirebaseCore-iOS",
    "X-Firebase-GMPID": "1:641029076083:ios:cc8eb46290d69b234fa606",
    "X-Ios-Bundle-Identifier": "com.locket.Locket",
  };
  if (appCheckToken && appCheckToken.trim()) {
    headers["X-Firebase-AppCheck"] = appCheckToken.trim();
  }
  return headers;
};

export const UPLOADER_HEADERS = {
  "content-type": "application/octet-stream",
  "x-goog-upload-protocol": "resumable",
  "x-goog-upload-offset": "0",
  "x-goog-upload-command": "upload, finalize",
  "upload-incomplete": "?0",
  "upload-draft-interop-version": "3",
  "user-agent": "com.locket.Locket/1.43.1 iPhone/17.3 hw/iPhone15_3 (GTMSUF/1)",
};
