export const CREATE_POST_URL = "https://api.locketcamera.com/postMomentV2";

export const getLoginUrl = (apiKey) =>
  `https://www.googleapis.com/identitytoolkit/v3/relyingparty/verifyPassword?key=${encodeURIComponent(apiKey)}`;

export const getRefreshUrl = (apiKey) =>
  `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(apiKey)}`;

export const FIREBASE_IOS_APP_ID = "1:641029076083:ios:cc8eb46290d69b234fa606";
export const LOCKET_USER_AGENT = "com.locket.Locket/2.68.0 iPhone/18.0.1 hw/iPhone15_3";

export const buildLoginHeaders = (appCheckToken = process.env.LOCKET_APP_CHECK_TOKEN) => {
  const headers = {
    Accept: "*/*",
    "Accept-Language": "en",
    "Content-Type": "application/json",
    "User-Agent": LOCKET_USER_AGENT,
    "X-Client-Version": "iOS/FirebaseSDK/12.12.1/FirebaseCore-iOS",
    "X-Firebase-GMPID": FIREBASE_IOS_APP_ID,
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
};
